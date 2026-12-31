# Milestone Web App [![Build Status](https://github.com/motivepick/motive-web-app/actions/workflows/master_milestone-web-app.yml/badge.svg)](https://github.com/motivepick/motive-web-app/actions/workflows/master_milestone-web-app.yml)

A simple, [open-source](https://github.com/motivepick/motive-web-app) TODO list application designed to help you
organize tasks efficiently.

Try it out at [https://milestone.yaskovdev.com](https://milestone.yaskovdev.com).

Requires Node.js 22.22 or newer. The app is built with [Vite](https://vite.dev) and tested with [Vitest](https://vitest.dev).

To run locally run `npm start` and open http://localhost:3000. The back end URL is in `.env.development`.

To run tests run `npm test` (`npx vitest` for a watch mode). Layout tests (`*.browser.test.tsx`) run in a headless Chromium, install it once with `npx playwright install chromium`.

To check the production build locally run `npm run build && npm run serve` and open http://localhost:8080.

Every push to `master` deploys the app to the `milestone-web-app` Azure App Service, where `server/server.ts` serves
it. The app runs on the same App Service plan as the back end, so both have the same IP address. Otherwise Safari caps
the lifetime of the authentication cookie to 7 days.
