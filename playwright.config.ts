import { defineConfig } from '@playwright/test'

// The back end from its sources and the production build, on ports of their own, so the ones of development are free
const BACK_END_PORT = 8090
const WEB_PORT = 3090
// Set to test a deployed app, e.g. production, then nothing is started
const DEPLOYED = process.env.E2E_BASE_URL
const WEB = DEPLOYED ?? `http://localhost:${WEB_PORT}`

export default defineConfig({
    testDir: 'e2e',
    // A test of the update of the app changes the build, so the tests go one by one
    workers: 1,
    retries: process.env.CI ? 1 : 0,
    timeout: 60_000,
    expect: { timeout: 10_000 },
    reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
    use: {
        baseURL: WEB,
        locale: 'en-US',
        trace: 'retain-on-failure'
    },
    projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
    webServer: DEPLOYED ? undefined : [
        {
            command: [
                './mvnw -q spring-boot:run -Dspring-boot.run.profiles=local',
                `"-Dspring-boot.run.arguments=--server.port=${BACK_END_PORT} --authentication.success.url.web=${WEB} --logout.success.url=${WEB}/login"`
            ].join(' '),
            cwd: process.env.BACKEND_DIR ?? '../milestone-back-end',
            // Any answer means it is up, /sync answers 401 to no one
            url: `http://localhost:${BACK_END_PORT}/sync`,
            env: {
                AZURE_OPENAI_API_KEY: 'none',
                AZURE_OPENAI_ENDPOINT: 'https://none.openai.azure.com',
                AZURE_OPENAI_DEPLOYMENT_MODEL_ID: 'none'
            },
            timeout: 300_000,
            reuseExistingServer: !process.env.CI
        },
        {
            command: `npm run build && npx vite preview --port ${WEB_PORT} --strictPort`,
            url: WEB,
            env: { API_ORIGIN: `http://localhost:${BACK_END_PORT}` },
            timeout: 180_000,
            reuseExistingServer: !process.env.CI
        }
    ]
})
