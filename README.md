# New Train Tracker
[![lint](https://github.com/transitmatters/new-train-tracker/actions/workflows/lint.yml/badge.svg)](https://github.com/transitmatters/new-train-tracker/actions/workflows/lint.yml)
[![test](https://github.com/transitmatters/new-train-tracker/actions/workflows/test.yml/badge.svg)](https://github.com/transitmatters/new-train-tracker/actions/workflows/test.yml)
[![deploy](https://github.com/transitmatters/new-train-tracker/actions/workflows/deploy.yml/badge.svg)](https://github.com/transitmatters/new-train-tracker/actions/workflows/deploy.yml)

Developed by [TransitMatters Labs](https://transitmatters.org/transitmatters-labs)

Shows new MBTA Orange, Red, and Green Line trains as they come into service.

Want to help? Read [CONTRIBUTING.md](CONTRIBUTING.md) first, then follow [Local Development](#local-development) below. You don't need an AWS account or any TransitMatters credentials to run the app locally.

## Local Development

### 1. Install the prerequisites
- Python 3.13
- Node 26.x with npm 11.x
- [`uv`](https://docs.astral.sh/uv/), which manages the Python dependencies

The easiest way to get the right Python and Node versions is [mise](https://mise.jdx.dev): run `mise trust && mise install` in the repo root. The versions are pinned in `.nvmrc` and `.python-version`, so nvm, pyenv, and other version managers work too.

### 2. Install dependencies
```bash
npm install
```

This installs the Node packages, runs `uv sync` to install the Python packages into `.venv/`, and installs the [pre-commit](https://pre-commit.com) hooks that run Ruff on commit.

### 3. Get an MBTA API key (recommended)
The backend works without a key, but the MBTA V3 API's rate limit for anonymous requests is low enough that you'll quickly see errors and missing trains. Request a free key at [api-v3.mbta.com](https://api-v3.mbta.com/) and export it in your shell:

```bash
export MBTA_V3_API_KEY=your_key_here
```

### 4. Run the app
```bash
npm start
```

This starts two processes side by side:
- the Vite dev server for the frontend on [http://localhost:5173](http://localhost:5173), with hot reloading
- the Chalice backend (`chalice local`) on [http://localhost:5555](http://localhost:5555), which proxies the MBTA V3 API

Open [http://localhost:5173](http://localhost:5173). When the page is served from `localhost`, `src/constants.ts` points it at the local backend on port 5555. Restart `npm start` to pick up backend changes.

### Running in a container
If you'd rather not install Python and Node, you can run the app in a container instead:

```bash
docker build -t new-train-tracker -f Containerfile .
docker run --net=host -e MBTA_V3_API_KEY=your_key_here new-train-tracker
```

Images are also published to GitHub Container Registry, so you can skip the build step. `latest` tracks `main`, and each release is tagged with its version (e.g. `:2.7.0`):

```bash
docker run --net=host -e MBTA_V3_API_KEY=your_key_here ghcr.io/transitmatters/new-train-tracker:latest
```

The app will be available at [http://localhost:5173/](http://localhost:5173/)

### Testing
To run all tests, run `npm test` in the root directory

To run just frontend tests (Jest), run `npm run test-frontend`, or `npm run test-frontend-coverage` for a coverage report

To run just backend tests (pytest), run `npm run test-backend`, or `uv run pytest server/tests -v`

Test files are typechecked through `tsconfig.test.json` (run as part of `npm run lint-frontend`) rather than the app's `tsconfig.json`, so Jest globals can't leak into app code.

### Linting
To lint frontend and backend code, run `npm run lint` in the root directory

To lint just frontend code, run `npm run lint-frontend`

To lint just backend code, run `npm run lint-backend`

### Troubleshooting
- **Trains are missing or the API returns errors:** you're probably being rate limited by the MBTA. Set `MBTA_V3_API_KEY` (see step 3) and restart `npm start`.
- **No "last seen" info for lines without new trains running:** that data comes from `last_seen.json`, which a scheduled job writes to S3 in deployed environments. It isn't generated locally.
- **`npm install` fails during `postinstall`:** make sure `uv` is installed and on your `PATH`, then run `npm install` again.
- **Port 5173 or 5555 is already in use:** stop whatever else is using it. The frontend expects the backend on port 5555.

## Project Structure
```
src/
  paths.ts          # Turtle-graphics DSL (line, curve, wiggle) for drawing line shapes
  lines.ts          # Shape of every line and branch; layout changes (new stations or branches) go here
  prerender.ts      # Turns shapes into an SVG path and evenly spaced station positions
  interpolation.ts  # Places a train between its previous and next station
  components/       # React components (Line.tsx renders a line, its stations, and trains)
  hooks/            # Data fetching (useMbtaApi.ts) and URL search param state
  constants.ts      # Maps the frontend hostname to its backend URL
server/
  app.py            # Chalice routes and the scheduled last-seen job
  chalicelib/       # MBTA V3 API client, custom routes (Red-A/Red-B), fleet definitions, S3 access
  cloudformation.json  # S3 bucket, CloudFront distributions, and DNS merged into the Chalice stack
```

The backend proxies the MBTA V3 API and returns explicit `Cache-Control` headers. A CloudFront distribution in front of the API caches those responses, so every client polling `/trains` is served by one Lambda invocation. Real-time responses are cached only as long as the backend's in-memory MBTA cache entry is valid, so the edge never serves staler data than the Lambda would. A scheduled job writes `last_seen.json` to the frontend's S3 bucket every 10 minutes, and the frontend fetches it as a static file.

`Red-A` and `Red-B` (Ashmont and Braintree) aren't real MBTA route IDs; `server/chalicelib/routes.py` derives them per vehicle and maps them back to `Red` for API calls. To add a new fleet, update the car number ranges in `server/chalicelib/fleet.py`, `CARRIAGE_AGES` in `server/chalicelib/mbta_api.py`, and the counts in `src/static_data.json`. Pride and holiday cars are set with the comma-separated `PRIDE_TRAIN_CARS` / `HOLIDAY_TRAIN_CARS` environment variables in `server/.chalice/config.json`. Holiday Commuter Rail trains use `HOLIDAY_COMMUTER_RAIL_SETS`, a comma-separated list of locomotive-cab car pairs (e.g. `1060-1800`); update it if a set's equipment is swapped. The CR tab's layout is in `src/commuterRail.ts` and its stations are in `src/commuter_rail_stations.json`, so both need updating when a Commuter Rail station opens or closes.

There's no Vite proxy: add any new deployment hostname to `src/constants.ts`, and keep the hostnames in `deploy.sh` and `server/.chalice/config.json` in sync.

## AWS Deployment
This section is for TransitMatters Labs maintainers who deploy the app. You don't need any of it for local development.

1. Make sure AWS CLI is set up and working — i.e. `aws cloudformation describe-stacks | wc -l` should work
2. Make sure these environment variables are set up in your shell (ask a Labs member for values if needed):
  - `TM_NTT_CERT_ARN` (for production)
  - `TM_LABS_WILDCARD_CERT_ARN` (for beta & production)
  - `DD_RUM_APPLICATION_ID` and `DD_RUM_CLIENT_TOKEN` (beta only, optional) enable Datadog RUM. Production builds ignore them.
3. A key named `transitmatters-ntt` needs to be available in your AWS account and copied to `~/.ssh/transitmatters-ntt.pem`.
4. Run `./deploy.sh` (add `-p` for production) to deploy.
5. You're all set! Visit:
- https://ntt-beta.labs.transitmatters.org for beta
- https://traintracker.transitmatters.org for production

## Other Deployments
This project generally fits the "Chalice app" mold. Contact us if you need help: labs@transitmatters.org

## Support TransitMatters
If you've found this app helpful or interesting, please consider [donating](https://transitmatters.org/donate) to TransitMatters to help support our mission to provide data-driven advocacy for a more reliable, sustainable, and equitable transit system in Metropolitan Boston.
