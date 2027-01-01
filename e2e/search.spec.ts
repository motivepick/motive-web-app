import { expect, test } from '@playwright/test'
import { addTask, close, logInAsGuest, logOutGuests } from './devices'

test.afterEach(logOutGuests)

test('Cmd+K opens the search, which finds a closed task offline and reopens it', async ({ browser }) => {
    const { context, page } = await logInAsGuest(browser)
    await addTask(page, 'Renew the passport')
    await close(page, 'Renew the passport')
    await context.setOffline(true)

    await page.keyboard.press('ControlOrMeta+K')
    await page.getByRole('searchbox').fill('PASSP')

    const closed = page.getByTestId('search-group-CLOSED')
    await expect(closed.locator('mark')).toHaveText('passp')
    await closed.locator('.complete-circle').click()
    await expect(page.getByTestId('search-group-INBOX').locator('.task', { hasText: 'Renew the passport' })).toBeVisible()
    await expect(closed).toHaveCount(0)
})
