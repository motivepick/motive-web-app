import { DateTime } from 'luxon'

// The ID is made on the device, see LocalTask
export type ITask = {
    id: string
    name: string
    description: string | null
    dueDate: string | null
    closed: boolean
}

export type UpdateTaskRequest = {
    name?: string
    description?: string | null
    dueDate?: string | null
    deleteDueDate?: boolean
}

export type DueDateExtractionResult = {
    name: string
    dueDate: DateTime | null
}

export type TaskPositionChange = {
    sourceListId: string
    taskId: string
    destinationListId: string
    destinationIndex: number
}

export enum TASK_LIST_ID {
    INBOX = 'INBOX',
    // The open tasks that are not needed any time soon
    LATER = 'LATER',
    CLOSED = 'CLOSED'
}

export type TaskListType = TASK_LIST_ID.INBOX | TASK_LIST_ID.LATER | TASK_LIST_ID.CLOSED

export const TASK_LIST_PATHS: Record<TaskListType, string> = {
    [TASK_LIST_ID.INBOX]: '/',
    [TASK_LIST_ID.LATER]: '/later',
    [TASK_LIST_ID.CLOSED]: '/closed'
}

export type IRephrasedTask = {
    original: string
    rephrased: string
}

export type IUser = {
    id: number
    accountId: string
    name: string
    temporary: boolean
}
