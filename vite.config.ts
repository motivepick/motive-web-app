import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

// Layout tests (*.browser.test.tsx) need a real browser, jsdom does not lay out the page
const BROWSER_TESTS = '**/*.browser.test.tsx'

// Like server/server.ts in production, passes /api/* to the back end, so the site and the API share one origin.
// The back end gets its own host, as it builds the OAuth redirect URIs from it.
const API_PROXY = {
    '/api': {
        target: process.env.API_ORIGIN ?? 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/api/, '') || '/'
    }
}

export default defineConfig({
    plugins: [react()],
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
                    exclude: ['**/node_modules/**', BROWSER_TESTS],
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
