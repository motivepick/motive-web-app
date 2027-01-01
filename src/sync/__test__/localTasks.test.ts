import 'fake-indexeddb/auto'
import { TASK_LIST_ID } from '../../models/appModel'
import { SyncChanges } from '../changes'
import { LocalTasks } from '../localTasks'

const INBOX = 1
const CLOSED = 3

const synced = (id: number, overrides: Partial<SyncChanges['tasks'][number]> = {}): SyncChanges['tasks'][number] => ({
    id, uuid: `task-${id}`, name: `Task ${id}`, description: '', dueDate: null, closed: false, closingDate: null,
    listId: INBOX, orderKey: `a${id}`, scheduleOrderKey: null, deleted: false, ...overrides
})

const pulled = (seq: number, tasks: SyncChanges['tasks'], full = true): SyncChanges => ({
    seq, full, tasks, lists: [{ id: INBOX, type: 'INBOX' }, { id: 2, type: 'LATER' }, { id: CLOSED, type: 'CLOSED' }]
})

const names = (local: LocalTasks) => local.all().map(it => it.name).sort()

let name: string
const opened: LocalTasks[] = []
const open = async () => {
    const local = await LocalTasks.open(name)
    opened.push(local)
    return local
}

beforeEach(() => {
    name = `test-${crypto.randomUUID()}`
})

afterEach(() => opened.splice(0).forEach(it => it.close()))

test('a change shows at once and stays on the device with the command for the back end', async () => {
    const local = await open()
    const saving = local.make({ name: 'Buy milk' }, 'new')
    expect(names(local)).toEqual(['Buy milk'])
    expect(await saving).toBe(true)

    const reopened = await open()
    expect(names(reopened)).toEqual(['Buy milk'])
    expect((await reopened.pending()).map(it => it.changes)).toEqual([{ name: 'Buy milk' }])
})

test('the changes the back end has not got yet stay on top of the pulled tasks', async () => {
    const local = await open()
    await local.apply(pulled(1, [synced(1), synced(2)]))
    await local.make({ list: TASK_LIST_ID.CLOSED }, 'task-1')

    await local.apply(pulled(2, [synced(1, { name: 'Renamed elsewhere' }), synced(2)]))

    expect(local.all().find(it => it.id === 'task-1')).toMatchObject({ name: 'Renamed elsewhere', list: TASK_LIST_ID.CLOSED })
    expect((await open()).all().find(it => it.id === 'task-1')).toMatchObject({ list: TASK_LIST_ID.CLOSED })
})

test('the changes of the back end are added to the known tasks', async () => {
    const local = await open()
    await local.apply(pulled(1, [synced(1), synced(2)]))
    await local.apply(pulled(2, [synced(2, { deleted: true }), synced(3)], false))
    expect(names(local)).toEqual(['Task 1', 'Task 3'])
})

test('an answer older than the tasks on the device is skipped, e.g. a slow pull of another tab', async () => {
    const local = await open()
    await local.apply(pulled(5, [synced(1, { name: 'New' })]))
    await local.apply(pulled(4, [synced(1, { name: 'Old' })], false))
    expect(names(local)).toEqual(['New'])
})

test('the whole state from a back end restored from a backup is taken, though its seq is smaller', async () => {
    const local = await open()
    await local.apply(pulled(5, [synced(1, { name: 'Lost in the restore' })]))
    await local.apply(pulled(3, [synced(2, { name: 'Restored' })]))
    expect(names(local)).toEqual(['Restored'])
    expect(local.seq).toBe(3)
})

test('a pull that ends after a logout does not bring the tasks back', async () => {
    const local = await open()
    const generation = local.generation
    await local.wipe()
    await local.apply(pulled(1, [synced(1)]), generation)
    expect(local.all()).toEqual([])
    expect(local.pulled).toBe(false)
})

test('a change made while a pull is saved is not lost', async () => {
    const local = await open()
    await local.apply(pulled(1, [synced(1)]))
    const pulling = local.apply(pulled(2, [synced(1), synced(2)]))
    const making = local.make({ name: 'Renamed' }, 'task-1')
    expect(local.all().find(it => it.id === 'task-1')?.name).toBe('Renamed')
    await Promise.all([pulling, making])

    expect(names(local)).toEqual(['Renamed', 'Task 2'])
    expect(names(await open())).toEqual(['Renamed', 'Task 2'])
})

test('another tab shows the change', async () => {
    const tab = await open()
    const otherTab = await open()
    await tab.make({ name: 'From the other tab' }, 'new')
    await vi.waitFor(() => expect(names(otherTab)).toEqual(['From the other tab']))
})
