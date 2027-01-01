// Serves the built app on Azure App Service and passes /api/* to the back end. With the site and the API on one origin
// the browser needs no CORS preflight requests and no second connection, and Safari does not cap the lifetime of the
// authentication cookie to 7 days, which it does when the API has an IP address different from the site's.
import { Agent as HttpAgent, createServer, type IncomingHttpHeaders, type IncomingMessage, request as httpRequest, type ServerResponse } from 'node:http'
import { Agent as HttpsAgent, request as httpsRequest } from 'node:https'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

const TYPES: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2'
}
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.ico', '.txt'])

const listFiles = (dir: string): string[] => readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? listFiles(path) : [path]
})

type StaticFile = {
    body: Buffer
    br: Buffer | null
    gzip: Buffer | null
    type: string
    etag: string
    cacheControl: string
}

const loadFile = (root: string, path: string): [string, StaticFile] => {
    const body = readFileSync(path)
    const ext = extname(path)
    const compress = COMPRESSIBLE.has(ext) && body.length > 1024
    const urlPath = '/' + relative(root, path).split(sep).join('/')
    return [urlPath, {
        body,
        br: compress ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }) : null,
        gzip: compress ? gzipSync(body, { level: 9 }) : null,
        type: TYPES[ext] ?? 'application/octet-stream',
        etag: `"${createHash('sha1').update(body).digest('base64url')}"`,
        // Vite puts a content hash into the names of the files in assets, so they never change
        cacheControl: urlPath.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
    }]
}

const pathOf = (url = '/'): string | null => {
    try {
        return decodeURIComponent(new URL(url, 'http://localhost').pathname)
    } catch {
        return null
    }
}

const API_PREFIX = '/api'

// The headers of one connection that must not go to the next one
const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'proxy-connection', 'te', 'trailer', 'transfer-encoding', 'upgrade'])

// The back end builds the OAuth redirect URIs from the host of a request, so it gets the requests as if they came to
// it directly: with its own host and without the forwarded headers Azure adds to the requests to the site
const isNotForBackEnd = (name: string) => HOP_BY_HOP.has(name) || name === 'host' || name.startsWith('x-forwarded-')
    || name.startsWith('x-arr-') || name.startsWith('x-original-') || name.startsWith('x-client-') || name.startsWith('x-ms-')

const withoutHopByHop = (headers: IncomingHttpHeaders) =>
    Object.fromEntries(Object.entries(headers).filter(([name]) => !HOP_BY_HOP.has(name)))

const createApiProxy = (apiOrigin: string) => {
    const target = new URL(apiOrigin)
    const https = target.protocol === 'https:'
    // Keeps the connections to the back end open, so a request does not wait for a new TLS handshake
    const agent = https ? new HttpsAgent({ keepAlive: true }) : new HttpAgent({ keepAlive: true })
    const send = https ? httpsRequest : httpRequest
    return (request: IncomingMessage, response: ServerResponse, path: string) => {
        const headers = Object.fromEntries(Object.entries(request.headers).filter(([name]) => !isNotForBackEnd(name)))
        const upstream = send({
            protocol: target.protocol,
            hostname: target.hostname,
            port: target.port,
            method: request.method,
            path,
            headers: { ...headers, host: target.host },
            agent
        }, upstreamResponse => {
            response.writeHead(upstreamResponse.statusCode ?? 502, withoutHopByHop(upstreamResponse.headers))
            upstreamResponse.pipe(response)
        })
        upstream.on('error', () => {
            if (response.headersSent) response.destroy()
            else response.writeHead(502).end()
        })
        // A stream like /sync/events never ends by itself, so it is closed when the browser goes away
        response.on('close', () => {
            if (!response.writableFinished) upstream.destroy()
        })
        request.pipe(upstream)
    }
}

// The path of a request to the back end without the prefix, or null if the request is not for the back end
const apiPathOf = (url = '/'): string | null => {
    if (url !== API_PREFIX && !url.startsWith(API_PREFIX + '/') && !url.startsWith(API_PREFIX + '?')) return null
    const path = url.slice(API_PREFIX.length)
    return path.startsWith('/') ? path : '/' + path
}

export const createHandler = (root: string, apiOrigin: string) => {
    const files = new Map(listFiles(root).map(path => loadFile(root, path)))
    const index = files.get('/index.html')
    const proxy = createApiProxy(apiOrigin)
    return (request: IncomingMessage, response: ServerResponse) => {
        const apiPath = apiPathOf(request.url)
        if (apiPath !== null) {
            proxy(request, response, apiPath)
            return
        }
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            response.writeHead(405, { Allow: 'GET, HEAD' }).end()
            return
        }
        const path = pathOf(request.url)
        // The paths without an extension are the routes of the app
        const file = path === null ? null : files.get(path) ?? (extname(path) ? null : index)
        if (!file) {
            response.writeHead(404).end()
            return
        }
        const headers = {
            'Content-Type': file.type,
            'Cache-Control': file.cacheControl,
            'ETag': file.etag,
            'Vary': 'Accept-Encoding',
            'X-Content-Type-Options': 'nosniff'
        }
        if (request.headers['if-none-match'] === file.etag) {
            response.writeHead(304, headers).end()
            return
        }
        const accepted = request.headers['accept-encoding'] ?? ''
        const [body, encoding] = file.br && accepted.includes('br') ? [file.br, 'br']
            : file.gzip && accepted.includes('gzip') ? [file.gzip, 'gzip']
                : [file.body, undefined]
        response.writeHead(200, { ...headers, ...(encoding && { 'Content-Encoding': encoding }), 'Content-Length': body.length })
        response.end(request.method === 'HEAD' ? undefined : body)
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = process.argv[2] ?? join(import.meta.dirname, 'public')
    const port = Number(process.env.PORT ?? 8080)
    const apiOrigin = process.env.API_ORIGIN ?? 'https://milestone-back-end.azurewebsites.net'
    createServer(createHandler(root, apiOrigin)).listen(port, () => console.log(`Serving ${root} on port ${port}`))
}
