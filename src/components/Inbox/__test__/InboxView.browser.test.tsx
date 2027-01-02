import '../../../base.css'
import '../../../index.css'
import * as React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { createStore } from '../../../redux/store'
import InboxView from '../InboxView'
import { LocalTasks } from '../../../sync/localTasks'
import { Tasks } from '../../../sync/tasks'
import { TasksProvider } from '../../../sync/TasksContext'
import { generateNKeysBetween } from 'fractional-indexing'
import { SCROLL_DOWN_DELAY_MS } from '../DayStrip'

vi.mock('../../../i18n', async importOriginal => ({ ...await importOriginal<object>(), t: (key: string) => key }))

const TOTAL = 100

const renderInbox = async (total: number) => {
    const local = await LocalTasks.open(`test-${crypto.randomUUID()}`)
    const keys = generateNKeysBetween(null, null, total)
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
                <Router hook={memoryLocation().hook}>
                    <InboxView/>
                </Router>
            </TasksProvider>
        </Provider>
    )
    await screen.findByText('Task 1')
    return local
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

test('a long list shows the next tasks as the user scrolls to its end', async () => {
    const local = await renderInbox(TOTAL)
    expect(screen.queryByText(`Task ${TOTAL}`)).toBeNull()
    const scrollToEnd = setInterval(() => window.scrollTo(0, document.body.scrollHeight), 50)
    try {
        await screen.findByText(`Task ${TOTAL}`, undefined, { timeout: 5000 })
    } finally {
        // Also on a failure, otherwise the next test scrolls
        clearInterval(scrollToEnd)
        local.close()
    }
})

test('the page stays still while a task is dragged to a day, and scrolls down when the task is held above the days', async () => {
    const local = await renderInbox(40)
    window.scrollTo(0, 0)
    const handle = screen.getByText('Task 1').closest<HTMLElement>('[data-rfd-drag-handle-draggable-id]')!
    const box = handle.getBoundingClientRect()
    let x = box.left + box.width / 2
    let y = box.top + box.height / 2
    const moveTo = async (toX: number, toY: number, steps: number) => {
        const [fromX, fromY] = [x, y]
        for (let i = 1; i <= steps; i++) {
            x = fromX + (toX - fromX) * i / steps
            y = fromY + (toY - fromY) * i / steps
            fireEvent.mouseMove(window, { clientX: x, clientY: y })
            await sleep(16)
        }
    }
    fireEvent.mouseDown(handle, { button: 0, clientX: x, clientY: y })
    await moveTo(x, y + 20, 3)
    await expect.poll(() => document.querySelector('.day-strip-container.visible')).not.toBeNull()
    await sleep(300)

    const tomorrow = document.querySelectorAll('.day-strip-day')[1].getBoundingClientRect()
    await moveTo(tomorrow.left + tomorrow.width / 2, tomorrow.top + tomorrow.height / 2, 20)
    await sleep(SCROLL_DOWN_DELAY_MS * 2)
    expect(window.scrollY).toBe(0)
    expect(screen.queryByTestId('day-strip-scroll')).toBeNull()

    const strip = document.querySelector('.day-strip')!.getBoundingClientRect()
    await moveTo(x, strip.top - 40, 5)
    // The strip tells to hold the task, the dragged one covers the space above the strip
    expect(screen.getByTestId('day-strip-scroll')).toHaveClass('waiting')
    expect(window.scrollY).toBe(0)
    await expect.poll(() => window.scrollY, { timeout: SCROLL_DOWN_DELAY_MS * 4 }).toBeGreaterThan(0)
    expect(screen.getByTestId('day-strip-scroll')).toHaveClass('scrolling')

    fireEvent.mouseUp(window, { clientX: x, clientY: y })
    local.close()
})
