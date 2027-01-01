import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Layout tests (*.browser.test.tsx) need a real browser, jsdom does not lay out the page
const BROWSER_TESTS = '**/*.browser.test.tsx'

// Like server/server.ts in production, passes /api/* to the back end, so the site and the API share one origin.
const API_PROXY = {
    '/api': {
        target: process.env.API_ORIGIN ?? 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/api/, '') || '/'
    }
}

const SERVICE_WORKER = 'sw.js'
// The minifier may turn the quotes into backticks
const SHELL_PLACEHOLDER = /([`"'])__MILESTONE_SHELL__\1/

/**
 * Builds the service worker and puts into it the files to keep on the device: index.html, the code and the icons from
 * the top of public. The version changes with any of them, so a deploy changes sw.js, which makes the browser update.
 */
const serviceWorker = (): Plugin => {
    let publicDir = ''
    return {
        name: 'milestone-service-worker',
        apply: 'build',
        // After the plugin of Vite that adds index.html
        enforce: 'post',
        configResolved(config) {
            publicDir = config.publicDir
        },
        buildStart() {
            this.emitFile({ type: 'chunk', id: 'src/serviceWorker/sw.ts', fileName: SERVICE_WORKER })
        },
        generateBundle(_, bundle) {
            const worker = bundle[SERVICE_WORKER]
            if (worker?.type !== 'chunk' || !SHELL_PLACEHOLDER.test(worker.code)) return this.error('The service worker has no place for the files')
            // A classic worker cannot import, so it must share no code with the app
            if (worker.imports.length > 0) return this.error(`The service worker imports ${worker.imports.join(', ')}`)
            const hash = createHash('sha256')
            const built = Object.values(bundle).filter(it => it.fileName !== SERVICE_WORKER && !it.fileName.endsWith('.map'))
            built.forEach(it => hash.update(it.fileName).update(it.type === 'chunk' ? it.code : it.source))
            const copied = publicDir ? readdirSync(publicDir).filter(name => statSync(join(publicDir, name)).isFile()) : []
            copied.forEach(name => hash.update(name).update(readFileSync(join(publicDir, name))))
            const shell = {
                version: hash.digest('base64url').slice(0, 16),
                files: [...built.map(it => it.fileName), ...copied].map(name => `/${name}`)
            }
            worker.code = worker.code.replace(SHELL_PLACEHOLDER, JSON.stringify(JSON.stringify(shell)))
        }
    }
}

export default defineConfig({
    plugins: [react(), serviceWorker()],
    server: { port: 3000, proxy: API_PROXY },
    preview: { port: 3000, proxy: API_PROXY },
    build: { outDir: 'build' },
    test: {
        globals: true,
        setupFiles: ['src/setupTests.ts'],
        projects: [
            {
                extends: true,
                test: {
                    name: 'unit',
                    environment: 'jsdom',
                    exclude: ['**/node_modules/**', 'e2e/**', BROWSER_TESTS],
                    // Requests need an absolute URL in Node.js, the tests answer them with a stubbed fetch
                    env: { VITE_API_URL: 'http://api.test' }
                }
            },
            {
                extends: true,
                test: {
                    name: 'browser',
                    include: [BROWSER_TESTS],
                    browser: { enabled: true, provider: playwright(), headless: true, instances: [{ browser: 'chromium' }] }
                }
            }
        ]
    }
})
