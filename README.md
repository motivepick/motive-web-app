# Milestone Web App [![Build Status](https://github.com/motivepick/milestone-web-app/actions/workflows/master_milestone-web-app.yml/badge.svg)](https://github.com/motivepick/milestone-web-app/actions/workflows/master_milestone-web-app.yml)

A simple, [open-source](https://github.com/motivepick/milestone-web-app) TODO list application designed to help you
organize tasks efficiently.

Try it out at [https://milestone.yaskovdev.com](https://milestone.yaskovdev.com).

Requires Node.js 22.22 or newer. The app is built with [Vite](https://vite.dev) and tested with [Vitest](https://vitest.dev).

To run locally run `npm start` and open http://localhost:3000. The app calls the back end at `/api`, and the dev server
passes these requests to http://localhost:8080 (set `API_ORIGIN` to use another back end).

To run tests run `npm test` (`npx vitest` for a watch mode). Layout tests (`*.browser.test.tsx`) run in a headless Chromium, install it once with `npx playwright install chromium`.

End-to-end tests (`e2e/`, [Playwright](https://playwright.dev)) use the app as the user does, often on two devices at
once: offline changes, conflicts, live updates, the service worker. Run them with `npm run test:e2e`. They start the
[back end](https://github.com/motivepick/milestone-back-end) from its sources in `../milestone-back-end` (set
`BACKEND_DIR` to use another folder) on port 8090 and the production build on port 3090, and need the database of the back end
running, see its README. Servers already running on these ports are used as they are, e.g. to run the
tests again quickly. To test a deployed app set `E2E_BASE_URL`, e.g. `E2E_BASE_URL=https://milestone.yaskovdev.com npm run test:e2e`.

To check the code run `npm run lint` ([oxlint](https://oxc.rs/docs/guide/usage/linter), the config is in `.oxlintrc.json`).

To check the production build locally run `npm run build && npm run serve` and open http://localhost:3000.

Every push to `master` deploys the app to the `milestone-web-app` Azure App Service, where `server/server.ts` serves
it and passes `/api/*` to the back end at https://milestone-back-end.azurewebsites.net. With the site and the API on one origin
the browser sends no CORS preflight requests and opens no second connection, and Safari does not cap the lifetime of
the authentication cookie to 7 days.
