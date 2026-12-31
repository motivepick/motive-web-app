import { configureStore } from '@reduxjs/toolkit'
import { api } from '../api'
import tasksReducer, { fetchTaskLists, showCachedInbox } from './tasksSlice'
import fetchClient from '../../fetchClient'
import { ITask, TASK_LIST_ID } from '../../models/appModel'

jest.mock('../../fetchClient', () => ({ __esModule: true, default: { get: jest.fn() } }))

const get = fetchClient.get as jest.Mock

const task = (id: number, name: string) => ({ id, name, description: '', closed: false, created: '2024-01-01T00:00:00Z' }) as unknown as ITask

const page = (...tasks: ITask[]) => ({ data: { content: tasks, page: { totalElements: tasks.length } } })

const newStore = () => configureStore({
    reducer: { tasks: tasksReducer, [api.reducerPath]: api.reducer },
    middleware: getDefaultMiddleware => getDefaultMiddleware().concat(api.middleware)
})

const inbox = (store: ReturnType<typeof newStore>) => {
    const { tasks } = store.getState()
    const list = tasks.taskLists[TASK_LIST_ID.INBOX]
    return { status: list.status, names: list.allIds.map(id => tasks.byId[id].name) }
}

const load = { type: TASK_LIST_ID.INBOX, offset: 0, limit: 40 }

afterEach(() => get.mockReset())

test('fresh tasks replace the cached ones instead of being added to them', async () => {
    const store = newStore()
    store.dispatch(showCachedInbox({ totalElements: 2, tasks: [task(1, 'Old'), task(2, 'Done elsewhere')] }))
    expect(inbox(store)).toEqual({ status: 'STALE', names: ['Old', 'Done elsewhere'] })

    get.mockResolvedValueOnce(page(task(1, 'Old'), task(3, 'New')))
    await store.dispatch(fetchTaskLists(load))

    expect(inbox(store)).toEqual({ status: 'SUCCEEDED', names: ['Old', 'New'] })
})

test('the list is loaded again if a task changes while it loads', async () => {
    const store = newStore()
    get.mockImplementationOnce(async () => {
        // What the deletion of a task dispatches as soon as it starts, without sending a real request
        store.dispatch({
            type: 'api/executeMutation/pending',
            meta: { arg: { type: 'mutation', endpointName: 'deleteTask', originalArgs: 1 }, requestId: 'test', requestStatus: 'pending' }
        })
        return page(task(1, 'Deleted meanwhile'), task(2, 'Kept'))
    })
    get.mockResolvedValueOnce(page(task(2, 'Kept')))

    await store.dispatch(fetchTaskLists(load))

    expect(get).toHaveBeenCalledTimes(2)
    expect(inbox(store).names).toEqual(['Kept'])
})
