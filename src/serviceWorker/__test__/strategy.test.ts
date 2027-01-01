import { strategyFor } from '../strategy'

const ORIGIN = 'https://milestone.yaskovdev.com'

const strategy = (path: string, { method = 'GET', mode = 'cors' as RequestMode, origin = ORIGIN } = {}) =>
    strategyFor({ url: `${origin}${path}`, method, mode }, ORIGIN)

test('the back end and the OAuth redirects always go to the network', () => {
    expect(strategy('/api/sync?since=1')).toBe('network')
    expect(strategy('/api/oauth2/authorization/github', { mode: 'navigate' })).toBe('network')
    expect(strategy('/api', { mode: 'navigate' })).toBe('network')
    expect(strategy('/api/sync', { method: 'POST' })).toBe('network')
})

test('a page of the app opens from the cache', () => {
    expect(strategy('/', { mode: 'navigate' })).toBe('shell')
    expect(strategy('/schedule', { mode: 'navigate' })).toBe('shell')
    expect(strategy('/apiary', { mode: 'navigate' })).toBe('shell')
})

test('a file of the app comes from the cache, the ones of other sites do not', () => {
    expect(strategy('/assets/index-abc.js')).toBe('cache')
    expect(strategy('/images/no-tasks-en.png')).toBe('cache')
    expect(strategy('/logo.png', { mode: 'navigate' })).toBe('network')
    expect(strategy('/assets/index-abc.js', { origin: 'https://example.com' })).toBe('network')
})
