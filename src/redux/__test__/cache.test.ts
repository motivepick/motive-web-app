import { IUser } from '../../models/appModel'
import { api } from '../api'
import { persistCache, readCache } from '../cache'
import { createStore } from '../store'

const user: IUser = { id: 1, accountId: '1', name: 'User', temporary: true }

afterEach(() => localStorage.clear())

test('the user shows at once after a reload, and the tasks cached by the old versions are dropped', async () => {
    localStorage.setItem('milestone.cache.v2', '{}')
    const before = createStore()
    persistCache(before)
    before.dispatch(api.util.upsertQueryEntries([{ endpointName: 'fetchUser', arg: undefined, value: user }]))

    // The store tells about a batch of changes a moment later
    await vi.waitFor(() => expect(readCache()).toEqual({ user }))
    expect(localStorage.getItem('milestone.cache.v2')).toBeNull()
})
