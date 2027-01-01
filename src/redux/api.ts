import { createApi, fetchBaseQuery, FetchBaseQueryError, QueryReturnValue } from '@reduxjs/toolkit/query/react'
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit'
import {
    CreateTaskRequest,
    IRephrasedTask,
    ISearchUserTasksResponse,
    ITask,
    IUser,
    RescheduleTaskRequest,
    TASK_LIST_ID,
    TaskList,
    TaskListPageRequest,
    TaskListType,
    TaskPositionChange,
    UpdateTaskRequest
} from '../models/appModel'
import { API_URL, DEFAULT_LIMIT } from '../config'
import { appendPage, applyUpdate, insertTask, moveTask, prependTask, removeTask, replaceTask } from './taskLists'

export const MAX_FETCH_ATTEMPTS = 3

export const TASKS_TAG = 'Tasks'

type Dispatch = ThunkDispatch<any, any, UnknownAction>
type Undo = () => void
type ListUpdates = { [key in TaskListType]?: (list: TaskList) => void } & { schedule?: (tasks: ITask[]) => void }

const TASK_LISTS = [TASK_LIST_ID.INBOX, TASK_LIST_ID.LATER, TASK_LIST_ID.CLOSED] as const

const OPEN_TASK_LISTS = [TASK_LIST_ID.INBOX, TASK_LIST_ID.LATER] as const

// Changes of the tasks that started or ended, and the ones still waiting for the back end
let changes = 0
let changesInProgress = 0

/**
 * Loads tasks that are fresh: if a task changed while they were loading, the response may not have the change yet,
 * but it would replace the tasks that already show the change, so they are loaded again.
 */
const fetchFresh = async <T>(fetch: () => PromiseLike<QueryReturnValue<unknown, FetchBaseQueryError, unknown>> | QueryReturnValue<unknown, FetchBaseQueryError, unknown>): Promise<{ data: T } | { error: FetchBaseQueryError }> => {
    for (let attempt = 1; ; attempt++) {
        const before = changes
        const settled = changesInProgress === 0
        const result = await fetch()
        if (result.error) return { error: result.error }
        if (settled && changes === before || attempt === MAX_FETCH_ATTEMPTS) return { data: result.data as T }
    }
}

// Whether a change reached the back end, for the UI that must not lose what the user typed
export const saved = (mutation: { unwrap: () => Promise<unknown> }): Promise<boolean> => mutation.unwrap().then(() => true, () => false)

const saveFailedListeners = new Set<() => void>()

// Lets the UI tell the user that a change did not reach the back end and was undone
export const onSaveFailed = (listener: () => void): Undo => {
    saveFailedListeners.add(listener)
    return () => saveFailedListeners.delete(listener)
}

/**
 * Keeps track of a change of the tasks (see fetchFresh) and undoes what it changed in advance if it fails.
 */
const trackChange = async <T>(queryFulfilled: Promise<{ data: T }>, undo?: Undo): Promise<T | null> => {
    changes++
    changesInProgress++
    try {
        return (await queryFulfilled).data
    } catch {
        undo?.()
        saveFailedListeners.forEach(it => it())
        return null
    } finally {
        changes++
        changesInProgress--
    }
}

/**
 * Changes the tasks in all the lists the user may see, so a change shows at once everywhere. Returns what undoes it.
 */
const updateEverywhere = (dispatch: Dispatch, updates: ListUpdates): Undo => {
    const patches = [
        ...TASK_LISTS.filter(type => updates[type]).map(type => dispatch(api.util.updateQueryData('fetchTaskList', type, updates[type]!))),
        ...updates.schedule ? [dispatch(api.util.updateQueryData('fetchSchedule', undefined, updates.schedule))] : []
    ]
    return () => patches.forEach(it => it.undo())
}

const replaceEverywhere = (dispatch: Dispatch, task: ITask) => updateEverywhere(dispatch, {
    [TASK_LIST_ID.INBOX]: list => replaceTask(list.tasks, task),
    [TASK_LIST_ID.LATER]: list => replaceTask(list.tasks, task),
    [TASK_LIST_ID.CLOSED]: list => replaceTask(list.tasks, task),
    schedule: tasks => replaceTask(tasks, task)
})

// The open list the task is in, the inbox if the task is not loaded
const findOpenList = (getState: () => unknown, id: number): TaskListType => {
    const state = getState() as Parameters<ReturnType<typeof api.endpoints.fetchSchedule.select>>[0]
    const inList = (type: TaskListType) => api.endpoints.fetchTaskList.select(type)(state).data?.tasks.some(it => it.id === id)
    return OPEN_TASK_LISTS.find(inList) ?? TASK_LIST_ID.INBOX
}

const findTask = (getState: () => unknown, id: number): ITask | undefined => {
    const state = getState() as Parameters<ReturnType<typeof api.endpoints.fetchSchedule.select>>[0]
    const lists: (ITask[] | undefined)[] = [
        ...TASK_LISTS.map(type => api.endpoints.fetchTaskList.select(type)(state).data?.tasks),
        api.endpoints.fetchSchedule.select(undefined)(state).data
    ]
    return lists.flatMap(it => it ?? []).find(it => it.id === id)
}

// A list loaded again keeps as many tasks as it has, otherwise it would shrink to the first page and the scroll would jump
const loadedCount = (getState: () => unknown, type: TaskListType): number => {
    const state = getState() as Parameters<ReturnType<typeof api.endpoints.fetchSchedule.select>>[0]
    return api.endpoints.fetchTaskList.select(type)(state).data?.tasks.length ?? 0
}

const unschedule = (tasks: ITask[], id: number) => removeTask({ tasks, totalElements: 0 }, id)

const schedule = (tasks: ITask[], task: ITask) => {
    if (task.dueDate && !task.closed && !tasks.some(it => it.id === task.id)) tasks.unshift(task)
}

export const api = createApi({
    reducerPath: 'api',
    baseQuery: fetchBaseQuery({ baseUrl: API_URL, credentials: 'include' }),
    tagTypes: [TASKS_TAG],
    endpoints: (builder) => ({
        rephraseTask: builder.mutation<IRephrasedTask, string>({
            query: (originalTask) => ({
                url: '/rephrase',
                method: 'POST',
                body: originalTask
            })
        }),
        fetchUser: builder.query<IUser, void>({
            query: () => '/user'
        }),
        // The first page of a list, loadMoreTasks adds the next ones
        fetchTaskList: builder.query<TaskList, TaskListType>({
            queryFn: async (type, { getState }, _extraOptions, baseQuery) => {
                const limit = Math.max(DEFAULT_LIMIT, loadedCount(getState, type))
                const result = await fetchFresh<ISearchUserTasksResponse>(() => baseQuery(`/task-lists/${type}?offset=0&limit=${limit}`))
                return 'error' in result ? result : { data: { tasks: result.data.content, totalElements: result.data.page.totalElements } }
            },
            keepUnusedDataFor: Infinity,
            providesTags: [TASKS_TAG]
        }),
        loadMoreTasks: builder.mutation<ISearchUserTasksResponse, TaskListPageRequest>({
            // The page is added before the mutation ends, otherwise the UI would see it ended with the list still short and load the same page again
            queryFn: async ({ type, offset }, { dispatch }, _extraOptions, baseQuery) => {
                const result = await fetchFresh<ISearchUserTasksResponse>(() => baseQuery(`/task-lists/${type}?offset=${offset}&limit=${DEFAULT_LIMIT}`))
                if ('data' in result) updateEverywhere(dispatch, { [type]: (list: TaskList) => appendPage(list, result.data) })
                return result
            }
        }),
        // The scheduled open tasks in the user's order, the UI splits them into days
        fetchSchedule: builder.query<ITask[], void>({
            queryFn: (_arg, _api, _extraOptions, baseQuery) => fetchFresh<ITask[]>(() => baseQuery('/schedule')),
            keepUnusedDataFor: Infinity,
            providesTags: [TASKS_TAG]
        }),
        createTask: builder.mutation<ITask, CreateTaskRequest>({
            query: (task) => ({
                url: '/tasks',
                method: 'POST',
                body: task
            }),
            // Not in advance, the task gets its ID from the back end
            onQueryStarted: async (_request, { dispatch, queryFulfilled }) => {
                const task = await trackChange(queryFulfilled)
                if (task) updateEverywhere(dispatch, {
                    [TASK_LIST_ID.INBOX]: list => prependTask(list, task),
                    schedule: tasks => schedule(tasks, task)
                })
            }
        }),
        closeTask: builder.mutation<ITask, number>({
            query: (id) => ({
                url: `/tasks/${id}/closing`,
                method: 'PUT'
            }),
            onQueryStarted: async (id, { dispatch, getState, queryFulfilled }) => {
                const task = findTask(getState, id)
                const openList = findOpenList(getState, id)
                const undo = updateEverywhere(dispatch, {
                    [openList]: (list: TaskList) => removeTask(list, id, true),
                    [TASK_LIST_ID.CLOSED]: list => {
                        if (task) prependTask(list, { ...task, closed: true })
                    },
                    schedule: tasks => unschedule(tasks, id)
                })
                const closed = await trackChange(queryFulfilled, undo)
                if (!closed) return
                updateEverywhere(dispatch, { [TASK_LIST_ID.CLOSED]: list => prependTask(list, closed) })
                replaceEverywhere(dispatch, closed)
            }
        }),
        reopenTask: builder.mutation<ITask, number>({
            query: (id) => ({
                url: `/tasks/${id}/reopen`,
                method: 'PUT'
            }),
            onQueryStarted: async (id, { dispatch, getState, queryFulfilled }) => {
                const task = findTask(getState, id)
                const reopen = (task: ITask) => updateEverywhere(dispatch, {
                    [TASK_LIST_ID.CLOSED]: list => removeTask(list, id, true),
                    [TASK_LIST_ID.INBOX]: list => prependTask(list, task),
                    schedule: tasks => schedule(tasks, task)
                })
                const undo = task ? reopen({ ...task, closed: false }) : () => null
                const reopened = await trackChange(queryFulfilled, undo)
                if (!reopened) return
                // Only now the task may be known, e.g. when it is reopened right after it was closed
                if (!task) reopen(reopened)
                replaceEverywhere(dispatch, reopened)
            }
        }),
        deleteTask: builder.mutation<ITask, number>({
            query: (id) => ({
                url: `/tasks/${id}`,
                method: 'DELETE'
            }),
            onQueryStarted: async (id, { dispatch, getState, queryFulfilled }) => {
                const task = findTask(getState, id)
                const openList = findOpenList(getState, id)
                const undo = updateEverywhere(dispatch, {
                    [TASK_LIST_ID.INBOX]: list => removeTask(list, id, task && !task.closed && openList === TASK_LIST_ID.INBOX),
                    [TASK_LIST_ID.LATER]: list => removeTask(list, id, task && !task.closed && openList === TASK_LIST_ID.LATER),
                    [TASK_LIST_ID.CLOSED]: list => removeTask(list, id, task?.closed),
                    schedule: tasks => unschedule(tasks, id)
                })
                await trackChange(queryFulfilled, undo)
            }
        }),
        updateTask: builder.mutation<ITask, { id: number, request: UpdateTaskRequest }>({
            query: ({ id, request }) => ({
                url: `/tasks/${id}`,
                method: 'PUT',
                body: request
            }),
            onQueryStarted: async ({ id, request }, { dispatch, getState, queryFulfilled }) => {
                const task = findTask(getState, id)
                const update = (tasks: ITask[]) => {
                    const index = tasks.findIndex(it => it.id === id)
                    if (index >= 0) tasks[index] = applyUpdate(tasks[index], request)
                }
                const undo = updateEverywhere(dispatch, {
                    [TASK_LIST_ID.INBOX]: list => update(list.tasks),
                    [TASK_LIST_ID.LATER]: list => update(list.tasks),
                    [TASK_LIST_ID.CLOSED]: list => update(list.tasks),
                    // Like on the back end: a task that gets a due date comes first in the schedule, and a task that
                    // gets another one keeps its place
                    schedule: tasks => {
                        update(tasks)
                        if (request.deleteDueDate) unschedule(tasks, id)
                        else if (task && findOpenList(getState, id) === TASK_LIST_ID.INBOX) schedule(tasks, applyUpdate(task, request))
                    }
                })
                const updated = await trackChange(queryFulfilled, undo)
                if (updated) replaceEverywhere(dispatch, updated)
            }
        }),
        // Moves a task within a list, or between the inbox and the later tasks. Only the inbox tasks are in the schedule.
        moveTask: builder.mutation<ITask, TaskPositionChange>({
            query: (change) => ({
                url: '/orders',
                method: 'POST',
                body: change
            }),
            onQueryStarted: async ({ sourceListId, taskId, destinationListId, destinationIndex }, { dispatch, getState, queryFulfilled }) => {
                const task = findTask(getState, taskId)
                const undo = updateEverywhere(dispatch, sourceListId === destinationListId
                    ? { [sourceListId]: (list: TaskList) => moveTask(list.tasks, taskId, destinationIndex) }
                    : {
                        [sourceListId]: (list: TaskList) => removeTask(list, taskId, true),
                        [destinationListId]: (list: TaskList) => {
                            if (task) insertTask(list, task, destinationIndex)
                        },
                        schedule: tasks => destinationListId === TASK_LIST_ID.INBOX ? task && schedule(tasks, task) : unschedule(tasks, taskId)
                    })
                await trackChange(queryFulfilled, undo)
            }
        }),
        // Moves a task within the schedule: sets the new order of all the scheduled tasks and, if given, the due date
        rescheduleTask: builder.mutation<ITask, RescheduleTaskRequest & { id: number }>({
            query: ({ id, ...request }) => ({
                url: `/tasks/${id}/reschedule`,
                method: 'POST',
                body: request
            }),
            onQueryStarted: async ({ id, taskIds, dueDate }, { dispatch, queryFulfilled }) => {
                const reschedule = (task: ITask) => task.id === id && dueDate ? { ...task, dueDate } : task
                const undo = updateEverywhere(dispatch, {
                    [TASK_LIST_ID.INBOX]: list => {
                        list.tasks = list.tasks.map(reschedule)
                    },
                    schedule: tasks => {
                        const byId = new Map(tasks.map(it => [it.id, reschedule(it)]))
                        tasks.splice(0, tasks.length, ...taskIds.flatMap(it => byId.get(it) ?? []))
                    }
                })
                const rescheduled = await trackChange(queryFulfilled, undo)
                if (rescheduled) replaceEverywhere(dispatch, rescheduled)
            }
        })
    })
})

/**
 * Loads again the tasks the user has seen, so the changes made elsewhere (another device, an agent) show up. A list that
 * is being loaded already is not loaded twice.
 */
export const refreshTasks = (dispatch: Dispatch, getState: () => unknown) => {
    const state = getState() as Parameters<ReturnType<typeof api.endpoints.fetchSchedule.select>>[0]
    TASK_LISTS
        .filter(type => api.endpoints.fetchTaskList.select(type)(state).data)
        .forEach(type => dispatch(api.endpoints.fetchTaskList.initiate(type, { forceRefetch: true, subscribe: false })))
    if (api.endpoints.fetchSchedule.select(undefined)(state).data) {
        dispatch(api.endpoints.fetchSchedule.initiate(undefined, { forceRefetch: true, subscribe: false }))
    }
}

// Refreshes the tasks when the user comes back to the app or the network comes back
export const refreshTasksOnReturn = (dispatch: Dispatch, getState: () => unknown): Undo => {
    const refresh = () => document.visibilityState === 'visible' && refreshTasks(dispatch, getState)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
        window.removeEventListener('focus', refresh)
        window.removeEventListener('online', refresh)
        document.removeEventListener('visibilitychange', refresh)
    }
}

const RECONNECT_DELAY = 5_000
const MAX_RECONNECT_DELAY = 60_000

/**
 * Refreshes the tasks as soon as they change elsewhere, e.g. an agent groomed them or they were changed on another
 * device. The back end sends the number of the user's last change on connect and after each change. The own changes
 * of this tab come too: the tasks are few, loading them again is simpler than telling the own changes apart.
 */
export const refreshTasksOnChange = (dispatch: Dispatch, getState: () => unknown): Undo => {
    let lastSeq: number | undefined
    let source: EventSource | undefined
    let reconnect: ReturnType<typeof setTimeout> | undefined
    let delay = RECONNECT_DELAY
    const connect = () => {
        source = new EventSource(`${API_URL}/sync/events`)
        source.onopen = () => delay = RECONNECT_DELAY
        source.onmessage = event => {
            const { seq } = JSON.parse(event.data) as { seq: number }
            // A hidden tab refreshes when the user comes back, see refreshTasksOnReturn
            if (lastSeq !== undefined && seq > lastSeq && document.visibilityState === 'visible') refreshTasks(dispatch, getState)
            lastSeq = Math.max(lastSeq ?? seq, seq)
        }
        // The browser connects again by itself after a lost connection, but not after an error response, e.g. while the
        // back end is being deployed
        source.onerror = () => {
            if (source?.readyState !== EventSource.CLOSED) return
            reconnect = setTimeout(connect, delay)
            delay = Math.min(delay * 2, MAX_RECONNECT_DELAY)
        }
    }
    connect()
    return () => {
        clearTimeout(reconnect)
        source?.close()
    }
}

export const {
    useRephraseTaskMutation,
    useFetchUserQuery,
    useFetchTaskListQuery,
    useLoadMoreTasksMutation,
    useFetchScheduleQuery,
    useCreateTaskMutation,
    useCloseTaskMutation,
    useReopenTaskMutation,
    useUpdateTaskMutation,
    useDeleteTaskMutation,
    useMoveTaskMutation,
    useRescheduleTaskMutation
} = api
