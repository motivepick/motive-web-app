import { DateTime } from 'luxon'

export type IPage = {
    size: number
    number: number
    totalElements: number
    totalPages: number
}

export type ISearchUserTasksResponse = {
    content: ITask[]
    page: IPage
}

export type RescheduleTaskRequest = {
    dueDate: string | null
    taskIds: number[]
}

export type ITask = {
    id: number
    name: string
    description: string | null
    dueDate: string | null
    closed: boolean
}

// Dates are ISO strings, so the requests can be kept in the Redux state
export type CreateTaskRequest = {
    name?: string
    description?: string | null
    dueDate?: string | null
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
    taskId: number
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

// The loaded part of a task list, its first tasks
export type TaskList = {
    tasks: ITask[]
    totalElements: number
}

export type TaskListPageRequest = {
    type: TaskListType
    offset: number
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
