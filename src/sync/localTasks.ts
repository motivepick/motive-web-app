import { applyChange, LocalTask, pulledTasks, replay, SyncChanges, SyncCommand, TaskChange } from './changes'

const DATABASE = 'milestone'
const VERSION = 1
const TASKS = 'tasks'
const OUTBOX = 'outbox'
const META = 'meta'

type Meta = {
    // The number of the last change of the back end the device has
    seq: number
    // Grows on every wipe, so the changes pulled before it are not taken after it, e.g. of the user who logged out
    generation: number
    accountId: string | null
    // The back end's lists by ID, the tasks refer to them
    lists: Record<number, string>
    // Whether the tasks were ever pulled, the number of the last change may stay 0
    pulled: boolean
}

const NO_META: Meta = { seq: 0, generation: 0, accountId: null, lists: {}, pulled: false }

const request = <T>(it: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
    it.onsuccess = () => resolve(it.result)
    it.onerror = () => reject(it.error)
})

const done = (transaction: IDBTransaction): Promise<void> => new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error ?? new Error('The transaction was aborted'))
})

const open = (name: string): Promise<IDBDatabase> => new Promise((resolve, reject) => {
    const opening = indexedDB.open(name, VERSION)
    opening.onupgradeneeded = () => {
        const database = opening.result
        database.createObjectStore(TASKS, { keyPath: 'id' })
        // In the order the changes were made
        database.createObjectStore(OUTBOX, { autoIncrement: true }).createIndex('commandId', 'commandId', { unique: true })
        database.createObjectStore(META)
    }
    opening.onsuccess = () => resolve(opening.result)
    opening.onerror = () => reject(opening.error)
    // Another tab has the previous version open, it closes on versionchange below
    opening.onblocked = () => undefined
})

// A full answer is the whole state, e.g. the back end is restored from a backup and its seq is smaller than ours
const isOutdated = (changes: SyncChanges, meta: Meta) => !changes.full && changes.seq < meta.seq

const readMeta = async (store: IDBObjectStore): Promise<Meta> => ({ ...NO_META, ...await request(store.get('meta')) as Partial<Meta> | undefined })

const mergeLists = (known: Record<number, string>, changes: SyncChanges): Record<number, string> =>
    ({ ...known, ...Object.fromEntries(changes.lists.map(it => [it.id, it.type])) as Record<number, string> })

const listsById = (lists: Record<number, string>) => new Map(Object.entries(lists).map(([id, type]) => [Number(id), type]))

const sameTask = (a: LocalTask | undefined, b: LocalTask | null) => JSON.stringify(a ?? null) === JSON.stringify(b)

const newId = () => crypto.randomUUID()

/**
 * All the tasks of the user on the device and the changes not sent yet, kept in IndexedDB. A change is saved with its
 * command in one transaction, so it is either sent some day or not made at all. The tabs of the app share the database
 * and tell each other when they change it.
 *
 * The tasks show the change at once, before the transaction ends: the changes not saved yet are made again on top of
 * the saved tasks, also after a pull that ended meanwhile.
 */
export class LocalTasks {
    private saved = new Map<string, LocalTask>()
    private unsaved: SyncCommand[] = []
    private shown: LocalTask[] = []
    private meta: Meta = NO_META
    private readonly listeners = new Set<() => void>()
    private readonly channel: BroadcastChannel | null

    // Without a database (e.g. IndexedDB is unavailable) the tasks and the changes live only while the page is open
    private memoryOutbox: SyncCommand[] = []

    private constructor(private readonly database: IDBDatabase | null, name: string) {
        this.channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(`${name}.changes`)
        if (this.channel) this.channel.onmessage = () => void this.reload()
        database?.addEventListener('versionchange', () => database.close())
    }

    static async open(name = DATABASE): Promise<LocalTasks> {
        let database: IDBDatabase | null
        try {
            database = await open(name)
        } catch {
            database = null
        }
        const tasks = new LocalTasks(database, name)
        await tasks.reload()
        return tasks
    }

    all(): LocalTask[] {
        return this.shown
    }

    get seq(): number {
        return this.meta.seq
    }

    get generation(): number {
        return this.meta.generation
    }

    get pulled(): boolean {
        return this.meta.pulled
    }

    get accountId(): string | null {
        return this.meta.accountId
    }

    subscribe(listener: () => void): () => void {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }

    /** Changes the task and queues the change for the back end. True once it is saved on the device. */
    async make(change: TaskChange, taskId: string = newId(), changedAt = new Date().toISOString()): Promise<boolean> {
        const current = this.shown.find(it => it.id === taskId)
        if (sameTask(current, applyChange(change, current, taskId, changedAt, this.shown))) return true
        const command: SyncCommand = { commandId: newId(), taskId, baseSeq: this.meta.seq, changedAt, changes: change }
        this.unsaved.push(command)
        this.show()
        try {
            await this.save(command)
            return true
        } catch {
            return false
        } finally {
            this.unsaved = this.unsaved.filter(it => it !== command)
            this.show()
        }
    }

    async pending(limit = 100): Promise<SyncCommand[]> {
        if (!this.database) return this.memoryOutbox.slice(0, limit)
        return request(this.database.transaction(OUTBOX).objectStore(OUTBOX).getAll(null, limit))
    }

    async hasPending(): Promise<boolean> {
        if (!this.database) return this.memoryOutbox.length > 0
        return await request(this.database.transaction(OUTBOX).objectStore(OUTBOX).count()) > 0
    }

    async removeSent(commandIds: string[]): Promise<void> {
        const sent = new Set(commandIds)
        if (!this.database) {
            this.memoryOutbox = this.memoryOutbox.filter(it => !sent.has(it.commandId))
            return
        }
        const transaction = this.database.transaction(OUTBOX, 'readwrite')
        const index = transaction.objectStore(OUTBOX).index('commandId')
        for (const id of sent) {
            const key = await request(index.getKey(id))
            if (key !== undefined) transaction.objectStore(OUTBOX).delete(key)
        }
        await done(transaction)
    }

    /**
     * Takes the tasks of the back end, then makes again the changes it has not got yet. The changes older than the ones
     * on the device are skipped, the tabs may pull at the same time and the answers may come in any order. So are the
     * changes pulled before a wipe.
     */
    async apply(changes: SyncChanges, pulledIn?: number): Promise<void> {
        if (!this.database) {
            if (pulledIn !== undefined && pulledIn !== this.meta.generation || isOutdated(changes, this.meta)) return
            const lists = mergeLists(this.meta.lists, changes)
            this.saved = replay(pulledTasks(changes, listsById(lists), this.saved), this.memoryOutbox)
            this.meta = { ...this.meta, seq: changes.seq, lists, pulled: true }
            this.show()
            return
        }
        const transaction = this.database.transaction([TASKS, OUTBOX, META], 'readwrite')
        const tasks = transaction.objectStore(TASKS)
        const metaStore = transaction.objectStore(META)
        const meta = await readMeta(metaStore)
        if (pulledIn !== undefined && pulledIn !== meta.generation || isOutdated(changes, meta)) {
            transaction.abort()
            return
        }
        const lists = mergeLists(meta.lists, changes)
        const known = changes.full ? [] : await request(tasks.getAll()) as LocalTask[]
        const outbox = await request(transaction.objectStore(OUTBOX).getAll()) as SyncCommand[]
        const result = replay(
            pulledTasks(changes, listsById(lists), new Map(known.map(it => [it.id, it]))),
            outbox
        )
        tasks.clear()
        result.forEach(task => tasks.put(task))
        const next = { ...meta, seq: changes.seq, lists, pulled: true }
        metaStore.put(next, 'meta')
        await done(transaction)
        this.saved = result
        this.meta = next
        this.show()
        this.tellOtherTabs()
    }

    async setAccountId(accountId: string): Promise<void> {
        await this.changeMeta(meta => ({ ...meta, accountId }))
    }

    /**
     * Forgets the tasks and the changes, e.g. of the user who logged out. A pull running meanwhile brings nothing back.
     * Keeps the account: a change made after it, say in another tab, must not go to the next user who logs in.
     */
    async wipe(): Promise<void> {
        const next: Meta = { ...NO_META, accountId: this.meta.accountId, generation: this.meta.generation + 1 }
        if (this.database) {
            const transaction = this.database.transaction([TASKS, OUTBOX, META], 'readwrite')
            const meta = await readMeta(transaction.objectStore(META))
            next.generation = meta.generation + 1
            next.accountId = meta.accountId
            transaction.objectStore(TASKS).clear()
            transaction.objectStore(OUTBOX).clear()
            transaction.objectStore(META).put(next, 'meta')
            await done(transaction)
        }
        this.saved = new Map()
        this.memoryOutbox = []
        this.meta = next
        this.show()
        this.tellOtherTabs()
    }

    /** Reads the tasks again, e.g. another tab changed them */
    async reload(): Promise<void> {
        if (!this.database) return this.show()
        const transaction = this.database.transaction([TASKS, META])
        const [tasks, meta] = await Promise.all([
            request(transaction.objectStore(TASKS).getAll()) as Promise<LocalTask[]>,
            readMeta(transaction.objectStore(META))
        ])
        this.saved = new Map(tasks.map(it => [it.id, it]))
        this.meta = meta
        this.show()
    }

    close() {
        this.channel?.close()
        this.database?.close()
    }

    private async save(command: SyncCommand): Promise<void> {
        if (!this.database) {
            this.memoryOutbox.push(command)
            this.saved = replay(this.saved, [command])
            return
        }
        const transaction = this.database.transaction([TASKS, OUTBOX], 'readwrite')
        const tasks = transaction.objectStore(TASKS)
        // The task as saved, another tab may have changed it
        const saved = await request(tasks.get(command.taskId)) as LocalTask | undefined
        const changed = applyChange(command.changes, saved, command.taskId, command.changedAt, this.shown)
        if (changed) tasks.put(changed)
        else tasks.delete(command.taskId)
        transaction.objectStore(OUTBOX).add(command)
        await done(transaction)
        if (changed) this.saved.set(command.taskId, changed)
        else this.saved.delete(command.taskId)
        this.tellOtherTabs()
    }

    private async changeMeta(change: (meta: Meta) => Meta): Promise<void> {
        if (!this.database) {
            this.meta = change(this.meta)
            return
        }
        const transaction = this.database.transaction(META, 'readwrite')
        const next = change(await readMeta(transaction.objectStore(META)))
        transaction.objectStore(META).put(next, 'meta')
        await done(transaction)
        this.meta = next
        this.tellOtherTabs()
    }

    private show() {
        this.shown = [...replay(new Map(this.saved), this.unsaved).values()]
        this.listeners.forEach(it => it())
    }

    private tellOtherTabs() {
        this.channel?.postMessage('changed')
    }
}
