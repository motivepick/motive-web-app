import { ITask, TASK_LIST_ID } from '../../models/appModel'
import { api } from '../api'
import { showCachedTasks } from '../cache'
import { createStore } from '../store'

const task = (id: number): ITask => ({ id, name: `Task ${id}`, description: null, dueDate: null, closed: false })

afterEach(() => vi.unstubAllGlobals())

test('the cached tasks show at once and can be refreshed right after', async () => {
    const fetch = vi.fn(async () => Response.json({ content: [task(1), task(2)], page: { totalElements: 2 } }))
    vi.stubGlobal('fetch', fetch)
    const store = createStore()

    showCachedTasks(store, { user: { id: 1, accountId: '1', name: 'User', temporary: true }, inbox: { tasks: [task(1)], totalElements: 1 } })
    expect(api.endpoints.fetchTaskList.select(TASK_LIST_ID.INBOX)(store.getState()).data?.tasks).toEqual([task(1)])

    await store.dispatch(api.endpoints.fetchTaskList.initiate(TASK_LIST_ID.INBOX, { forceRefetch: true }))
    expect(fetch).toHaveBeenCalledOnce()
    expect(api.endpoints.fetchTaskList.select(TASK_LIST_ID.INBOX)(store.getState()).data?.tasks).toEqual([task(1), task(2)])
})
