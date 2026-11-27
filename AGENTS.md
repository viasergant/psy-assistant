# AGENTS.md — psy-assistant

Monorepo for a psychological assistance CRM: `backend/` (Spring Boot 3.4 / Java 21 / Maven) + `frontend/` (Angular 20 standalone, PrimeNG, Transloco). Full conventions live in `docs/features/AGENTS.md`; product scope in `requirements.md`. BMAD process artifacts (`_bmad/`, `_bmad-output/`, `context/`, `plan/`) are not source code.

## Deployment mode (read first)

The backend **fails fast at startup** (`DeploymentModeValidator`) unless one of the Spring profiles `solo`, `clinic` or `saas` is active. Always run with e.g. `-Dspring.profiles.active=solo,local`. The mode is exposed to the frontend as `SOLO | CLINIC | SAAS` via the public `GET /api/v1/meta`.

| | **solo** | **clinic** | **saas** |
|---|---|---|---|
| Purpose | One practitioner, self-hosted | One clinic with many staff, self-hosted | Many independent solo practitioners on one shared, hosted instance |
| Organizations | One (created on first boot) | One (created by setup) | Many — one per sign-up, type SOLO |
| Users per org | Exactly one owner holding all five roles | Many, with distinct roles (therapist, reception/admin, finance, supervisor, system admin) | One owner per org, all five roles |
| Bootstrap | First boot creates the user from `SOLO_USERNAME`/`SOLO_PASSWORD` (idempotent; `mustChangePassword`) via `SoloUserInitRunner` | One-time public `POST /api/v1/setup/admin` (`ClinicSetupController`) creates the admin | Public self-service `POST /api/v1/register` → email confirmation (`/register/confirm`, `/register/resend`) → account activated; optional Turnstile CAPTCHA (`CAPTCHA_ENABLED`, `CAPTCHA_SITE_KEY`, `CAPTCHA_SECRET_KEY`); `FRONTEND_BASE_URL` builds the confirmation link |
| Clinic-only features | 404 | Admin user management and caseload reports (`@Profile("clinic")`) | 404 |
| Therapist profile | Auto-provisioned for the owner; no therapist pickers in UI | Managed by admins | Auto-provisioned for the owner; no therapist pickers in UI |
| Tenant isolation | Single org, but code must still be org-scoped | Single org, but code must still be org-scoped | **Critical** — orgs share tables; see below |
| `GLOBAL_ADMIN` | n/a | n/a | Platform operator (user whose email equals `GLOBAL_ADMIN_USERNAME`) managing orgs/users/contacts via `/api/v1/global-admin/**` |

Rules of thumb:

- Mode-specific backend beans use `@Profile("solo" | "clinic" | "saas")`; do not branch on mode with `if` inside shared services.
- Anything that must work in every mode (including `/api/v1/meta`) has no `@Profile`.
- Frontend: `AppModeService` is the only caller of `/meta`. Gate routes with `modeGuard('CLINIC')` and template blocks with `*appIfMode`. `isSingleTherapistMode(mode)` is true for SOLO and SAAS.
- New behaviour must be considered for all three modes; state which modes a change affects in the PR/CHANGELOG entry and test them (profile-specific tests for `@Profile` beans).
- `backend/run.sh` = solo+local. `backend/debug.sh` is stale (no mode profile) — add the mode profile before using it. To try the others locally use `-Dspring-boot.run.profiles=clinic,local` or `saas,local`.

## Tenant isolation (CRITICAL)

- **A user must never see, count, aggregate or modify data of another organization.** This applies to every role (therapist, admin, finance, supervisor) and to every read path: lists, search, reports, exports, dashboards, timelines.
- Every tenant table has `org_id`; JPA entities get `@Filter(name = "orgFilter")` + an `orgId` field. The Hibernate filter is enabled from the JWT `orgId` claim via `TenantContext`.
- **The filter does NOT apply to native queries or `JdbcTemplate`.** Any `nativeQuery = true`, `JdbcTemplate` or `createNativeQuery` MUST include an explicit `org_id = ?` condition, taking the value from `TenantContext.require()` (fails fast if no org is bound). In Spring Data `@Query` use `:#{T(com.psyassistant.common.tenant.TenantContext).require()}`.
- Tables without `org_id` (e.g. `payments`) must be scoped through their parent (`invoice_id IN (SELECT id FROM invoices WHERE org_id = …)`).
- Reports, aggregates and `COUNT/SUM` queries are the most common leak — scope them too. Only global reference tables (`specialization`, `language`, `session_type`, `risk_flag_types`, `platform_contacts`) are shared.
- Never trust ids from the request alone: load the entity through an org-filtered repository first, or add `org_id` to the raw query.
- Every new or changed query touching tenant data needs a test proving two organizations never see each other's rows. Code reviews must reject raw SQL without an org condition.
- Only the `GLOBAL_ADMIN` endpoints (`/api/v1/global-admin/**`) may read across organizations, by design.

## Backend commands (run from `backend/`)

- Local DB: `docker compose up -d` (Postgres 16 on localhost:5432).
- Run app: `./mvnw spring-boot:run -Dspring-boot.run.profiles=solo,local`
- Connect to the DB with `psql` (e.g. to inspect data while debugging): host, port, database and user are the `local` profile defaults in `backend/src/main/resources/application-local.yml` — `192.168.10.146:5432`, database `psyassistant_local`, user `psyassistant`; the password is the `spring.datasource.password` value in that file (do not copy it into docs, commits or chat). Pass the password via the environment, not the command line, and run read-only queries unless told otherwise:
  `PGPASSWORD=<password from application-local.yml> psql -h 192.168.10.146 -U psyassistant -d psyassistant_local -c "SELECT …"`
  Remember tables are multi-tenant: filter by `org_id` when checking what a given user can see. Deployed (`prod`) databases use `DB_URL` / `DB_USERNAME` / `DB_PASSWORD` from the server environment — never query them without being asked.
- The `local` profile defaults `DB_URL` to `192.168.10.146:5432/psyassistant_local`. The `prod` profile requires `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` to be set explicitly — it has no defaults and will fail fast at startup if they are missing.
- Build + unit tests + Checkstyle: `./mvnw verify`; single test: `./mvnw test -Dtest=ClassName`
- Unit tests run on in-memory H2 with Flyway disabled (`src/test/resources/application.yml`) — no Postgres needed.
- The `local` profile seeds `admin@psyassistant.local` / `Admin1234!` plus a dev therapist via repeatable scripts in `db/local-seed/`.
- Swagger UI (local profile only): http://localhost:8080/swagger-ui.html · health: `/actuator/health`
- Schema changes = new Flyway migration `V<N>__description.sql` in `db/migration`. Never edit an applied migration; JPA `ddl-auto` is validate/none — Flyway owns the schema.
- Checkstyle runs in the `validate` phase and fails on errors: line length ≤ 120, no star imports, import order.
- Outside the local profile, `JWT_SECRET` and `SESSION_NOTES_ENCRYPTION_KEY` (base64-encoded 32 bytes) are required. Secrets go in `application-secrets.properties` (git-ignored) or env vars — never commit them.

## Frontend commands (run from `frontend/`)

- Node 22 (`nvm use`), then `npm install`, `npm start` → http://localhost:4200. The dev server proxies `/api` to localhost:8080 (`proxy.conf.json`) — the backend must be running for API calls.
- `npm run lint` · `npm test` (Karma; requires a local Chrome) · production build: `ng build --configuration production` → `dist/frontend/browser/`.
- i18n: never hardcode user-facing strings — use Transloco keys in `src/assets/i18n/*.json` and run `npm run validate:i18n` (4 checks) before committing.
- UI: **every new or changed screen must follow the common site styles.** Reuse shared classes and design tokens from `frontend/src/styles/` (see its README) instead of component-specific CSS: `.field` (`div.field > label` + control), `.btn-primary` / `.btn-secondary` / `.btn-danger`, `.badge`, `.field-checkbox`, tables, dialogs, and `var(--color-*)`, `var(--spacing-*)`, `var(--radius-*)` tokens — no hard-coded hex colours or px spacing for things a token covers. If a pattern is missing (e.g. tabs), add it to `frontend/src/styles/components/` and document it in the styles README rather than styling it inside one component. PrimeNG v20 is token-themed only (Aura preset); legacy theme CSS imports are forbidden.

## Integration tests (Python, run from repo root)

- `./scripts/integration-test.sh` — requires a **running backend** and a configured `.env` in `backend/tests/integration/` (copy from `.env.test`; admin credentials = the local seed above).
- Single test: `./scripts/integration-test.sh -k "test_name"`; single file: pass the filename. `external`-marked tests are skipped by default; `-n auto` for parallelism.
- **Integration tests are required.** Every new feature and every change to existing behaviour (new/changed endpoint, validation, permission, tenant scoping, status rule) must come with a new or updated Python integration test in `backend/tests/integration/` (happy path, validation errors, RBAC/401/403, and cross-organization isolation where tenant data is touched), plus the matching scenarios in `docs/test-scenarios.md`. Use the `clinic` / `solo` markers for mode-specific behaviour. A change without them is not done; if one genuinely cannot be added, say why in the PR/CHANGELOG entry.

## Conventions

- Every change gets an entry under `[Unreleased]` in the root `CHANGELOG.md`.
- Commit directly to `main` when asked to commit (no feature branch or PR), unless a `feature/PA-<n>-slug` branch is explicitly requested. Do not push unless asked.
- Jira: project PSY-ASSISTANT, tickets prefixed `PA-*`; feature branches are named `feature/PA-<n>-slug`. GitHub and Jira MCP servers are configured (`.mcp.json`, git-ignored).
- Never log client PII — opaque identifiers only (`docs/adr/001-observability.md`).
- Deploy: `./scripts/deploy.sh` (`--skip-tests`, `--frontend-only`, `--backend-only`); server provisioning and Caddy/systemd operations are documented in `backend/README.md`.

## Key references

- `docs/features/AGENTS.md` — full project guidelines (conventions, pitfalls)
- `backend/README.md`, `frontend/README.md` — app-specific setup and deployment
- `docs/specs/` — feature specifications · `docs/i18n-key-structure.md` — translation key layout
