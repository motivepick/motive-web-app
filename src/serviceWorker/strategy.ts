/**
 * How the service worker answers a request:
 * - network: it does not touch the request, e.g. the back end, the OAuth redirects or another site;
 * - shell: a page of the app, answered with index.html from the cache, so the app opens without the network;
 * - cache: a file of the app, answered from the cache if it is there.
 */
export type Strategy = 'network' | 'shell' | 'cache'

const isApi = (path: string) => path === '/api' || path.startsWith('/api/')

export const strategyFor = ({ url, method, mode }: Pick<Request, 'url' | 'method' | 'mode'>, origin: string): Strategy => {
    const { origin: requestOrigin, pathname } = new URL(url)
    if (method !== 'GET' || requestOrigin !== origin || isApi(pathname)) return 'network'
    // Like the server, takes the paths without an extension for the routes of the app
    if (mode === 'navigate') return /\.[^/]*$/.test(pathname) ? 'network' : 'shell'
    return 'cache'
}
