import '../../../base.css'
import '../../../index.css'
import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { ITask } from '../../../models/appModel'
import { createStore } from '../../../redux/store'
import InboxView from '../InboxView'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (str: string) => str, i18n: { resolvedLanguage: 'en' } })
}))

const TOTAL = 100

const task = (id: number): ITask => ({ id, name: `Task ${id}`, description: null, dueDate: null, closed: false })

afterEach(() => vi.unstubAllGlobals())

test('scrolling to the end while a page loads loads every page once', async () => {
    const offsets: number[] = []
    vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
        const url = new URL(request.url)
        const offset = Number(url.searchParams.get('offset'))
        const limit = Number(url.searchParams.get('limit'))
        offsets.push(offset)
        // Slow, so the end of the list stays in view while a page loads
        if (offset > 0) await new Promise(resolve => setTimeout(resolve, 300))
        const tasks = Array.from({ length: Math.min(limit, TOTAL - offset) }, (_, i) => task(offset + i + 1))
        return Response.json({ content: tasks, page: { totalElements: TOTAL } })
    }))

    render(
        <Provider store={createStore()}>
            <MemoryRouter>
                <InboxView/>
            </MemoryRouter>
        </Provider>
    )
    await screen.findByText('Task 1')
    const scrollToEnd = setInterval(() => window.scrollTo(0, document.body.scrollHeight), 50)
    await screen.findByText(`Task ${TOTAL}`, undefined, { timeout: 5000 })
    clearInterval(scrollToEnd)

    expect(offsets).toEqual([0, 40, 80])
})
