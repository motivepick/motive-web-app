import { Browser, BrowserContext, expect, Page } from '@playwright/test'

/** A device of the user: a browser of its own with the same session */
export type Device = { context: BrowserContext, page: Page }

const guests: BrowserContext[] = []

/** Logging out deletes a guest with the tasks, so the tests leave nothing, e.g. in production */
export const logOutGuests = async () => {
    for (const context of guests.splice(0)) await context.request.get('/api/logout', { maxRedirects: 0 })
}

export const logInAsGuest = async (browser: Browser): Promise<Device> => {
    const context = await browser.newContext()
    guests.push(context)
    const page = await context.newPage()
    await page.goto('/login')
    await page.getByText('Try without logging in').click()
    await page.waitForURL('/')
    await expect(page.locator('.task').first()).toBeVisible()
    await expect.poll(() => pending(page)).toBe(0)
    return { context, page }
}

export const anotherDevice = async (browser: Browser, device: Device): Promise<Device> => {
    const context = await browser.newContext()
    await context.addCookies(await device.context.cookies())
    const page = await context.newPage()
    await page.goto('/')
    await expect(page.locator('.task').first()).toBeVisible()
    return { context, page }
}

const countIn = (page: Page, store: 'tasks' | 'outbox') => page.evaluate(store => new Promise<number>((resolve, reject) => {
    const opening = indexedDB.open('milestone')
    opening.onerror = () => reject(opening.error)
    opening.onsuccess = () => {
        const count = opening.result.transaction(store).objectStore(store).count()
        count.onsuccess = () => {
            resolve(count.result)
            opening.result.close()
        }
    }
}), store)

/** The changes not sent yet */
export const pending = (page: Page) => countIn(page, 'outbox')

export const storedTasks = (page: Page) => countIn(page, 'tasks')

/** Leaving the page at once may abort the saving of a change, so it waits for the change to be saved */
export const saved = async (page: Page) => expect.poll(() => pending(page)).toBeGreaterThan(0)

export const sent = async (page: Page) => expect.poll(() => pending(page)).toBe(0)

/** The service worker controls the page. A failed install is tried again on a reload, as it is for a user */
export const controlledByServiceWorker = async (page: Page) => expect(async () => {
    const state = await page.evaluate(async () => {
        const { serviceWorker } = navigator
        await Promise.race([serviceWorker.ready, new Promise(resolve => setTimeout(resolve, 5_000))])
        if (serviceWorker.controller) return null
        const registration = await serviceWorker.getRegistration()
        return JSON.stringify({
            installing: registration?.installing?.state,
            waiting: registration?.waiting?.state,
            active: registration?.active?.state
        })
    })
    if (state === null) return
    await page.reload()
    throw new Error(`The page is not controlled by the service worker, the registration: ${state}`)
}).toPass({ timeout: 60_000 })

export const task = (page: Page, name: string) => page.locator('.task', { hasText: name })

export const addTask = async (page: Page, name: string) => {
    const input = page.getByPlaceholder('What should I not forget?')
    await input.fill(name)
    await input.press('Enter')
    await expect(task(page, name)).toBeVisible()
}

export const rename = async (page: Page, from: string, to: string) => {
    await task(page, from).getByText(from).click()
    const name = page.locator('.task-expanded .task-body textarea')
    await name.fill(to)
    await name.press('Enter')
    await page.keyboard.press('Escape')
    await expect(task(page, to)).toBeVisible()
}

export const close = async (page: Page, name: string) => {
    await task(page, name).locator('.incomplete-circle').click()
    await expect(task(page, name)).toHaveCount(0)
}

export const remove = async (page: Page, name: string) => {
    await task(page, name).getByText(name).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await page.getByRole('button', { name: 'Click again to delete', exact: true }).click()
    await expect(task(page, name)).toHaveCount(0)
}
