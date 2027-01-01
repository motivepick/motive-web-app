import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { addTask, anotherDevice, logInAsGuest, logOutGuests, pending, saved, sent, storedTasks, task } from './devices'

test.afterEach(logOutGuests)

const BUILD = 'build'

test('the app opens and works with no network at all and sends the changes when it is back', async ({ browser }) => {
    const laptop = await logInAsGuest(browser)
    const { context, page } = laptop
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
    await context.setOffline(true)

    await page.reload()
    await addTask(page, 'Added with no network')
    await saved(page)
    await page.goto('/schedule')
    await expect(page.getByText('Schedule').first()).toBeVisible()
    await page.goto('/')
    await expect(task(page, 'Added with no network')).toBeVisible()
    await context.setOffline(false)
    await sent(page)

    const phone = await anotherDevice(browser, laptop)
    await expect(task(phone.page, 'Added with no network')).toBeVisible()
    const cached = await page.evaluate(async () => {
        const requests = await Promise.all((await caches.keys()).map(async name => (await caches.open(name)).keys()))
        return requests.flat().map(it => new URL(it.url).pathname)
    })
    expect(cached).toContain('/index.html')
    expect(cached.filter(it => it.startsWith('/api'))).toEqual([])
})

test('a new version is offered once it is deployed', async ({ browser }) => {
    test.skip(!!process.env.E2E_BASE_URL, 'It changes the local build')
    const { page } = await logInAsGuest(browser)
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
    const sw = `${BUILD}/sw.js`, index = `${BUILD}/index.html`
    const [swSource, indexSource] = [readFileSync(sw, 'utf8'), readFileSync(index, 'utf8')]
    try {
        writeFileSync(index, indexSource.replace('<title>', '<!-- the next version --><title>'))
        writeFileSync(sw, swSource.replace(/(\\?"version\\?":\s*\\?")[^"\\]+/, '$1next'))

        await page.reload()
        await page.getByRole('button', { name: 'Reload' }).click()

        await expect(page.locator('.task').first()).toBeVisible()
        expect(await page.content()).toContain('<!-- the next version -->')
    } finally {
        writeFileSync(sw, swSource)
        writeFileSync(index, indexSource)
    }
})

test('a guest who logs out leaves no tasks on the device', async ({ browser }) => {
    const { page } = await logInAsGuest(browser)
    await addTask(page, 'Buy milk')
    await sent(page)
    expect(await storedTasks(page)).toBeGreaterThan(0)

    await page.getByRole('button', { name: 'Menu' }).click()
    await page.getByText('Delete tasks and log out').click()

    await page.waitForURL('/login')
    expect(await storedTasks(page)).toBe(0)
    expect(await pending(page)).toBe(0)
})
