// Serves the built app on Azure App Service. It runs on the same App Service plan as the back end, so the site and
// the API share an IP address, and Safari does not cap the lifetime of the authentication cookie to 7 days.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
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

export const createHandler = (root: string) => {
    const files = new Map(listFiles(root).map(path => loadFile(root, path)))
    const index = files.get('/index.html')
    return (request: IncomingMessage, response: ServerResponse) => {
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
    createServer(createHandler(root)).listen(port, () => console.log(`Serving ${root} on port ${port}`))
}
