// The service worker: keeps the app on the device, so it opens at once and without the network. The tasks are kept
// in IndexedDB by the app itself, the worker never touches the requests to the back end.
import { strategyFor } from './strategy'

interface ExtendableEvent extends Event {
    waitUntil(promise: Promise<unknown>): void
}

interface FetchEvent extends ExtendableEvent {
    request: Request
    respondWith(response: Promise<Response>): void
}

interface ServiceWorkerScope {
    location: Location
    skipWaiting(): Promise<void>
    clients: { claim(): Promise<void> }
    addEventListener(type: 'install' | 'activate', listener: (event: ExtendableEvent) => void): void
    addEventListener(type: 'fetch', listener: (event: FetchEvent) => void): void
}

const worker = self as unknown as ServiceWorkerScope

// The build puts the files of the app and their version here, see the service worker plugin in vite.config.ts
const { version, files } = JSON.parse('__MILESTONE_SHELL__') as { version: string, files: string[] }

const PREFIX = 'milestone-'
// One cache for a version: the files of the app and the ones it loads later, e.g. the pictures
const CACHE = `${PREFIX}${version}`

worker.addEventListener('install', event => event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    // Past the HTTP cache, which may still keep index.html of the previous version
    await cache.addAll(files.map(file => new Request(file, { cache: 'reload' })))
    // All the code is in one file loaded at start, so an open page keeps working with the old version
    await worker.skipWaiting()
})()))

worker.addEventListener('activate', event => event.waitUntil((async () => {
    const old = (await caches.keys()).filter(name => name.startsWith(PREFIX) && name !== CACHE)
    await Promise.all(old.map(name => caches.delete(name)))
    await worker.clients.claim()
})()))

const fromNetwork = async (request: Request): Promise<Response> => {
    const response = await fetch(request)
    // Not a part of a file, the cache takes only whole ones
    if (response.status === 200) {
        const copy = response.clone()
        void caches.open(CACHE).then(cache => cache.put(request, copy))
    }
    return response
}

worker.addEventListener('fetch', event => {
    const { request } = event
    const strategy = strategyFor(request, worker.location.origin)
    if (strategy === 'shell') {
        event.respondWith(caches.match('/index.html', { cacheName: CACHE }).then(cached => cached ?? fetch(request)))
    } else if (strategy === 'cache') {
        event.respondWith(caches.match(request, { cacheName: CACHE }).then(cached => cached ?? fromNetwork(request)))
    }
})
