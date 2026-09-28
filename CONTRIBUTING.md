# Contributing to Taki

Thanks for your interest in improving Taki! This guide covers the development
workflow, code style, and how to deploy the app.

> By contributing you agree that your contributions are licensed under the
> project's [MIT License](LICENSE).

## Prerequisites

- [Node.js](https://nodejs.org) 22+
- [pnpm](https://pnpm.io) 10+ (`corepack enable` will provide it)
- For deploys: the [`gcloud` CLI](https://cloud.google.com/sdk/docs/install)

## Local development

```sh
pnpm install                                   # from the repo root (pnpm workspace)

pnpm --filter taki-backend dev                 # WebSocket server on :8080
pnpm --filter taki dev                         # Vite dev server on :5174 (second terminal)
```

The three workspace packages:

| Package | Path | Role |
| --- | --- | --- |
| `taki` | `frontend/` | SvelteKit UI |
| `taki-backend` | `backend/` | `ws` game server, and the static file server for the built UI |
| `@taki/shared` | `shared/` | shared TypeScript types |

If you change `shared/`, rebuild it (`pnpm --filter @taki/shared build`) so the
other packages pick up the new types.

## Code style

The repo enforces a specific style (see [`CLAUDE.md`](CLAUDE.md) for the full list):

- **pnpm** only.
- Early returns; minimize nesting; `async`/`await` over `.then` chains.
- **No comments** — use self-descriptive names instead.
- Booleans prefixed `is`, plurals pluralized, indexes prefixed `i`, elements prefixed `el`.
- No abbreviations in names; inline single-use Svelte functions.
- Nested CSS where applicable; the UI must stay fully keyboard- and screen-reader-accessible.

Lint and type-check before opening a PR:

```sh
pnpm --filter taki check           # svelte-check (type-checks the frontend)
pnpm --filter taki-backend exec tsc --noEmit
pnpm --filter taki lint            # eslint
```

## Deploying

The app deploys as **one Cloud Run service** that serves both the built site and
the WebSocket. The maintainer's live setup uses GCP project
`studio-1414464010-d19f1` — if you fork this, substitute your own project
throughout.

### One-time Google Cloud Platform setup

1. **Create / pick a GCP project** and note its project ID.

   ```sh
   gcloud projects create my-taki-project        # or use an existing one
   ```

2. **Authenticate and select the project:**

   ```sh
   gcloud auth login
   gcloud config set project <YOUR_PROJECT_ID>
   ```

3. **Enable the required APIs** (billing must be enabled on the project):

   ```sh
   gcloud services enable \
     run.googleapis.com \
     cloudbuild.googleapis.com \
     containerregistry.googleapis.com
   ```

4. **Point the deploy script at your project.** Edit the identifiers in
   [`backend/deploy.sh`](backend/deploy.sh) — `PROJECT_ID`, `ACCOUNT`, `REGION`,
   `SERVICE_NAME`.

### App → Cloud Run

```sh
cd frontend && pnpm deploy:app
```

This lints, type-checks and builds the site, then runs
[`backend/deploy.sh`](backend/deploy.sh), which:

1. Uses **Cloud Build** to build the Docker image defined by
   [`backend/Dockerfile`](backend/Dockerfile) (multi-stage: builds all three
   workspace packages, copies `frontend/build` into the runtime image as
   `./static`, and ships the backend + its prod deps).
2. Pushes the image to **Container Registry** (`gcr.io/<PROJECT_ID>/taki-backend`).
3. Deploys it to **Cloud Run** in `europe-west1`, `--allow-unauthenticated`, port
   `8080`, with `min/max-instances 1` (a single always-on instance keeps
   in-memory game rooms alive and avoids cold starts).

When it finishes it prints the **Service URL** — that URL is the app.

The server serves the site from `STATIC_DIRECTORY` (default `static`): unknown
paths fall back to `index.html`, responses are `no-cache` except under
`/_app/immutable/`, which is cached for a year. The client derives its
`wss://` URL from the page's own origin, so a changed service URL needs no
rebuild. `VITE_WS_URL` in `frontend/.env` is a dev-only override and must stay
unset for a release — Vite bakes it into the bundle.

Two things the build context must get right (see [`.gcloudignore`](.gcloudignore)):
`frontend/` has to reach Cloud Build (the image builds it), and `firebase/` —
the service-account key — must not.

### Deploy checklist

- [ ] `pnpm deploy:app` finished; note the Service URL
- [ ] Open the Service URL: the app renders and the console is clean (that proves the same-origin socket connected)
- [ ] Smoke-test the live site: create a room, join from a second tab, play a card

> **Note:** the repo also contains a [`fly.toml`](fly.toml) from an earlier
> Fly.io setup. Cloud Run is the current, supported backend target.

## Reporting bugs & requesting features

Open a [GitHub issue](../../issues). For bugs, include steps to reproduce, what
you expected, and what happened (a screenshot or the room link helps).
