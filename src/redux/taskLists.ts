import { DateTime } from 'luxon'
import { TaskPositionChange } from '../models/appModel'
import { LocalTask } from '../sync/changes'

export const SCHEDULE_OVERDUE = 'SCHEDULE_OVERDUE'
export const SCHEDULE_FUTURE = 'SCHEDULE_FUTURE'
export const SCHEDULE_DAYS = 7

/**
 * A part of the schedule. Its ID is the ID of its drop zone: the day as an ISO date, or one of the two above.
 * It starts at the start of the day (the overdue part starts nowhere).
 */
export type ScheduleGroup = {
    id: string
    start: DateTime | null
    tasks: LocalTask[]
}

const localDate = (isoDateTime: string) => DateTime.fromISO(isoDateTime).toISODate()!

/**
 * Splits the schedule (the scheduled tasks in the user's order) into the overdue tasks, the next seven days and the
 * future tasks. The days are counted from today, so the split must be repeated when the day changes.
 */
export const groupSchedule = (tasks: LocalTask[], today: string): ScheduleGroup[] => {
    const start = DateTime.fromISO(today)
    const days = Array.from({ length: SCHEDULE_DAYS }, (_, i) => start.plus({ days: i }))
    const futureStart = start.plus({ days: SCHEDULE_DAYS })
    const groups: ScheduleGroup[] = [
        { id: SCHEDULE_OVERDUE, start: null, tasks: [] },
        ...days.map(day => ({ id: day.toISODate()!, start: day, tasks: [] })),
        { id: SCHEDULE_FUTURE, start: futureStart, tasks: [] }
    ]
    const futureId = futureStart.toISODate()!
    tasks.filter(it => it.dueDate).forEach(task => {
        const date = localDate(task.dueDate!)
        const id = date < today ? SCHEDULE_OVERDUE : date >= futureId ? SCHEDULE_FUTURE : date
        groups.find(it => it.id === id)!.tasks.push(task)
    })
    return groups
}

/**
 * Where a task dragged from one group to another (or within one group) goes: the tasks of the group it is dropped
 * among and its index there, and the new due date, the start of the group, or null if it stayed in its group.
 */
export const moveInSchedule = (groups: ScheduleGroup[], change: TaskPositionChange): { others: LocalTask[], index: number, dueDate: string | null } => {
    const { taskId, sourceListId, destinationListId, destinationIndex } = change
    const destination = groups.find(it => it.id === destinationListId)!
    return {
        others: destination.tasks.filter(it => it.id !== taskId),
        index: destinationIndex,
        dueDate: sourceListId === destinationListId ? null : destination.start!.toUTC().toISO()
    }
}
