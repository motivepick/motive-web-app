// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import { createHandler } from './server'

const INDEX = '<!doctype html><title>Milestone</title>'
const SCRIPT = 'console.log("Milestone")\n'.repeat(100)

let root: string
let server: Server
let baseUrl: string

beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'milestone-server-'))
    mkdirSync(join(root, 'assets'))
    writeFileSync(join(root, 'index.html'), INDEX)
    writeFileSync(join(root, 'assets', 'index-abc123.js'), SCRIPT)
    writeFileSync(join(root, 'favicon.ico'), 'icon')
    server = createServer(createHandler(root))
    await new Promise<void>(resolve => server.listen(0, resolve))
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`
})

afterAll(() => {
    server.close()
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
})
