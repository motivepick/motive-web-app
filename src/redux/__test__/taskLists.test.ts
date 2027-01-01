import { DateTime } from 'luxon'
import { TASK_LIST_ID } from '../../models/appModel'
import { LocalTask } from '../../sync/changes'
import { groupSchedule, moveInSchedule, SCHEDULE_FUTURE, SCHEDULE_OVERDUE } from '../taskLists'

const task = (id: number, localDate: string | null): LocalTask => ({
    id: `${id}`,
    serverId: id,
    name: `Task ${id}`,
    description: '',
    dueDate: localDate && DateTime.fromISO(localDate).endOf('day').toUTC().toISO(),
    closed: false,
    closingDate: null,
    list: TASK_LIST_ID.INBOX,
    orderKey: null,
    scheduleOrderKey: null
})

const ids = (tasks: LocalTask[]) => tasks.map(it => Number(it.id))

describe('groupSchedule', () => {
    it('splits the tasks into overdue, the seven days from today and future, keeping their order', () => {
        const groups = groupSchedule([
            task(1, '2027-01-08'),
            task(2, '2026-12-31'),
            task(3, '2027-01-01'),
            task(4, '2027-01-07'),
            task(5, '2027-01-01'),
            task(6, null)
        ], '2027-01-01')

        expect(groups.map(it => it.id)).toEqual([
            SCHEDULE_OVERDUE, '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', SCHEDULE_FUTURE
        ])
        expect(groups.map(it => ids(it.tasks))).toEqual([[2], [3, 5], [], [], [], [], [], [4], [1]])
    })

    it('moves the tasks of yesterday to overdue when the day changes', () => {
        const tasks = [task(1, '2027-01-01')]
        expect(ids(groupSchedule(tasks, '2027-01-01')[1].tasks)).toEqual([1])
        expect(ids(groupSchedule(tasks, '2027-01-02')[0].tasks)).toEqual([1])
    })
})

describe('moveInSchedule', () => {
    const groups = groupSchedule([task(1, '2027-01-01'), task(2, '2027-01-01'), task(3, '2027-01-02'), task(4, '2027-02-01')], '2027-01-01')

    it('keeps the due date when a task moves within its day', () => {
        const { others, index, dueDate } = moveInSchedule(groups, { taskId: '2', sourceListId: '2027-01-01', destinationListId: '2027-01-01', destinationIndex: 0 })
        expect({ others: ids(others), index, dueDate }).toEqual({ others: [1], index: 0, dueDate: null })
    })

    it('sets the due date to the start of the day the task moves to', () => {
        const { others, index, dueDate } = moveInSchedule(groups, { taskId: '1', sourceListId: '2027-01-01', destinationListId: '2027-01-02', destinationIndex: 1 })
        expect({ others: ids(others), index }).toEqual({ others: [3], index: 1 })
        expect(DateTime.fromISO(dueDate!).toISO()).toEqual(DateTime.fromISO('2027-01-02').toISO())
    })

    it('sets the due date to the first day after the week when a task moves to the future', () => {
        const { dueDate } = moveInSchedule(groups, { taskId: '1', sourceListId: '2027-01-01', destinationListId: SCHEDULE_FUTURE, destinationIndex: 0 })
        expect(DateTime.fromISO(dueDate!).toISO()).toEqual(DateTime.fromISO('2027-01-08').toISO())
    })
})
