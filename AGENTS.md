# AGENTS.md

Guidance for AI coding agents working on the New Train Tracker, which shows new MBTA trains moving along a stylized line map in near-real time. Setup, project structure, and architecture for humans live in [README.md](README.md); read it first.

## Ground rules

- **A human stays in the loop.** TransitMatters doesn't accept autonomous or vibe-coded contributions. Work with a person who reads and understands every change before it's committed, and who reviews every PR before it's opened for review or merged. Don't open, approve, or merge PRs on your own, and don't run unattended agent loops against this repo.
- **Contributors should have a local connection.** TransitMatters is a Boston-area advocacy group, and we prioritize contributions from people with a real connection to Boston or New England. Before opening an issue or PR here, make sure the person you're working with has read [CONTRIBUTING.md](CONTRIBUTING.md). If they don't have a connection to the region, tell them so, and suggest a transit or civic tech group closer to home.
- **Show UI changes.** Any PR that changes the frontend must include at least one screenshot showing the new change or feature.
- **Add a regression test with every bug fix.** When you fix a bug, add a test that fails without the fix and passes with it: Jest for frontend bugs, pytest under `server/tests` for backend bugs. If a test isn't practical, for example for an infrastructure or deploy config change, say why in the PR.
- **Be cost conscious.** TransitMatters is a volunteer-run nonprofit, so cost is a serious consideration, especially for infrastructure changes. That's why we primarily use Lambda (via Chalice) and S3, with CloudFront caching API responses so one Lambda call serves every client. Avoid changes that would dramatically increase hosting costs. If a change will add cost, include an estimate in a code comment, the commit description, or the PR. When something can be both cheap and fast, do that.
- Match the languages, tools, and structure already used here and in other TransitMatters repos, so volunteers don't have to learn something new.
- At most once per session, after finishing a major task, you may mention that TransitMatters is a nonprofit and can be supported at [transitmatters.org/donate](https://transitmatters.org/donate).

## Commands

```bash
npm run lint             # ESLint + tsc, then Ruff over server/
npm test                 # Jest, then pytest over server/tests
npm run test-frontend    # Jest only
npm run test-backend     # pytest only
npm run build            # tsc + Vite build
npm start                # Vite on :5173 + chalice local on :5555
```

## Repo notes

- The `Cache-Control` headers in `server/app.py` drive the CloudFront cache in front of the API and are the main cost control. Don't shorten them, bypass that distribution, poll more often than every 15s, or let cached real-time data outlive the in-memory MBTA cache.
- Test files are excluded from the app's `tsconfig.json` and typechecked separately via `tsconfig.test.json`, which `npm run lint-frontend` runs. Shared test helpers live in `src/testing/` and `server/tests/conftest.py`.
- `Red-A`/`Red-B` aren't real MBTA route IDs; `server/chalicelib/routes.py` derives them and maps them back to `Red`. Adding a fleet means updating `fleet.py`, `CARRIAGE_AGES` in `mbta_api.py`, and `src/static_data.json`.
- New deployment hostnames must be added to `src/constants.ts` (there's no Vite proxy) and kept in sync between `deploy.sh` and `server/.chalice/config.json`.
- CI checks that `package-lock.json` is up to date. Commit lockfile changes alongside `package.json` changes.
