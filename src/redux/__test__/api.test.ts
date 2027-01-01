import { configureStore, Middleware } from '@reduxjs/toolkit'
import { DateTime } from 'luxon'
import { ITask, TASK_LIST_ID } from '../../models/appModel'
import { api, onSaveFailed, refreshTasksOnChange, refreshTasksOnReturn } from '../api'
import { DEFAULT_LIMIT } from '../../config'
import { createStore } from '../store'

const task = (id: number, dueDate: string | null = null, closed = false): ITask => ({ id, name: `Task ${id}`, description: null, dueDate, closed })

const page = (...tasks: ITask[]) => ({ content: tasks, page: { totalElements: tasks.length } })

type Handler = (request: Request) => unknown | Promise<unknown>

// Answers the requests by "METHOD /path", a handler that throws answers with a server error
const serve = (handlers: Record<string, Handler>) => {
    const fetch = vi.fn(async (request: Request) => {
        const { pathname } = new URL(request.url)
        const handler = handlers[`${request.method} ${pathname}`]
        if (!handler) throw new Error(`Unexpected ${request.method} ${pathname}`)
        try {
            return Response.json(await handler(request))
        } catch {
            return new Response(null, { status: 500 })
        }
    })
    vi.stubGlobal('fetch', fetch)
    return fetch
}

const deferred = <T>() => {
    let resolve: (value: T) => void = () => null
    const promise = new Promise<T>(it => resolve = it)
    return { promise, resolve }
}

const load = async (store: ReturnType<typeof createStore>) => {
    await store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.INBOX))
    await store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.CLOSED))
    await store.dispatch(api.endpoints.fetchSchedule.initiate(undefined))
}

const lists = (store: { getState: ReturnType<typeof createStore>['getState'] }) => {
    const state = store.getState()
    const ids = (tasks?: ITask[]) => tasks?.map(it => it.id)
    const inbox = api.endpoints.fetchTaskList.select(TASK_LIST_ID.INBOX)(state).data
    const closed = api.endpoints.fetchTaskList.select(TASK_LIST_ID.CLOSED)(state).data
    return {
        inbox: ids(inbox?.tasks),
        inboxTotal: inbox?.totalElements,
        closed: ids(closed?.tasks),
        closedTotal: closed?.totalElements,
        schedule: ids(api.endpoints.fetchSchedule.select(undefined)(state).data)
    }
}

const TODAY = DateTime.fromISO('2027-01-01').toUTC().toISO()!

afterEach(() => vi.unstubAllGlobals())

test('a closed task leaves the inbox and the schedule at once, and comes back if the back end fails', async () => {
    const response = deferred<void>()
    serve({
        'GET /task-lists/INBOX': () => page(task(1, TODAY), task(2)),
        'GET /task-lists/CLOSED': () => page(),
        'GET /schedule': () => [task(1, TODAY)],
        'PUT /tasks/1/closing': async () => {
            await response.promise
            throw new Error('Failed')
        }
    })
    const store = createStore()
    await load(store)
    const saveFailed = vi.fn()
    const stopListening = onSaveFailed(saveFailed)

    const closing = store.dispatch(api.endpoints.closeTask.initiate(1))
    expect(lists(store)).toEqual({ inbox: [2], inboxTotal: 1, closed: [1], closedTotal: 1, schedule: [] })

    response.resolve()
    await closing
    expect(lists(store)).toEqual({ inbox: [1, 2], inboxTotal: 2, closed: [], closedTotal: 0, schedule: [1] })
    expect(saveFailed).toHaveBeenCalledOnce()
    stopListening()
})

const laterIds = (store: ReturnType<typeof createStore>) => {
    const later = api.endpoints.fetchTaskList.select(TASK_LIST_ID.LATER)(store.getState()).data
    return { later: later?.tasks.map(it => it.id), laterTotal: later?.totalElements }
}

test('a task moved to later leaves the inbox and the schedule at once, and comes back if the back end fails', async () => {
    const response = deferred<void>()
    serve({
        'GET /task-lists/INBOX': () => page(task(1, TODAY), task(2)),
        'GET /task-lists/LATER': () => page(task(3)),
        'GET /task-lists/CLOSED': () => page(),
        'GET /schedule': () => [task(1, TODAY)],
        'POST /orders': async () => {
            await response.promise
            throw new Error('Failed')
        }
    })
    const store = createStore()
    await load(store)
    await store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.LATER))

    const moving = store.dispatch(api.endpoints.moveTask.initiate({ sourceListId: TASK_LIST_ID.INBOX, taskId: 1, destinationListId: TASK_LIST_ID.LATER, destinationIndex: 0 }))
    expect(lists(store)).toMatchObject({ inbox: [2], inboxTotal: 1, schedule: [] })
    expect(laterIds(store)).toEqual({ later: [1, 3], laterTotal: 2 })

    response.resolve()
    await moving
    expect(lists(store)).toMatchObject({ inbox: [1, 2], inboxTotal: 2, schedule: [1] })
    expect(laterIds(store)).toEqual({ later: [3], laterTotal: 1 })
})

test('a task closed from later leaves later, not the inbox', async () => {
    serve({
        'GET /task-lists/INBOX': () => page(task(1)),
        'GET /task-lists/LATER': () => page(task(3)),
        'GET /task-lists/CLOSED': () => page(),
        'GET /schedule': () => [],
        'PUT /tasks/3/closing': () => task(3, null, true)
    })
    const store = createStore()
    await load(store)
    await store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.LATER))

    await store.dispatch(api.endpoints.closeTask.initiate(3))
    expect(lists(store)).toMatchObject({ inbox: [1], inboxTotal: 1, closed: [3], closedTotal: 1 })
    expect(laterIds(store)).toEqual({ later: [], laterTotal: 0 })
})

test('a task reopened right after it was closed comes back to the inbox and the schedule', async () => {
    serve({
        'GET /task-lists/INBOX': () => page(task(1, TODAY), task(2)),
        'GET /task-lists/CLOSED': () => page(),
        'GET /schedule': () => [task(1, TODAY)],
        'PUT /tasks/1/closing': () => task(1, TODAY, true),
        'PUT /tasks/1/reopen': () => task(1, TODAY)
    })
    const store = createStore()
    await load(store)

    await store.dispatch(api.endpoints.closeTask.initiate(1))
    await store.dispatch(api.endpoints.reopenTask.initiate(1))

    expect(lists(store)).toEqual({ inbox: [1, 2], inboxTotal: 2, closed: [], closedTotal: 0, schedule: [1] })
})

test('a task joins the schedule when it gets a due date and leaves it when the due date is removed', async () => {
    serve({
        'GET /task-lists/INBOX': () => page(task(1, TODAY), task(2)),
        'GET /task-lists/CLOSED': () => page(),
        'GET /schedule': () => [task(1, TODAY)],
        'PUT /tasks/2': async request => ({ ...task(2), ...await request.json() })
    })
    const store = createStore()
    await load(store)

    const updating = store.dispatch(api.endpoints.updateTask.initiate({ id: 2, request: { dueDate: TODAY } }))
    expect(lists(store).schedule).toEqual([2, 1])
    await updating

    await store.dispatch(api.endpoints.updateTask.initiate({ id: 2, request: { deleteDueDate: true } }))
    expect(lists(store).schedule).toEqual([1])
})

test('a rescheduled task moves at once and gets the due date of its new day', async () => {
    const tomorrow = DateTime.fromISO('2027-01-02').toUTC().toISO()!
    serve({
        'GET /task-lists/INBOX': () => page(task(1, TODAY), task(2, TODAY)),
        'GET /task-lists/CLOSED': () => page(),
        'GET /schedule': () => [task(1, TODAY), task(2, TODAY)],
        'POST /tasks/1/reschedule': () => task(1, tomorrow)
    })
    const store = createStore()
    await load(store)

    const rescheduling = store.dispatch(api.endpoints.rescheduleTask.initiate({ id: 1, taskIds: [2, 1], dueDate: tomorrow }))
    const state = store.getState()
    expect(api.endpoints.fetchSchedule.select(undefined)(state).data).toEqual([task(2, TODAY), task(1, tomorrow)])
    expect(api.endpoints.fetchTaskList.select(TASK_LIST_ID.INBOX)(state).data?.tasks[0].dueDate).toEqual(tomorrow)
    await rescheduling
})

test('the list is loaded again if a task changes while it loads, so the change does not disappear', async () => {
    const firstResponse = deferred<void>()
    let requests = 0
    serve({
        'GET /task-lists/INBOX': async () => {
            requests++
            if (requests === 1) {
                await firstResponse.promise
                return page(task(1), task(2))
            }
            return page(task(2))
        },
        'DELETE /tasks/1': () => task(1)
    })
    const store = createStore()

    const loading = store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.INBOX))
    await store.dispatch(api.endpoints.deleteTask.initiate(1))
    firstResponse.resolve()
    await loading

    expect(requests).toBe(2)
    expect(lists(store).inbox).toEqual([2])
})

test('the next page is added to the list without the tasks the list already has', async () => {
    serve({
        'GET /task-lists/INBOX': request => new URL(request.url).searchParams.get('offset') === '0'
            ? { content: [task(1), task(2)], page: { totalElements: 4 } }
            : { content: [task(2), task(3)], page: { totalElements: 5 } }
    })
    const store = createStore()
    await store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.INBOX))

    await store.dispatch(api.endpoints.loadMoreTasks.initiate({ type: TASK_LIST_ID.INBOX, offset: 2 }))

    expect(lists(store)).toMatchObject({ inbox: [1, 2, 3], inboxTotal: 5 })
})

test('the next page is in the list by the time the loading ends, so the same page is not loaded again', async () => {
    serve({
        'GET /task-lists/INBOX': request => new URL(request.url).searchParams.get('offset') === '0'
            ? { content: [task(1)], page: { totalElements: 2 } }
            : { content: [task(2)], page: { totalElements: 2 } }
    })
    const inboxWhenLoaded: (number[] | undefined)[] = []
    const recordInbox: Middleware = middleware => next => action => {
        if (api.endpoints.loadMoreTasks.matchFulfilled(action)) inboxWhenLoaded.push(lists(middleware).inbox)
        return next(action)
    }
    const store = configureStore({
        reducer: { [api.reducerPath]: api.reducer },
        middleware: getDefaultMiddleware => getDefaultMiddleware().concat(api.middleware, recordInbox)
    })
    await store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.INBOX))

    await store.dispatch(api.endpoints.loadMoreTasks.initiate({ type: TASK_LIST_ID.INBOX, offset: 1 }))

    expect(inboxWhenLoaded).toEqual([[1, 2]])
})

test('the tasks changed elsewhere show up when the user comes back to the app', async () => {
    let inbox = [task(1)]
    serve({
        'GET /task-lists/INBOX': () => page(...inbox),
        'GET /task-lists/CLOSED': () => page(),
        'GET /schedule': () => [task(2, TODAY)]
    })
    const store = createStore()
    await load(store)
    const stopRefreshing = refreshTasksOnReturn(store.dispatch, store.getState)

    inbox = [task(3), task(1)]
    window.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(lists(store).inbox).toEqual([3, 1]))

    stopRefreshing()
})

// Stands for the connections to /sync/events the code under test opens
class FakeEventSource {
    static readonly CLOSED = 2
    static opened: FakeEventSource[] = []
    readyState = 0
    onopen: (() => void) | null = null
    onmessage: ((event: { data: string }) => void) | null = null
    onerror: (() => void) | null = null

    constructor(readonly url: string) {
        FakeEventSource.opened.push(this)
    }

    send(seq: number) {
        this.onmessage?.({ data: JSON.stringify({ seq }) })
    }

    close() {
        this.readyState = FakeEventSource.CLOSED
    }
}

const connect = (store: ReturnType<typeof createStore>) => {
    FakeEventSource.opened = []
    vi.stubGlobal('EventSource', FakeEventSource)
    return refreshTasksOnChange(store.dispatch, store.getState)
}

test('the tasks changed elsewhere show up at once when the back end says they changed', async () => {
    let inbox = [task(1)]
    const fetch = serve({
        'GET /task-lists/INBOX': () => page(...inbox),
        'GET /task-lists/CLOSED': () => page(),
        'GET /schedule': () => []
    })
    const store = createStore()
    await load(store)
    const stopRefreshing = connect(store)
    const events = FakeEventSource.opened[0]
    expect(events.url).toBe('http://api.test/sync/events')

    events.send(5)
    inbox = [task(3), task(1)]
    events.send(5)
    expect(fetch).toHaveBeenCalledTimes(3)

    events.send(6)
    await vi.waitFor(() => expect(lists(store).inbox).toEqual([3, 1]))

    stopRefreshing()
})

test('the tab connects again when the back end answers with an error, e.g. while it is deployed', () => {
    vi.useFakeTimers()
    try {
        const stopRefreshing = connect(createStore())
        const failed = FakeEventSource.opened[0]

        failed.close()
        failed.onerror?.()
        vi.advanceTimersByTime(5_000)
        expect(FakeEventSource.opened).toHaveLength(2)

        stopRefreshing()
        expect(FakeEventSource.opened[1].readyState).toBe(FakeEventSource.CLOSED)
    } finally {
        vi.useRealTimers()
    }
})

test('a refreshed list keeps all its loaded pages, so it does not shrink under the user', async () => {
    const all = Array.from({ length: DEFAULT_LIMIT + 5 }, (_, i) => task(i + 1))
    serve({
        'GET /task-lists/INBOX': request => {
            const params = new URL(request.url).searchParams
            const offset = Number(params.get('offset'))
            return { content: all.slice(offset, offset + Number(params.get('limit'))), page: { totalElements: all.length } }
        }
    })
    const store = createStore()
    await store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.INBOX))
    await store.dispatch(api.endpoints.loadMoreTasks.initiate({ type: TASK_LIST_ID.INBOX, offset: DEFAULT_LIMIT }))

    await store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.INBOX, { forceRefetch: true }))

    expect(lists(store).inbox).toHaveLength(all.length)
})
