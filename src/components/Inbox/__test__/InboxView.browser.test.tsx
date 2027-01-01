import '../../../base.css'
import '../../../index.css'
import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { createStore } from '../../../redux/store'
import InboxView from '../InboxView'
import { LocalTasks } from '../../../sync/localTasks'
import { Tasks } from '../../../sync/tasks'
import { TasksProvider } from '../../../sync/TasksContext'
import { generateNKeysBetween } from 'fractional-indexing'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (str: string) => str, i18n: { resolvedLanguage: 'en' } })
}))

const TOTAL = 100

test('a long list shows the next tasks as the user scrolls to its end', async () => {
    const local = await LocalTasks.open(`test-${crypto.randomUUID()}`)
    const keys = generateNKeysBetween(null, null, TOTAL)
    await local.apply({
        seq: 1,
        full: true,
        lists: [{ id: 1, type: 'INBOX' }],
        tasks: keys.map((orderKey, i) => ({
            id: i + 1, uuid: `task-${i + 1}`, name: `Task ${i + 1}`, description: '', dueDate: null, closed: false,
            closingDate: null, listId: 1, orderKey, scheduleOrderKey: null, deleted: false
        }))
    })

    render(
        <Provider store={createStore()}>
            <TasksProvider tasks={new Tasks(local)}>
                <MemoryRouter>
                    <InboxView/>
                </MemoryRouter>
            </TasksProvider>
        </Provider>
    )
    await screen.findByText('Task 1')
    expect(screen.queryByText(`Task ${TOTAL}`)).toBeNull()
    const scrollToEnd = setInterval(() => window.scrollTo(0, document.body.scrollHeight), 50)
    await screen.findByText(`Task ${TOTAL}`, undefined, { timeout: 5000 })
    clearInterval(scrollToEnd)
    local.close()
})
