import { TASK_LIST_ID } from '../../models/appModel'
import { applyChange, LocalTask } from '../changes'
import { keyAt } from '../orderKeys'

const NOW = '2027-01-01T10:00:00.000Z'

const task = (id: string, overrides: Partial<LocalTask> = {}): LocalTask => ({
    id, serverId: null, name: id, description: '', dueDate: null, closed: false, closingDate: null,
    list: TASK_LIST_ID.INBOX, orderKey: 'a1', scheduleOrderKey: null, ...overrides
})

describe('applyChange', () => {
    it('puts a closed task on top of the closed ones', () => {
        const closed = task('closed', { list: TASK_LIST_ID.CLOSED, closed: true, orderKey: 'a0' })
        const changed = applyChange({ list: TASK_LIST_ID.CLOSED }, task('a'), 'a', NOW, [closed])!
        expect(changed).toMatchObject({ list: TASK_LIST_ID.CLOSED, closed: true, closingDate: NOW })
        expect(changed.orderKey! < closed.orderKey!).toBe(true)
    })

    it('puts a reopened task with a due date on top of the schedule', () => {
        const scheduled = task('scheduled', { dueDate: NOW, scheduleOrderKey: 'a0' })
        const closed = task('a', { list: TASK_LIST_ID.CLOSED, closed: true, closingDate: NOW, dueDate: NOW, scheduleOrderKey: 'a5' })
        const changed = applyChange({ list: TASK_LIST_ID.INBOX }, closed, 'a', NOW, [scheduled])!
        expect(changed).toMatchObject({ list: TASK_LIST_ID.INBOX, closed: false, closingDate: null })
        expect(changed.scheduleOrderKey! < scheduled.scheduleOrderKey!).toBe(true)
    })

    it('puts a task on top of the schedule when it gets a due date, and keeps its place when the date changes', () => {
        const scheduled = task('scheduled', { dueDate: NOW, scheduleOrderKey: 'a0' })
        const dated = applyChange({ dueDate: NOW }, task('a'), 'a', NOW, [scheduled])!
        expect(dated.scheduleOrderKey! < scheduled.scheduleOrderKey!).toBe(true)
        expect(applyChange({ dueDate: '2027-01-02T10:00:00.000Z' }, dated, 'a', NOW, [scheduled])!.scheduleOrderKey).toBe(dated.scheduleOrderKey)
        expect(applyChange({ dueDate: null }, dated, 'a', NOW, [scheduled])).toMatchObject({ dueDate: null, scheduleOrderKey: null })
    })

    it('creates a task with a due date on top of the inbox and the schedule', () => {
        const created = applyChange({ name: 'New', dueDate: NOW }, undefined, 'new', NOW, [task('a', { dueDate: NOW, scheduleOrderKey: 'a0' })])!
        expect(created).toMatchObject({ name: 'New', list: TASK_LIST_ID.INBOX, serverId: null })
        expect(created.orderKey! < 'a1').toBe(true)
        expect(created.scheduleOrderKey! < 'a0').toBe(true)
    })

    it('does not bring back a task deleted meanwhile, e.g. on another device', () => {
        expect(applyChange({ description: 'Note' }, undefined, 'gone', NOW, [])).toBeNull()
    })
})

describe('keyAt', () => {
    it('puts a task between the neighbours', () => {
        const key = keyAt(['a0', 'a1'], 1)!
        expect('a0' < key && key < 'a1').toBe(true)
    })

    it('puts a task after equal keys, e.g. given on two devices at once, before the next greater one', () => {
        const key = keyAt(['a0', 'a1', 'a1', 'a2'], 2)!
        expect('a1' < key && key < 'a2').toBe(true)
    })
})
