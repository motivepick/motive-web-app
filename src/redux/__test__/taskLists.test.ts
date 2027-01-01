import { DateTime } from 'luxon'
import { ITask } from '../../models/appModel'
import { appendPage, groupSchedule, moveInSchedule, SCHEDULE_FUTURE, SCHEDULE_OVERDUE } from '../taskLists'

const task = (id: number, localDate: string | null): ITask => ({
    id,
    name: `Task ${id}`,
    description: null,
    dueDate: localDate && DateTime.fromISO(localDate).endOf('day').toUTC().toISO(),
    closed: false
})

const ids = (tasks: ITask[]) => tasks.map(it => it.id)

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
        expect(moveInSchedule(groups, { taskId: 2, sourceListId: '2027-01-01', destinationListId: '2027-01-01', destinationIndex: 0 }))
            .toEqual({ taskIds: [2, 1, 3, 4], dueDate: null })
    })

    it('sets the due date to the start of the day the task moves to', () => {
        const { taskIds, dueDate } = moveInSchedule(groups, { taskId: 1, sourceListId: '2027-01-01', destinationListId: '2027-01-02', destinationIndex: 1 })
        expect(taskIds).toEqual([2, 3, 1, 4])
        expect(DateTime.fromISO(dueDate!).toISO()).toEqual(DateTime.fromISO('2027-01-02').toISO())
    })

    it('sets the due date to the first day after the week when a task moves to the future', () => {
        const { dueDate } = moveInSchedule(groups, { taskId: 1, sourceListId: '2027-01-01', destinationListId: SCHEDULE_FUTURE, destinationIndex: 0 })
        expect(DateTime.fromISO(dueDate!).toISO()).toEqual(DateTime.fromISO('2027-01-08').toISO())
    })
})

describe('appendPage', () => {
    const page = (totalElements: number, ...tasks: ITask[]) => ({ content: tasks, page: { size: 0, number: 0, totalPages: 0, totalElements } })

    it('skips the tasks that are already in the list', () => {
        // A task was added elsewhere, so the list shifted on the server and the page starts with a known task
        const list = { tasks: [task(1, null), task(2, null)], totalElements: 4 }
        appendPage(list, page(5, task(2, null), task(3, null)))
        expect(list).toEqual({ tasks: [task(1, null), task(2, null), task(3, null)], totalElements: 5 })
    })

    it('ends the list on a page with nothing new, so it is not requested forever', () => {
        const list = { tasks: [task(1, null), task(2, null)], totalElements: 3 }
        appendPage(list, page(3, task(2, null)))
        expect(list.totalElements).toBe(2)
    })
})
