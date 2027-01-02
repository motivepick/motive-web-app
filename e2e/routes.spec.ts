import { expect, test } from '@playwright/test'
import { logInAsGuest, logOutGuests } from './devices'

test.afterEach(logOutGuests)

test('the pages open by their addresses, the links and the back button', async ({ browser }) => {
    const { page } = await logInAsGuest(browser)
    const allTasks = page.getByRole('link', { name: 'Tasks', exact: true })
    const schedule = page.getByRole('link', { name: 'Schedule' })

    await page.goto('/later')
    await expect(allTasks).toHaveClass(/active/)
    await schedule.click()
    await expect(page).toHaveURL(/\/schedule$/)
    await expect(schedule).toHaveClass(/active/)
    await expect(allTasks).not.toHaveClass(/active/)

    await page.getByRole('link', { name: 'Search' }).click()
    await expect(page).toHaveURL(/\/search$/)
    await page.getByRole('searchbox').fill('milk')
    await expect(page).toHaveURL(/\/search\?q=milk$/)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/schedule$/)

    await page.goBack()
    await expect(page).toHaveURL(/\/later$/)

    await page.goto('/no-such-page')
    await expect(page.getByText('404')).toBeVisible()
    await page.getByRole('link', { name: 'Back to tasks' }).click()
    await expect(page).toHaveURL(/\/$/)
})

test('a logged out user goes to the login page, which links to the privacy policy', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/login$/)
    await page.getByRole('link', { name: 'Privacy policy' }).click()
    await expect(page).toHaveURL(/\/privacy$/)
    await page.getByRole('link', { name: 'Back to main page' }).click()
    await expect(page).toHaveURL(/\/login$/)
})
