import { ITask, IUser, TASK_LIST_ID } from '../../models/appModel'
import { api } from '../api'
import { persistCache, readCache, showCachedTasks, TASK_LISTS } from '../cache'
import { createStore } from '../store'

const task = (id: number): ITask => ({ id, name: `Task ${id}`, description: null, dueDate: null, closed: false })
const user: IUser = { id: 1, accountId: '1', name: 'User', temporary: true }

afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
    localStorage.clear()
})

test('the cached tasks show at once and can be refreshed right after', async () => {
    const fetch = vi.fn(async () => Response.json({ content: [task(1), task(2)], page: { totalElements: 2 } }))
    vi.stubGlobal('fetch', fetch)
    const store = createStore()

    showCachedTasks(store, { user, lists: { [TASK_LIST_ID.INBOX]: { tasks: [task(1)], totalElements: 1 } } })
    expect(api.endpoints.fetchTaskList.select(TASK_LIST_ID.INBOX)(store.getState()).data?.tasks).toEqual([task(1)])

    await store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.INBOX, { forceRefetch: true }))
    expect(fetch).toHaveBeenCalledOnce()
    expect(api.endpoints.fetchTaskList.select(TASK_LIST_ID.INBOX)(store.getState()).data?.tasks).toEqual([task(1), task(2)])
})

// Goes through every list, so a new one fails here until it is cached too
test.each(TASK_LISTS)('the %s list shows at once after a reload', (type) => {
    vi.useFakeTimers()
    const before = createStore()
    persistCache(before)
    before.dispatch(api.util.upsertQueryEntries([
        { endpointName: 'fetchUser', arg: undefined, value: user },
        { endpointName: 'fetchTaskList', arg: type, value: { tasks: [task(1)], totalElements: 1 } }
    ]))
    vi.runAllTimers()

    const after = createStore()
    showCachedTasks(after, readCache())

    expect(api.endpoints.fetchTaskList.select(type)(after.getState()).data?.tasks).toEqual([task(1)])
})
