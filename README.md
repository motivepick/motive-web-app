# Milestone Web App [![Build Status](https://github.com/motivepick/motive-web-app/actions/workflows/master_milestone-web-app.yml/badge.svg)](https://github.com/motivepick/motive-web-app/actions/workflows/master_milestone-web-app.yml)

A simple, [open-source](https://github.com/motivepick/motive-web-app) TODO list application designed to help you
organize tasks efficiently.

Try it out at [https://milestone.yaskovdev.com](https://milestone.yaskovdev.com).

Requires Node.js 22.12 or newer. The app is built with [Vite](https://vite.dev) and tested with [Vitest](https://vitest.dev).

To run locally run `npm start` and open http://localhost:3000. The back end URL is in `.env.development`.

To run unit tests run `npm test` (`npx vitest` for a watch mode).

To check the production build locally run `npm run build && npm run preview`.

To deploy to GitHub Pages run `npm run deploy`.
