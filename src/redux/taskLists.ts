import { DateTime } from 'luxon'
import { ISearchUserTasksResponse, ITask, TaskList, TaskPositionChange, UpdateTaskRequest } from '../models/appModel'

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
    tasks: ITask[]
}

const localDate = (isoDateTime: string) => DateTime.fromISO(isoDateTime).toISODate()!

/**
 * Splits the schedule (the scheduled tasks in the user's order) into the overdue tasks, the next seven days and the
 * future tasks. The days are counted from today, so the split must be repeated when the day changes.
 */
export const groupSchedule = (tasks: ITask[], today: string): ScheduleGroup[] => {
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
 * The schedule after a task was dragged from one group to another (or within one group): the new order of all the
 * tasks and the new due date of the task, the start of the group it was dropped to, or null if it stayed in its group.
 */
export const moveInSchedule = (groups: ScheduleGroup[], change: TaskPositionChange): { taskIds: number[], dueDate: string | null } => {
    const { taskId, sourceListId, destinationListId, destinationIndex } = change
    const ids = new Map(groups.map(it => [it.id, it.tasks.map(task => task.id).filter(id => id !== taskId)]))
    ids.get(destinationListId)!.splice(destinationIndex, 0, taskId)
    const destination = groups.find(it => it.id === destinationListId)!
    return {
        taskIds: groups.flatMap(it => ids.get(it.id)!),
        dueDate: sourceListId === destinationListId ? null : destination.start!.toUTC().toISO()
    }
}

/**
 * Removes the task from the list. The total is decreased also when the task is not among the loaded tasks, if it is
 * known to be in the list on the server.
 */
export const removeTask = (list: TaskList, id: number, inList = false) => {
    const index = list.tasks.findIndex(it => it.id === id)
    if (index >= 0) list.tasks.splice(index, 1)
    if (index >= 0 || inList) list.totalElements -= 1
}

export const prependTask = (list: TaskList, task: ITask) => insertTask(list, task, 0)

export const insertTask = (list: TaskList, task: ITask, index: number) => {
    if (list.tasks.some(it => it.id === task.id)) return
    list.tasks.splice(index, 0, task)
    list.totalElements += 1
}

export const replaceTask = (tasks: ITask[], task: ITask) => {
    const index = tasks.findIndex(it => it.id === task.id)
    if (index >= 0) tasks[index] = task
}

export const moveTask = (tasks: ITask[], id: number, index: number) => {
    const from = tasks.findIndex(it => it.id === id)
    if (from < 0) return
    const [task] = tasks.splice(from, 1)
    tasks.splice(index, 0, task)
}

export const applyUpdate = (task: ITask, request: UpdateTaskRequest): ITask => ({
    ...task,
    ...request.name !== undefined && { name: request.name },
    ...request.description !== undefined && { description: request.description },
    ...request.deleteDueDate ? { dueDate: null } : request.dueDate && { dueDate: request.dueDate }
})

/**
 * Adds the next page to the list. The list could shift on the server since the previous page (e.g. a task was added
 * elsewhere), so a page may repeat some tasks. A page with nothing new means the end, otherwise it would be loaded forever.
 */
export const appendPage = (list: TaskList, page: ISearchUserTasksResponse) => {
    const newTasks = page.content.filter(task => !list.tasks.some(it => it.id === task.id))
    list.tasks.push(...newTasks)
    list.totalElements = newTasks.length === 0 ? list.tasks.length : page.page.totalElements
}
