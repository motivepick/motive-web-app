import { expect, test } from '@playwright/test'

// About 580 kB now. Enough room for a feature, not for a library as big as the one #82 removed.
const SCRIPTS_BUDGET = 650_000

test('the scripts of the app stay small', async ({ request }) => {
    const html = await (await request.get('/')).text()
    const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(([, src]) => src)
    expect(scripts.length).toBeGreaterThan(0)

    const sizes = await Promise.all(scripts.map(async src => (await (await request.get(src)).body()).length))

    expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThan(SCRIPTS_BUDGET)
})
