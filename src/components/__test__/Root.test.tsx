import 'fake-indexeddb/auto'
import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider } from 'react-router'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (str: string) => str, i18n: { resolvedLanguage: 'en' } })
}))

const renderApp = async (answer: () => Promise<Response>) => {
    localStorage.setItem('milestone.cache.v3', JSON.stringify({
        user: { id: 1, accountId: 'account', name: 'User', temporary: false }
    }))
    vi.stubGlobal('fetch', vi.fn(answer))
    // Root reads the cached user when it is imported
    vi.resetModules()
    const { default: Root } = await import('../Root')
    const { createStore } = await import('../../redux/store')
    const { LocalTasks } = await import('../../sync/localTasks')
    const { Tasks } = await import('../../sync/tasks')
    const { TasksProvider } = await import('../../sync/TasksContext')
    const router = createMemoryRouter([
        { path: '/', element: <Root/>, children: [{ path: '/', element: <p>The tasks</p> }] },
        { path: '/login', element: <p>The login page</p> }
    ])
    render(
        <Provider store={createStore()}>
            <TasksProvider tasks={new Tasks(await LocalTasks.open(`test-${crypto.randomUUID()}`))}>
                <RouterProvider router={router}/>
            </TasksProvider>
        </Provider>
    )
    return router
}

afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
})

test('offline the user from the last visit stays logged in', async () => {
    const router = await renderApp(() => Promise.reject(new TypeError('Failed to fetch')))
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(router.state.location.pathname).toBe('/')
    expect(screen.getByText('The tasks')).toBeInTheDocument()
})

test('a user whose session is over goes to the login page', async () => {
    await renderApp(async () => new Response(null, { status: 401 }))
    expect(await screen.findByText('The login page')).toBeInTheDocument()
})
