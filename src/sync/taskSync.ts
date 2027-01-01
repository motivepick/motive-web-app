import { LocalTasks } from './localTasks'
import { SyncChanges, SyncResult } from './changes'

const BATCH = 100
const RETRY_DELAY = 5_000
const MAX_RETRY_DELAY = 60_000

export type TaskSyncOptions = {
    apiUrl: string
    // The account of the logged in user, null if nobody is. The tasks of another account are wiped before a sync.
    accountId: () => Promise<string | null>
    // A change the back end did not take, e.g. of a task deleted elsewhere
    onRejected?: () => void
    onUnauthorized?: () => void
    fetch?: typeof fetch
}

class Unauthorized extends Error {
}

/**
 * Sends the changes made on the device to the back end, then takes the ones made elsewhere. One sync runs at a time in
 * all the tabs, a sync asked for while one runs runs after it. If something is not sent, it is tried again later.
 */
export class TaskSync {
    private running: Promise<void> | null = null
    private again = false
    private retry: ReturnType<typeof setTimeout> | undefined
    private retryDelay = RETRY_DELAY
    private stopListening: (() => void) | undefined

    constructor(private readonly local: LocalTasks, private readonly options: TaskSyncOptions) {
    }

    /** Syncs now, or after the sync that runs. Ends when the tasks are synced or it failed. */
    sync(): Promise<void> {
        if (this.running) {
            this.again = true
            return this.running
        }
        this.running = (async () => {
            try {
                // Nothing is awaited between the last check of again and the end, so a sync asked for is not lost
                do {
                    this.again = false
                    await this.syncOnceInAllTabs()
                    this.retryDelay = RETRY_DELAY
                    if (await this.local.hasPending()) this.retryLater()
                } while (this.again)
            } catch (error) {
                if (error instanceof Unauthorized) this.options.onUnauthorized?.()
                else this.retryLater()
            } finally {
                this.running = null
            }
        })()
        return this.running
    }

    /** Syncs on start, when the user comes back, when the network is back and when the tasks change elsewhere */
    start(): () => void {
        const onReturn = () => document.visibilityState === 'visible' && void this.sync()
        // The network may not work yet when it is back, so the next try comes soon however long the device was offline
        const onOnline = () => {
            this.retryDelay = RETRY_DELAY
            void this.sync()
        }
        window.addEventListener('focus', onReturn)
        document.addEventListener('visibilitychange', onReturn)
        window.addEventListener('online', onOnline)
        const stopEvents = this.listenToChanges()
        void this.sync()
        this.stopListening = () => {
            window.removeEventListener('focus', onReturn)
            document.removeEventListener('visibilitychange', onReturn)
            window.removeEventListener('online', onOnline)
            stopEvents()
            clearTimeout(this.retry)
        }
        return this.stopListening
    }

    stop() {
        this.stopListening?.()
        clearTimeout(this.retry)
    }

    private retryLater() {
        clearTimeout(this.retry)
        this.retry = setTimeout(() => void this.sync(), this.retryDelay)
        this.retryDelay = Math.min(this.retryDelay * 2, MAX_RETRY_DELAY)
    }

    private syncOnceInAllTabs(): Promise<void> {
        const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
        return locks ? locks.request('milestone-sync', () => this.syncOnce()) : this.syncOnce()
    }

    private async syncOnce() {
        const accountId = await this.options.accountId()
        if (accountId === null) throw new Unauthorized()
        if (this.local.accountId !== accountId) {
            if (this.local.accountId !== null) await this.local.wipe()
            await this.local.setAccountId(accountId)
        }
        const generation = this.local.generation
        await this.push(generation)
        if (this.local.generation !== generation) return
        const since = this.local.seq
        const changes = await this.request<SyncChanges>(`/sync?since=${since}`)
        await this.local.apply(changes, generation)
    }

    private async push(generation: number) {
        for (; ;) {
            const commands = await this.local.pending(BATCH)
            if (commands.length === 0 || this.local.generation !== generation) return
            const result = await this.request<SyncResult>('/sync', { method: 'POST', body: JSON.stringify({ commands }) })
            if (this.local.generation !== generation) return
            await this.local.removeSent(commands.map(it => it.commandId))
            // A task deleted elsewhere is as good as deleted
            const rejected = new Set(result.results.filter(it => it.status === 'REJECTED').map(it => it.commandId))
            if (commands.some(it => rejected.has(it.commandId) && !it.changes.deleted)) this.options.onRejected?.()
            if (commands.length < BATCH) return
        }
    }

    private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
        const fetch = this.options.fetch ?? window.fetch.bind(window)
        const response = await fetch(`${this.options.apiUrl}${path}`, {
            ...init,
            credentials: 'include',
            headers: init.body ? { 'Content-Type': 'application/json' } : undefined
        })
        if (response.status === 401) throw new Unauthorized()
        if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${path} failed with ${response.status}`)
        return response.json() as Promise<T>
    }

    /**
     * The back end sends the number of the user's last change on connect and after each change. The tasks are pulled
     * only if the device does not have the change, e.g. not after its own one.
     */
    private listenToChanges(): () => void {
        if (typeof EventSource === 'undefined') return () => undefined
        let source: EventSource | undefined
        let reconnect: ReturnType<typeof setTimeout> | undefined
        let delay = RETRY_DELAY
        const connect = () => {
            source = new EventSource(`${this.options.apiUrl}/sync/events`, { withCredentials: true })
            source.onopen = () => delay = RETRY_DELAY
            source.onmessage = event => {
                const { seq } = JSON.parse(event.data) as { seq: number }
                if (seq > this.local.seq) void this.sync()
            }
            // The browser connects again by itself after a lost connection, but not after an error response, e.g. while
            // the back end is being deployed
            source.onerror = () => {
                if (source?.readyState !== EventSource.CLOSED) return
                reconnect = setTimeout(connect, delay)
                delay = Math.min(delay * 2, MAX_RETRY_DELAY)
            }
        }
        connect()
        return () => {
            clearTimeout(reconnect)
            source?.close()
        }
    }
}
