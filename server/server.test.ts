// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, IncomingMessage, Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import { createHandler } from './server'

const INDEX = '<!doctype html><title>Milestone</title>'
const SCRIPT = 'console.log("Milestone")\n'.repeat(100)

type BackEndRequest = { method?: string, url?: string, headers: IncomingMessage['headers'], body: string }

let root: string
let server: Server
let baseUrl: string
let backEnd: Server
let backEndHost: string
let backEndRequests: BackEndRequest[]
let eventsClosed: Promise<void>

beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'milestone-server-'))
    mkdirSync(join(root, 'assets'))
    writeFileSync(join(root, 'index.html'), INDEX)
    writeFileSync(join(root, 'assets', 'index-abc123.js'), SCRIPT)
    writeFileSync(join(root, 'favicon.ico'), 'icon')
    backEnd = createServer((request, response) => {
        const chunks: Buffer[] = []
        request.on('data', chunk => chunks.push(chunk))
        request.on('end', () => {
            backEndRequests.push({ method: request.method, url: request.url, headers: request.headers, body: Buffer.concat(chunks).toString() })
            if (request.url === '/sync/events') {
                eventsClosed = new Promise(resolve => response.on('close', resolve))
                response.writeHead(200, { 'Content-Type': 'text/event-stream' }).write('data: {"seq":1}\n\n')
            } else if (request.url === '/temporary/login') {
                response.writeHead(302, { 'Location': 'https://milestone.yaskovdev.com', 'Set-Cookie': 'Authorization=token; Domain=milestone.yaskovdev.com' }).end()
            } else {
                response.writeHead(request.url === '/missing' ? 404 : 200, { 'Content-Type': 'application/json' }).end('{"name":"User"}')
            }
        })
    })
    await new Promise<void>(resolve => backEnd.listen(0, resolve))
    backEndHost = `localhost:${(backEnd.address() as AddressInfo).port}`
    server = createServer(createHandler(root, `http://${backEndHost}`))
    await new Promise<void>(resolve => server.listen(0, resolve))
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`
})

beforeEach(() => {
    backEndRequests = []
})

afterAll(() => {
    server.close()
    backEnd.close()
    rmSync(root, { recursive: true })
})

const get = (path: string, headers: Record<string, string> = {}) => fetch(baseUrl + path, { headers })

describe('server', () => {
    it.each(['/', '/schedule', '/tasks/42', '/a%20route'])('should serve index.html for the app route %s', async path => {
        const response = await get(path)
        expect(response.status).toBe(200)
        expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8')
        expect(response.headers.get('cache-control')).toBe('no-cache')
        expect(await response.text()).toBe(INDEX)
    })

    it.each(['/missing.js', '/assets/missing.css', '/%E0%A4%A'])('should return 404 for %s', async path => {
        expect((await get(path)).status).toBe(404)
    })

    it('should cache the hashed assets forever', async () => {
        const response = await get('/assets/index-abc123.js')
        expect(response.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
        expect(response.headers.get('content-type')).toBe('text/javascript; charset=utf-8')
    })

    it('should not cache the files outside of assets forever', async () => {
        expect((await get('/favicon.ico')).headers.get('cache-control')).toBe('no-cache')
    })

    it('should compress with Brotli when the browser supports it', async () => {
        const response = await fetch(baseUrl + '/assets/index-abc123.js', { headers: { 'Accept-Encoding': 'gzip, br' } })
        expect(response.headers.get('content-encoding')).toBe('br')
        expect(response.headers.get('vary')).toBe('Accept-Encoding')
        expect(await response.text()).toBe(SCRIPT)
    })

    it('should compress with gzip when the browser does not support Brotli', async () => {
        const response = await get('/assets/index-abc123.js', { 'Accept-Encoding': 'gzip' })
        expect(response.headers.get('content-encoding')).toBe('gzip')
        expect(await response.text()).toBe(SCRIPT)
    })

    it('should send the Brotli body that decompresses to the original file', async () => {
        const { request } = await import('node:http')
        const body = await new Promise<Buffer>((resolve, reject) => {
            request(baseUrl + '/assets/index-abc123.js', { headers: { 'Accept-Encoding': 'br' } }, response => {
                const chunks: Buffer[] = []
                response.on('data', chunk => chunks.push(chunk))
                response.on('end', () => resolve(Buffer.concat(chunks)))
            }).on('error', reject).end()
        })
        expect(brotliDecompressSync(body).toString()).toBe(SCRIPT)
    })

    it('should not compress small files', async () => {
        const response = await get('/favicon.ico', { 'Accept-Encoding': 'gzip, br' })
        expect(response.headers.get('content-encoding')).toBeNull()
        expect(await response.text()).toBe('icon')
    })

    it('should return 304 when the file did not change', async () => {
        const etag = (await get('/')).headers.get('etag')!
        expect(etag).toBeTruthy()
        expect((await get('/schedule', { 'If-None-Match': etag })).status).toBe(304)
    })

    it('should reject methods other than GET and HEAD', async () => {
        const response = await fetch(baseUrl + '/', { method: 'POST' })
        expect(response.status).toBe(405)
        expect(response.headers.get('allow')).toBe('GET, HEAD')
    })

    it('should answer HEAD without a body', async () => {
        const response = await fetch(baseUrl + '/', { method: 'HEAD' })
        expect(response.status).toBe(200)
        expect(await response.text()).toBe('')
    })

    it('should pass the requests under /api to the back end without the prefix', async () => {
        const response = await get('/api/task-lists/INBOX?offset=0&limit=40', { Cookie: 'Authorization=token' })
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({ name: 'User' })
        expect(backEndRequests).toMatchObject([{ method: 'GET', url: '/task-lists/INBOX?offset=0&limit=40', headers: { cookie: 'Authorization=token' } }])
    })

    it('should pass the body and the status of a request to the back end', async () => {
        const response = await fetch(baseUrl + '/api/missing', { method: 'PUT', body: '{"name":"Task"}', headers: { 'Content-Type': 'application/json' } })
        expect(response.status).toBe(404)
        expect(backEndRequests).toMatchObject([{ method: 'PUT', url: '/missing', body: '{"name":"Task"}' }])
    })

    it('should send the requests to the back end with its own host and without the forwarded headers', async () => {
        await get('/api/user', { 'X-Forwarded-Host': 'milestone.yaskovdev.com', 'X-Forwarded-Proto': 'https', 'X-Original-URL': '/api/user' })
        const { headers } = backEndRequests[0]
        expect(headers.host).toBe(backEndHost)
        expect(Object.keys(headers).filter(name => name.startsWith('x-'))).toEqual([])
    })

    it('should pass the redirects and the cookies of the back end to the browser', async () => {
        const response = await fetch(baseUrl + '/api/temporary/login', { redirect: 'manual' })
        expect(response.status).toBe(302)
        expect(response.headers.get('location')).toBe('https://milestone.yaskovdev.com')
        expect(response.headers.get('set-cookie')).toBe('Authorization=token; Domain=milestone.yaskovdev.com')
    })

    it.each([['/api', '/'], ['/api?x=1', '/?x=1']])('should pass %s to the root of the back end', async (path, backEndPath) => {
        await get(path)
        expect(backEndRequests[0].url).toBe(backEndPath)
    })

    it('should not pass the paths that only start like /api to the back end', async () => {
        const response = await get('/apis')
        expect(await response.text()).toBe(INDEX)
        expect(backEndRequests).toEqual([])
    })

    it('should stream the events of the back end and stop them when the browser goes away', async () => {
        const browser = new AbortController()
        const response = await fetch(baseUrl + '/api/sync/events', { signal: browser.signal })
        const { value } = await response.body!.getReader().read()
        expect(new TextDecoder().decode(value)).toBe('data: {"seq":1}\n\n')
        browser.abort()
        await eventsClosed
    })

    it('should answer 502 when the back end is down', async () => {
        const handler = createHandler(root, 'http://localhost:1')
        const down = createServer(handler)
        await new Promise<void>(resolve => down.listen(0, resolve))
        try {
            const response = await fetch(`http://localhost:${(down.address() as AddressInfo).port}/api/user`)
            expect(response.status).toBe(502)
        } finally {
            down.close()
        }
    })
})
