import 'fake-indexeddb/auto'
import * as React from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { createStore } from '../../../redux/store'
import { LocalTasks } from '../../../sync/localTasks'
import { Tasks } from '../../../sync/tasks'
import { TasksProvider } from '../../../sync/TasksContext'
import SearchView, { SEARCH_OPENED_IN_APP } from '../SearchView'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (str: string) => str, i18n: { resolvedLanguage: 'en' } })
}))

const TASKS = [
    { name: 'Renew the passport', description: '', listId: 1 },
    { name: 'Call the bank', description: 'About the passport fee', listId: 2 },
    { name: 'Passport photos', description: '', listId: 3 },
    { name: 'Buy milk', description: '', listId: 1 }
]

const renderSearch = async (query = '', state?: unknown) => {
    const local = await LocalTasks.open(`test-${crypto.randomUUID()}`)
    await local.apply({
        seq: 1,
        full: true,
        lists: [{ id: 1, type: 'INBOX' }, { id: 2, type: 'LATER' }, { id: 3, type: 'CLOSED' }],
        tasks: TASKS.map((task, i) => ({
            ...task, id: i + 1, uuid: `task-${i + 1}`, dueDate: null, closed: task.listId === 3, closingDate: null,
            orderKey: 'a0', scheduleOrderKey: null, deleted: false
        }))
    })
    const router = createMemoryRouter([
        { path: '/', element: <p>The tasks</p> },
        { path: '/search', element: <SearchView/> }
    ], { initialEntries: ['/', { pathname: '/search', search: query && `?q=${query}`, state }], initialIndex: 1 })
    render(
        <Provider store={createStore()}>
            <TasksProvider tasks={new Tasks(local)}>
                <RouterProvider router={router}/>
            </TasksProvider>
        </Provider>
    )
    return { router, local }
}

const group = (list: string) => screen.getByTestId(`search-group-${list}`)

test('finds the tasks of all the lists by the name and the note, highlighting the words', async () => {
    const { local } = await renderSearch()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'PASSPORT' } })

    await screen.findByText('Renew the')
    expect(within(group('INBOX')).getByText('passport', { selector: 'mark' })).toBeInTheDocument()
    expect(within(group('LATER')).getByText('Call the bank')).toBeInTheDocument()
    expect(within(group('LATER')).getByText('passport', { selector: 'mark' })).toBeInTheDocument()
    expect(within(group('CLOSED')).getByText('Passport', { selector: 'mark' })).toBeInTheDocument()
    expect(screen.queryByText('Buy milk')).toBeNull()
    local.close()
})

test('a task closed in the results goes to the closed ones', async () => {
    const { local } = await renderSearch('renew')
    await screen.findByText('Renew')
    fireEvent.click(within(group('INBOX')).getByTestId('check-mark-icon'))
    await vi.waitFor(() => expect(within(group('CLOSED')).getByText('Renew')).toBeInTheDocument())
    expect(screen.queryByTestId('search-group-INBOX')).toBeNull()
    local.close()
})

test('Escape clears the query first and closes the search then', async () => {
    const { router, local } = await renderSearch('milk', SEARCH_OPENED_IN_APP)
    const input = await screen.findByRole('searchbox')
    await screen.findByText('milk')

    act(() => void fireEvent.keyDown(input, { key: 'Escape' }))
    expect(input).toHaveValue('')
    expect(router.state.location.search).toBe('')
    expect(screen.getByText('search.hint')).toBeInTheDocument()

    act(() => void fireEvent.keyDown(input, { key: 'Escape' }))
    expect(await screen.findByText('The tasks')).toBeInTheDocument()
    local.close()
})

test('Escape works wherever the focus is, a cleared query gets the focus back', async () => {
    const { router, local } = await renderSearch('milk', SEARCH_OPENED_IN_APP)
    const input = await screen.findByRole('searchbox')
    await screen.findByText('milk')
    act(() => input.blur())

    act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }))
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()

    act(() => input.blur())
    act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }))
    expect(await screen.findByText('The tasks')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    local.close()
})

test('Escape that closes an open task keeps the search as it is', async () => {
    const { local } = await renderSearch('milk', SEARCH_OPENED_IN_APP)
    const input = await screen.findByRole('searchbox')
    fireEvent.click(await screen.findByText('milk'))
    expect(document.querySelector('.task-expanded')).toBeInTheDocument()

    act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }))
    expect(document.querySelector('.task-expanded')).not.toBeInTheDocument()
    expect(input).toHaveValue('milk')
    local.close()
})

test('says when nothing is found', async () => {
    const { local } = await renderSearch('nonexistent')
    expect(await screen.findByText('search.nothingFound')).toBeInTheDocument()
    local.close()
})
