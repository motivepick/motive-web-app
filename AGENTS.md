# Working on Milestone

Milestone is a TODO list made of four parts: this web app, the
[back end](https://github.com/motivepick/milestone-back-end), the
[iOS app](https://github.com/motivepick/milestone-ios-app) and the
[MCP server](https://github.com/motivepick/milestone-mcp-server) for agents. The owner uses it every day.

## Priorities

1. Make the app perfect for the owner, so that he says "I need nothing else from it". It must feel instant: prefer
   optimistic UI, local caching and a small bundle over extra features.
2. Productise it slowly in parallel, see #92.

Base design decisions on the principles in the wiki:
[Видение и принципы](https://github.com/motivepick/milestone-web-app/wiki/%D0%92%D0%B8%D0%B4%D0%B5%D0%BD%D0%B8%D0%B5-%D0%B8-%D0%BF%D1%80%D0%B8%D0%BD%D1%86%D0%B8%D0%BF%D1%8B).

## Where the work is tracked

- Short improvements are tasks in Milestone itself, read them with the Milestone MCP tools.
- Big ones are GitHub issues in this repository with a checklist of steps, like #86 or #92. When a task in Milestone
  turns out to be big, create an issue and close the task.

## How to make a change

1. Make the change and a test that fails without it, at the lowest level that can catch the bug (unit, jsdom,
   `*.browser.test.tsx` or Playwright e2e).
2. Break the change on purpose and check that the test fails.
3. Run the full check: `npm run lint`, `npx tsc --noEmit -p .`, `npm test`, `npm run build`, `npm run test:e2e`.
4. Commit and push to `master`, no pull request needed.
5. Wait for CI and the deploy. The site may serve the old build for a few minutes, wait until `index-*.js` on
   https://milestone.yaskovdev.com contains the change.
6. Run the e2e tests against production: `E2E_BASE_URL=https://milestone.yaskovdev.com npm run test:e2e`.
7. Close the task in Milestone or the issue, with a comment on what was done.

## Talking to the owner

Answer in Russian, in prose, without semicolons (use a period or a comma).
