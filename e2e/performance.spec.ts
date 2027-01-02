import { APIRequestContext, expect, Page, test } from '@playwright/test'
import { logInAsGuest, logOutGuests } from './devices'

/*
 * The app must feel instant with a long history too. The budgets are several times the times measured on a laptop, so
 * a slow runner passes and only a clear regression fails, e.g. rendering all the tasks of a list at once. The best of a
 * few tries is taken, as the noise only slows down.
 */

const INBOX = 1_000
// More than 50 parts of the long list, as many as React updates in a row before it fails
const CLOSED = 3_000

test.skip(!!process.env.E2E_BASE_URL, 'It makes thousands of tasks')
test.describe.configure({ mode: 'serial' })

let page: Page

const seed = async (request: APIRequestContext, list: string, count: number) => {
    for (let start = 0; start < count; start += 500) {
        const commands = Array.from({ length: Math.min(500, count - start) }, (_, i) => ({
            commandId: crypto.randomUUID(),
            taskId: crypto.randomUUID(),
            baseSeq: 0,
            changedAt: new Date().toISOString(),
            changes: { name: `${list === 'INBOX' ? 'Open' : 'Closed'} task ${start + i}`, description: '', list }
        }))
        const response = await request.post('/api/sync', { data: { commands } })
        expect(response.ok()).toBe(true)
    }
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

const best = async (tries: number, measure: () => Promise<number>) => {
    const times: number[] = []
    for (let i = 0; i < tries; i++) times.push(await measure())
    return Math.min(...times)
}

test.beforeAll(async ({ browser }) => {
    test.setTimeout(300_000)
    const guest = await logInAsGuest(browser)
    page = guest.page
    await seed(guest.context.request, 'INBOX', INBOX)
    await seed(guest.context.request, 'CLOSED', CLOSED)
    await page.reload()
    await expect(page.getByText(`Open task ${INBOX - 1}`, { exact: true })).toBeVisible()
})

test.afterAll(logOutGuests)

test('the app starts with many tasks on the device at once', async () => {
    const time = await best(3, async () => {
        await page.reload()
        await expect(page.getByText(`Open task ${INBOX - 1}`, { exact: true })).toBeVisible()
        return page.evaluate(() => performance.now())
    })

    expect(time).toBeLessThan(1_000)
})

test('a closed task leaves a long list at once', async () => {
    const time = await best(3, () => page.evaluate(async () => {
        const first = document.querySelector('.task')!
        const start = performance.now()
        first.querySelector<HTMLElement>('.incomplete-circle')!.click()
        await new Promise<void>(resolve => {
            const check = () => document.querySelector('.task') !== first ? resolve() : requestAnimationFrame(check)
            check()
        })
        return performance.now() - start
    }))

    expect(time).toBeLessThan(200)
})

test('the long list of closed tasks scrolls to its very end', async () => {
    test.setTimeout(120_000)
    await page.goto('/closed')
    await expect(page.getByText(`Closed task ${CLOSED - 1}`, { exact: true })).toBeVisible()

    const parts: number[] = []
    while (await page.getByRole('button', { name: 'Show more' }).count() > 0) {
        parts.push(await page.evaluate(async () => {
            const shown = document.querySelectorAll('.task').length
            const start = performance.now()
            window.scrollTo(0, document.documentElement.scrollHeight)
            await new Promise<void>(resolve => {
                // Also when the app has failed and shows no tasks at all
                const check = () => document.querySelectorAll('.task').length === shown ? requestAnimationFrame(check) : resolve()
                check()
            })
            return performance.now() - start
        }))
    }

    expect(await page.locator('.task').count()).toBeGreaterThanOrEqual(CLOSED)
    // A part costs the same at the end, when thousands of tasks are shown, as at the start
    expect(median(parts.slice(-10))).toBeLessThan(3 * median(parts.slice(0, 10)) + 10)
    expect(Math.max(...parts)).toBeLessThan(500)
})

test('search through many tasks shows the results at once', async () => {
    const time = await best(3, async () => {
        await page.goto(`/search?q=${encodeURIComponent(`Closed task ${CLOSED - 1}`)}`)
        await expect(page.getByText(`Closed task ${CLOSED - 1}`, { exact: true })).toBeVisible()
        return page.evaluate(() => performance.now())
    })

    expect(time).toBeLessThan(1_000)
})
