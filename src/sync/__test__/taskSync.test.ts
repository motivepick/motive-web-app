import 'fake-indexeddb/auto'
import { SyncChanges, SyncCommand } from '../changes'
import { LocalTasks } from '../localTasks'
import { TaskSync, TaskSyncOptions } from '../taskSync'

type Status = 'APPLIED' | 'OVERWRITTEN' | 'REJECTED'

/** The back end: takes the commands and gives back the tasks created by them */
const backEnd = ({ status = (): Status => 'APPLIED' }: { status?: (command: SyncCommand) => Status } = {}) => {
    const received: SyncCommand[] = []
    let seq = 0
    const fetch = vi.fn<typeof globalThis.fetch>(async (_url, init) => {
        if (init?.method === 'POST') {
            const { commands } = JSON.parse(init.body as string) as { commands: SyncCommand[] }
            // A command sent again, e.g. after a lost response, is applied once
            const fresh = commands.filter(it => !received.some(one => one.commandId === it.commandId))
            received.push(...fresh)
            seq += fresh.length
            return Response.json({ seq, results: commands.map(it => ({ commandId: it.commandId, status: status(it) })) })
        }
        const changes: SyncChanges = {
            seq,
            full: true,
            lists: [{ id: 1, type: 'INBOX' }],
            tasks: received.filter(it => status(it) !== 'REJECTED' && it.changes.name).map((it, i) => ({
                id: i + 1, uuid: it.taskId, name: it.changes.name!, description: '', dueDate: null, closed: false,
                closingDate: null, listId: 1, orderKey: `a${i}`, scheduleOrderKey: null, deleted: false
            }))
        }
        return Response.json(changes)
    })
    return { fetch, received }
}

let local: LocalTasks
let taskSync: TaskSync

const start = async (options: Partial<TaskSyncOptions> & { fetch: TaskSyncOptions['fetch'] }) => {
    local = await LocalTasks.open(`test-${crypto.randomUUID()}`)
    taskSync = new TaskSync(local, { apiUrl: 'http://api.test', accountId: async () => 'account', ...options })
}

afterEach(() => {
    taskSync.stop()
    local.close()
    vi.useRealTimers()
})

test('sends the changes, then takes the tasks from the back end', async () => {
    const { fetch, received } = backEnd()
    await start({ fetch })
    await local.make({ name: 'Buy milk' }, 'new')

    await taskSync.sync()

    expect(received.map(it => it.changes)).toEqual([{ name: 'Buy milk' }])
    expect(await local.hasPending()).toBe(false)
    expect(local.all()).toMatchObject([{ id: 'new', serverId: 1, name: 'Buy milk' }])
    expect(local.pulled).toBe(true)
})

test('keeps the changes made offline and sends them later', async () => {
    // Only the retry, IndexedDB needs the real timers
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const online = backEnd()
    const fetch = vi.fn<typeof globalThis.fetch>().mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fetch.mockImplementation(online.fetch)
    await start({ fetch })
    await local.make({ name: 'Buy milk' }, 'new')

    await taskSync.sync()
    expect(await local.hasPending()).toBe(true)
    expect(local.all()).toMatchObject([{ name: 'Buy milk' }])

    await vi.advanceTimersByTimeAsync(5_000)
    await vi.waitFor(async () => expect(await local.hasPending()).toBe(false))
    expect(online.received).toHaveLength(1)
})

test('tells the user a change was not taken, but not a deletion of a task gone elsewhere', async () => {
    const { fetch } = backEnd({ status: () => 'REJECTED' })
    const onRejected = vi.fn()
    await start({ fetch, onRejected })
    await local.make({ name: 'Buy milk' }, 'new')
    await local.make({ deleted: true }, 'new')
    await taskSync.sync()
    expect(onRejected).toHaveBeenCalledOnce()

    await local.apply({
        seq: 10, full: true, lists: [{ id: 1, type: 'INBOX' }], tasks: [{
            id: 5, uuid: 'gone', name: 'Deleted elsewhere', description: '', dueDate: null, closed: false, closingDate: null,
            listId: 1, orderKey: 'a0', scheduleOrderKey: null, deleted: false
        }]
    })
    await local.make({ deleted: true }, 'gone')
    expect(await local.hasPending()).toBe(true)
    await taskSync.sync()
    expect(onRejected).toHaveBeenCalledOnce()
    expect(await local.hasPending()).toBe(false)
})

test('forgets the tasks of another account', async () => {
    const { fetch, received } = backEnd()
    let account = 'first'
    await start({ fetch, accountId: async () => account })
    await taskSync.sync()
    await local.make({ name: 'Of the first account' }, 'new')

    account = 'second'
    await taskSync.sync()

    expect(received).toEqual([])
    expect(local.all()).toEqual([])
    expect(local.accountId).toBe('second')
})

test('sends nothing while the user is logged out', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(null, { status: 401 }))
    const onUnauthorized = vi.fn()
    await start({ fetch, onUnauthorized })
    await local.make({ name: 'Buy milk' }, 'new')

    await taskSync.sync()

    expect(onUnauthorized).toHaveBeenCalledOnce()
    expect(await local.hasPending()).toBe(true)
})

test('a change made after the logout does not go to the next user', async () => {
    const { fetch, received } = backEnd()
    let account = 'first'
    await start({ fetch, accountId: async () => account })
    await taskSync.sync()
    await local.wipe()
    await local.make({ name: 'Made in another tab after the logout' }, 'late')

    account = 'second'
    await taskSync.sync()

    expect(received).toEqual([])
    expect(local.all()).toEqual([])
})

test('sends a change again when the response is lost, and the task is made once', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const online = backEnd()
    const fetch = vi.fn<typeof globalThis.fetch>(async (url, init) => {
        if (fetch.mock.calls.length > 1) return online.fetch(url, init)
        await online.fetch(url, init)
        throw new TypeError('Failed to fetch')
    })
    await start({ fetch })
    await local.make({ name: 'Buy milk' }, 'new')

    await taskSync.sync()
    expect(await local.hasPending()).toBe(true)
    await vi.advanceTimersByTimeAsync(5_000)
    await vi.waitFor(() => expect(local.all()).toMatchObject([{ id: 'new', serverId: 1, name: 'Buy milk' }]))

    expect(await local.hasPending()).toBe(false)
    const sent = fetch.mock.calls.filter(([, init]) => init?.method === 'POST').map(([, init]) => init!.body)
    expect(sent).toHaveLength(2)
    expect(sent[1]).toBe(sent[0])
    expect(online.received).toHaveLength(1)
})

test('keeps a change made while the changes are being sent', async () => {
    const online = backEnd()
    const fetch = vi.fn<typeof globalThis.fetch>(async (url, init) => {
        if (init?.method === 'POST') await local.make({ name: 'Buy oat milk' }, 'new')
        return online.fetch(url, init)
    })
    await start({ fetch })
    await local.make({ name: 'Buy milk' }, 'new')

    await taskSync.sync()

    expect(online.received.map(it => it.changes)).toEqual([{ name: 'Buy milk' }])
    expect(await local.hasPending()).toBe(true)
    expect(local.all()).toMatchObject([{ id: 'new', name: 'Buy oat milk' }])
})

test('tries again soon when the network is back, however long the device was offline', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const online = backEnd()
    let network = false
    const fetch = vi.fn<typeof globalThis.fetch>(async (url, init) => {
        if (!network) throw new TypeError('Failed to fetch')
        return online.fetch(url, init)
    })
    await start({ fetch })
    await local.make({ name: 'Buy milk' }, 'new')
    const failed = (tries: number) => vi.waitFor(() => {
        expect(fetch).toHaveBeenCalledTimes(tries)
        expect(vi.getTimerCount()).toBe(1)
    })
    taskSync.start()
    await failed(1)
    for (const [i, delay] of [5_000, 10_000, 20_000].entries()) {
        await vi.advanceTimersByTimeAsync(delay)
        await failed(i + 2)
    }

    // The first try fails, the network is not up yet
    window.dispatchEvent(new Event('online'))
    await failed(5)
    network = true
    await vi.advanceTimersByTimeAsync(5_000)

    await vi.waitFor(async () => expect(await local.hasPending()).toBe(false))
})

test('syncs again when asked to while the sync is ending', async () => {
    const { fetch } = backEnd()
    await start({ fetch })
    const hasPending = local.hasPending.bind(local)
    let asked: Promise<void> | undefined
    // E.g. the back end tells of a change just as the device finished pulling
    vi.spyOn(local, 'hasPending').mockImplementationOnce(() => {
        asked = taskSync.sync()
        return hasPending()
    })

    await taskSync.sync()
    await asked

    expect(fetch.mock.calls.filter(([, init]) => init?.method !== 'POST')).toHaveLength(2)
})
