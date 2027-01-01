import { TASK_LIST_ID, TaskListType } from '../models/appModel'
import { compareKeys, keyOnTop } from './orderKeys'

/** A task as it is kept on the device. The ID is made on the device, so a task exists before the back end knows it. */
export type LocalTask = {
    id: string
    // The back end's ID, null until the task reaches it
    serverId: number | null
    name: string
    description: string
    dueDate: string | null
    closed: boolean
    closingDate: string | null
    list: TaskListType
    // The place in the list and in the schedule, sorted by the key and then by the back end's ID
    orderKey: string | null
    scheduleOrderKey: string | null
}

/**
 * A change of a task made on the device. Only the set fields change, as in the commands of `POST /sync`. A list without
 * an order key puts the task on top of it, a due date set on a task without one puts it on top of the schedule.
 */
export type TaskChange = {
    name?: string
    description?: string
    // Null removes it
    dueDate?: string | null
    list?: TaskListType
    orderKey?: string
    scheduleOrderKey?: string
    deleted?: boolean
}

/** A change waiting to be sent, see `POST /sync` */
export type SyncCommand = {
    commandId: string
    taskId: string
    // The number of the last change of the back end the device had seen when the change was made
    baseSeq: number
    changedAt: string
    changes: TaskChange
}

export type SyncResult = {
    seq: number
    results: { commandId: string, status: 'APPLIED' | 'OVERWRITTEN' | 'REJECTED' }[]
}

/** What changed on the back end, see `GET /sync`. If full, these are all the tasks and lists. */
export type SyncChanges = {
    seq: number
    full: boolean
    tasks: {
        id: number
        uuid: string
        name: string
        description: string
        dueDate: string | null
        closed: boolean
        closingDate: string | null
        listId: number | null
        orderKey: string | null
        scheduleOrderKey: string | null
        deleted: boolean
    }[]
    lists: { id: number, type: string }[]
}

const TASK_LISTS: string[] = [TASK_LIST_ID.INBOX, TASK_LIST_ID.LATER, TASK_LIST_ID.CLOSED]

export const isTaskList = (type: string): type is TaskListType => TASK_LISTS.includes(type)

// Like the back end: by the key, then by the ID. The tasks the back end does not know yet come after the known ones.
const byId = (a: LocalTask, b: LocalTask) =>
    (a.serverId ?? Number.MAX_SAFE_INTEGER) - (b.serverId ?? Number.MAX_SAFE_INTEGER) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

export const inListOrder = (a: LocalTask, b: LocalTask) => compareKeys(a.orderKey, b.orderKey) || byId(a, b)

export const inScheduleOrder = (a: LocalTask, b: LocalTask) => compareKeys(a.scheduleOrderKey, b.scheduleOrderKey) || byId(a, b)

// The schedule is the open inbox tasks with a due date
export const isScheduled = (task: LocalTask) => task.list === TASK_LIST_ID.INBOX && task.dueDate !== null

/** The task after the change, null if it is deleted. The other tasks are where a new key is made among. */
export const applyChange = (change: TaskChange, task: LocalTask | undefined, id: string, changedAt: string, tasks: Iterable<LocalTask>): LocalTask | null => {
    if (change.deleted) return null
    if (!task && change.name === undefined) return null
    const others = () => [...tasks].filter(it => it.id !== id)
    const changed: LocalTask = task ? { ...task } : {
        id, serverId: null, name: '', description: '', dueDate: null, closed: false, closingDate: null,
        list: TASK_LIST_ID.INBOX, orderKey: null, scheduleOrderKey: null
    }
    if (change.name !== undefined) changed.name = change.name
    if (change.description !== undefined) changed.description = change.description
    const putOnTopOfSchedule = () => {
        changed.scheduleOrderKey = keyOnTop(others().filter(isScheduled).map(it => it.scheduleOrderKey))
    }
    if (change.dueDate !== undefined) {
        const wasScheduled = !!task && task.dueDate !== null
        changed.dueDate = change.dueDate
        if (change.dueDate === null) changed.scheduleOrderKey = null
        else if (!wasScheduled) putOnTopOfSchedule()
    }
    const destination = change.list ?? changed.list
    if (destination !== changed.list || !task) {
        if (destination === TASK_LIST_ID.CLOSED) {
            changed.closed = true
            changed.closingDate = changedAt
        } else if (changed.list === TASK_LIST_ID.CLOSED) {
            changed.closed = false
            changed.closingDate = null
            if (changed.dueDate !== null) putOnTopOfSchedule()
        }
        changed.list = destination
        changed.orderKey = change.orderKey ?? keyOnTop(others().filter(it => it.list === destination).map(it => it.orderKey))
    } else if (change.orderKey !== undefined) {
        changed.orderKey = change.orderKey
    }
    if (change.scheduleOrderKey !== undefined) changed.scheduleOrderKey = change.scheduleOrderKey
    return changed
}

/** The tasks of the back end after the pull. A task of a list the app does not show is dropped. */
export const pulledTasks = (changes: SyncChanges, lists: Map<number, string>, known: Map<string, LocalTask>): Map<string, LocalTask> => {
    const tasks = changes.full ? new Map<string, LocalTask>() : new Map(known)
    for (const synced of changes.tasks) {
        const list = synced.listId === null ? undefined : lists.get(synced.listId)
        if (synced.deleted || !list || !isTaskList(list)) {
            tasks.delete(synced.uuid)
            continue
        }
        tasks.set(synced.uuid, {
            id: synced.uuid,
            serverId: synced.id,
            name: synced.name,
            description: synced.description ?? '',
            dueDate: synced.dueDate,
            closed: synced.closed,
            closingDate: synced.closingDate,
            list,
            orderKey: synced.orderKey,
            scheduleOrderKey: synced.scheduleOrderKey
        })
    }
    return tasks
}

/** Makes the changes on top of the tasks, e.g. the ones the back end has not got yet */
export const replay = (tasks: Map<string, LocalTask>, commands: SyncCommand[]): Map<string, LocalTask> => {
    for (const command of commands) {
        const changed = applyChange(command.changes, tasks.get(command.taskId), command.taskId, command.changedAt, tasks.values())
        if (changed) tasks.set(command.taskId, changed)
        else tasks.delete(command.taskId)
    }
    return tasks
}
