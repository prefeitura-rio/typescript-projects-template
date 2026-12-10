# backend — Hono REST API Template

A minimal, production-ready starting point for a Node.js HTTP API using
Hono, TypeScript, and Vitest.

## Stack

| Tool                  | Purpose                                                                                             |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| **Hono**              | HTTP framework — standards-based and runtime-agnostic                                               |
| **@hono/node-server** | Node.js server adapter                                                                              |
| **tsup**              | Build: compiles TypeScript → CJS (via esbuild)                                                      |
| **tsx**               | Development: runs TypeScript directly, with file watching                                           |
| **Vitest**            | Test runner — uses Hono's `request()`, no real port needed                                          |
| **oxlint**            | Linting                                                                                             |
| **oxfmt**             | Formatting                                                                                          |
| **ast-grep**          | Structural linting (org-wide rules)                                                                 |
| **devenv**            | Reproducible development environment (Nix-based)                                                    |
| **git hooks**         | `ripsecrets` + `no-commit-to-branch` + format/lint/strlint (pre-commit) + typecheck/test (pre-push) |

## Project structure

```
src/
  index.ts          # Entry point: bootstrap and start the server
  app/
    server.ts       # Hono factory (createServer) — used by index & tests
  config/
    index.ts        # Read environment variables into a typed Config object
  domain/
    health.ts       # Pure domain types — no framework imports
  http/
    router.ts       # Register all routes with the Hono instance
    handler/        # One file per route handler
    middleware/     # Custom Hono middleware
  repository/       # Data access layer (database queries, external calls)
  service/          # Business logic that orchestrates domain + repository
tests/
  setup.ts          # Global Vitest setup (runs before each test file)
  config.test.ts    # Unit tests for loadConfig (PORT unset, empty, valid, invalid)
  health.test.ts    # Integration tests for the /health endpoint
  build.test.ts     # Builds with tsup and runs the file the start script points to
dist/               # Build output (git-ignored)
  index.cjs         # CJS bundle run by `pnpm start`
```

## Getting started

Copy this directory into a new, empty repository and run the bootstrap script:

```bash
cp -r typescript-projects-template/backend/. my-new-backend/
cd my-new-backend
bash scripts/bootstrap.sh
```

The script prompts for the project name, updates `package.json` and `devenv.nix`,
installs the development environment, and trusts the project automatically. Open
a **new terminal** after the script finishes.

### Start the development server

```bash
pnpm dev
# Starts the server with hot reload via tsx watch.
# Listening on http://localhost:8080
```

### Build and run the production bundle

```bash
pnpm run build   # tsup → dist/index.cjs
pnpm start       # node dist/index.cjs
```

### Run quality checks

```bash
devenv tasks run app:format           # oxfmt (auto-fix)
devenv tasks run app:format:check     # oxfmt --check
devenv tasks run app:lint             # oxlint --fix
devenv tasks run app:lint:check       # oxlint
devenv tasks run app:strlint           # ast-grep scan
devenv tasks run app:typecheck         # tsc --noEmit
devenv tasks run app:test              # Vitest (all tests)
pnpm test:coverage              # Vitest with coverage report (no devenv task)
```

## Environment variables

| Variable | Default | Description                |
| -------- | ------- | -------------------------- |
| `PORT`   | `8080`  | Port the server listens on |

`PORT` is read once at startup (`loadConfig` in `src/config/index.ts`):

- **Unset, empty or blank** (`PORT=` in a `.env` file or a manifest with an empty
  value): treated as unset, so the server listens on `8080`. An empty `PORT` never
  makes the operating system pick a random port.
- **A decimal integer from `1` to `65535`**: the server listens on that port.
  Surrounding whitespace is ignored (`PORT=" 3000 "` listens on `3000`).
- **Anything else** (`abc`, `0`, `70000`, `80.5`, `1e3`, `-1`): the server does not
  start. It writes `Invalid PORT "<value>": expected an integer between 1 and 65535`
  to stderr and exits with code `1`.

## Testing approach

Tests use Hono's `app.request()` — no real TCP socket is opened. This means
tests are fast, require no available ports, and work identically on any
developer machine and in CI.

The `createServer()` factory (in `src/app/server.ts`) is the key: it
configures and returns a Hono instance without starting a listener. Tests call
`createServer()` directly and use standard `Request` and `Response` objects.

The exception is `tests/build.test.ts`: it builds with tsup into a temporary
directory and starts the file the `start` script runs on a free port, so a
build that no longer matches `pnpm start` fails the tests. It also starts that
file with an invalid `PORT` and checks that it exits with code `1` and a message
that names `PORT`.

Environment parsing is tested without touching the process: `loadConfig` takes
the environment as an argument (`loadConfig({ PORT: '3000' })`) and defaults to
`process.env`.

## Git Hooks

devenv automatically installs hooks when the environment is activated:

| Hook                  | Stage      | Behaviour                                                          |
| --------------------- | ---------- | ------------------------------------------------------------------ |
| `ripsecrets`          | pre-commit | Scans for accidentally committed secrets                           |
| `no-commit-to-branch` | pre-commit | Blocks direct commits to `master` and `main`                       |
| `app-format`          | pre-commit | Checks formatting (oxfmt); auto-fixes and re-stages, blocks commit |
| `app-lint`            | pre-commit | Checks linting (oxlint); auto-fixes and re-stages, blocks commit   |
| `app-strlint`         | pre-commit | Structural lint (ast-grep); check-only, blocks commit              |
| `app-typecheck`       | pre-push   | Runs `tsc --noEmit`                                                |
| `app-test`            | pre-push   | Runs Vitest                                                        |

## CI/CD

GitHub Actions runs automatically on every push and pull request to `main`.
Two workflows ship with this template:

| Workflow            | Purpose                                                                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `quality-gate.yaml` | Formatting, linting, structural lint, type check, tests — via `prefeitura-rio/actions/quality-gate`                                            |
| `sast.yaml`         | Security scanning (opengrep, grype/SBOM, checkov, SonarQube) via the org reusable workflow `prefeitura-rio/actions/.github/workflows/sast.yml` |

### SAST required secrets

`sast.yaml` needs the following secrets and variables at the repository or
organization level:

| Name                 | Type     | Purpose                       |
| -------------------- | -------- | ----------------------------- |
| `SONAR_HOST_URL`     | Variable | SonarQube server URL          |
| `SONAR_TOKEN`        | Secret   | SonarQube access token        |
| `DD_TOKEN`           | Secret   | DefectDojo API token          |
| `TS_TAGS`            | Secret   | Tailscale tags for the runner |
| `TS_OAUTH_CLIENT_ID` | Secret   | Tailscale OAuth client ID     |
| `TS_OAUTH_SECRET`    | Secret   | Tailscale OAuth client secret |

Until these exist, the `sast` job will fail — configure them before enabling
the workflow.
