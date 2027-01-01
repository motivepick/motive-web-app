import { expect, test } from '@playwright/test'
import { addTask, anotherDevice, close, logInAsGuest, logOutGuests, remove, rename, saved, sent, task } from './devices'

test.afterEach(logOutGuests)

test('a task added on one device shows on another one at once', async ({ browser }) => {
    const laptop = await logInAsGuest(browser)
    const phone = await anotherDevice(browser, laptop)

    await addTask(laptop.page, 'Buy milk')

    await expect(task(phone.page, 'Buy milk')).toBeVisible()
})

test('the changes of different fields made offline on two devices are both kept', async ({ browser }) => {
    const laptop = await logInAsGuest(browser)
    await addTask(laptop.page, 'Buy milk')
    const phone = await anotherDevice(browser, laptop)
    await expect(task(phone.page, 'Buy milk')).toBeVisible()
    await laptop.context.setOffline(true)
    await phone.context.setOffline(true)

    await rename(laptop.page, 'Buy milk', 'Buy oat milk')
    await saved(laptop.page)
    await close(phone.page, 'Buy milk')
    await saved(phone.page)
    await laptop.context.setOffline(false)
    await sent(laptop.page)
    await phone.context.setOffline(false)
    await sent(phone.page)

    for (const { page } of [laptop, phone]) {
        await expect(task(page, 'milk')).toHaveCount(0)
        await page.goto('/closed')
        await expect(task(page, 'Buy oat milk')).toBeVisible()
    }
})

for (const order of ['in the order they were made', 'in the other order']) {
    test(`the later change of a name made offline wins when the devices come back ${order}`, async ({ browser }) => {
        const laptop = await logInAsGuest(browser)
        await addTask(laptop.page, 'Buy milk')
        const phone = await anotherDevice(browser, laptop)
        await expect(task(phone.page, 'Buy milk')).toBeVisible()
        await laptop.context.setOffline(true)
        await phone.context.setOffline(true)

        await rename(laptop.page, 'Buy milk', 'Made first')
        await saved(laptop.page)
        await rename(phone.page, 'Buy milk', 'Made later')
        await saved(phone.page)
        const comingBack = order === 'in the order they were made' ? [laptop, phone] : [phone, laptop]
        for (const { context, page } of comingBack) {
            await context.setOffline(false)
            await sent(page)
        }

        for (const { page } of [laptop, phone]) {
            await expect(task(page, 'Made later')).toBeVisible()
            await expect(task(page, 'Made first')).toHaveCount(0)
        }
    })
}

test('a task deleted on one device stays deleted though another one renamed it later', async ({ browser }) => {
    const laptop = await logInAsGuest(browser)
    await addTask(laptop.page, 'Buy milk')
    const phone = await anotherDevice(browser, laptop)
    await expect(task(phone.page, 'Buy milk')).toBeVisible()
    await laptop.context.setOffline(true)
    await phone.context.setOffline(true)

    await remove(laptop.page, 'Buy milk')
    await saved(laptop.page)
    await rename(phone.page, 'Buy milk', 'Buy oat milk')
    await saved(phone.page)
    await laptop.context.setOffline(false)
    await sent(laptop.page)
    await phone.context.setOffline(false)
    await sent(phone.page)

    for (const { page } of [laptop, phone]) {
        await expect(task(page, 'milk')).toHaveCount(0)
    }
})
