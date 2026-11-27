# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [Unreleased] — 2026-11-27

### Fixed (reload logs the user out over plain http on a LAN IP)

- Refresh-token cookie `Secure` flag is now configurable via `app.security.refresh-cookie.secure`
  (default `true`; `local` profile defaults to `false`, override with `REFRESH_COOKIE_SECURE`).
  Browsers drop `Secure` cookies on `http://<non-localhost>`, so the silent refresh on page reload failed.
  Affects all modes (solo, clinic, saas). Prod stays `Secure` unless explicitly overridden.

### Fixed (missing timeline label for client creation)

- Client detail "Back" link now goes to `/clients` (was `/leads`; key `clients.detail.backToClients`).
- Appointment edit dialog status options are translated (reuse `schedule.calendar.status.*`; new `schedule.appointment.edit.cancelledViaActionOnly`).
- Schedule page appointment menu: new "Start session" item moves a SCHEDULED/CONFIRMED appointment to IN_PROGRESS. Frontend-only; all modes.
- Added `timeline.eventSubtype.CLIENT_CREATED` to `en.json` and `uk.json`. Frontend-only; affects all modes.

### Fixed (client therapist assignment uses the therapist's user id consistently)

- `clients.assigned_therapist_id` references `users(id)`, but the Clients page filter and name column compared it with therapist profile ids, so filtering by therapist matched nothing and names showed as truncated ids. `TherapistProfileAdminDto` now exposes `userId`; the client list therapist filter and name lookup use it. The client detail page no longer uses `assignedTherapistId` as a profile id to enable booking (it is a user id). Affects `clinic` (the therapist filter is clinic-only); `solo` and `saas` are unaffected. Covered by `test_clients.py` and `test_therapist_profile.py`.

### Changed (Leads menu item hidden in saas)

- The "Leads" entry is no longer shown in the side navigation in `saas` mode (`NavItem.hiddenInModes` in `core/auth/permissions.config.ts`, applied in `ShellComponent.visibleNav`). Frontend only; `solo` and `clinic` are unchanged. The `/leads` route itself is not blocked. Covered by `shell.component.spec.ts`.

### Added (create a client directly, without a lead)

- New `POST /api/v1/clients` (`MANAGE_CLIENTS`) creates a client in the caller's organization without a lead (`ClientProfileService.createClient`, `CreateClientRequest`); an optional `assignedTherapistId` must belong to the same organization (422 otherwise). The Clients page has a "New client" button opening `create-client-dialog`; in `clinic` it offers a therapist picker, in `solo`/`saas` the single therapist is assigned automatically. The client-code helper moved to `ClientCodeGenerator`, shared with lead conversion. Affects `solo`, `clinic` and `saas`. Covered by `ClientProfileServiceTest`, `ClientControllerTest`, the dialog spec and `test_clients.py`.

### Changed (client profile follows the shared site styles)

- The client profile page now uses the shared `.field`, `.btn-secondary` and `.field-checkbox` classes and design tokens instead of its own copies and hard-coded colours. Added a shared, token-themed PrimeNG tabs style (`frontend/src/styles/components/_tabs.scss`, documented in the styles README). `AGENTS.md` now states that screens must follow the common site styles. Frontend only; affects `solo`, `clinic` and `saas` alike.

### Changed (client profile split into tabs)

- The client profile page now has four tabs: **Contact info** (profile form, referral link), **Tags**, **Activity** (notes, pre-conversion history, timeline, care plans, packages) and **Telegram**. The risk-flags panel stays above the tabs so it is always visible. Edit/Save in the toolbar still covers the whole profile form, including notes. Frontend only; affects `solo`, `clinic` and `saas` alike. Covered by `client-detail.component.spec.ts`.

### Added (Advanced mode on the client profile)

- The client profile has an "Advanced mode" checkbox in the top-right corner. Unchecked (default), it hides Preferred name, Pronouns, Secondary phone, the address fields and the Photo section; a field that already holds a value stays visible. The choice is remembered in the browser (`localStorage`). Frontend only; affects `solo`, `clinic` and `saas` alike. Covered by `client-detail.component.spec.ts`.

### Fixed (lead marked CONVERTED without a client)

- The lead edit dialog's "Move to status" dropdown offered `CONVERTED`, and `PATCH /api/v1/leads/{id}/status` accepted it, so a lead could become `CONVERTED` with no client record (missing from the client list). `CONVERTED` is now reachable only through `POST /leads/{id}/convert`; the status endpoint returns 422 for it and the dropdown no longer lists it. Affects `solo`, `clinic` and `saas`. Leads already stuck in this state need a data repair. `LeadServiceTest` covers the rejection.

### Changed (SaaS sign-ups no longer get SYSTEM_ADMINISTRATOR)

- Therapists who self-register in `saas` mode now receive therapist, reception/admin, finance and supervisor roles, but not `SYSTEM_ADMINISTRATOR`. Existing registered accounts keep their current roles. Affects `saas` only; `solo` (`SoloUserInitRunner`) and `clinic` (setup admin) are unchanged. `RegistrationServiceTest` asserts the role set.

### Changed (Default language is Ukrainian)

- Visitors who have not chosen a language (login, registration, contacts when signed out) now see Ukrainian instead of English; the browser language is no longer consulted. The default is no longer written to the `pa_locale` cookie, so only an explicit choice or a signed-in user's saved language persists; visitors who already have an `en` cookie keep English. Frontend only; all modes.

### Fixed (Contacts page lost the navigation)

- The account creation (`/auth/register`) and email confirmation pages also use the public layout (brand panel + Back link). `/contacts` no longer drops the layout. Signed-in users see it inside the app shell with the sidebar; anonymous visitors (from the login page) see it in a new public layout with the same dark brand panel as the login page and a Back link. The brand panel is extracted into a shared `AuthBrandPanelComponent` used by login and the public layout. New `anonymousMatch` route matcher + spec. Frontend only; all modes.

### Changed (Public Contacts page redesign)

- Public `/contacts` page now shows each phone, email and Telegram channel as a clickable card with an icon, hover state and a short subtitle; `@handle` Telegram entries link to `https://t.me/<handle>`. New i18n key `contacts.subtitle` (en, uk). Frontend only; applies to all modes.

### Changed (Global Admin tab order)

- Global Admin Settings tabs are now Users, Contacts, Risk Flag Types (Risk Flag Types last); `/global-admin` opens on Users. Frontend only; affects the `saas` mode (GLOBAL_ADMIN) UI.
- Global Admin Contacts form now uses the shared `.field` / `.field-hint` / `.error-msg` form styles (consistent inputs, spacing, focus and error states). Frontend only; no behaviour change.

### Changed (AGENTS.md — deployment modes documented)

- `AGENTS.md` now describes all three deployment modes (`solo`, `clinic`, `saas`): purpose, organizations/users, bootstrap flow, mode-gated features, `GLOBAL_ADMIN` role, plus rules for `@Profile` backend beans and frontend `modeGuard` / `*appIfMode`. Documentation only, no behaviour change.

### Added (Public Contacts page, configured by the global admin)

- New public `/contacts` page (phone, email, Telegram channels) reachable logged in and logged out; linked from the login page and the app sidebar.
- Global admin → new **Contacts** tab to edit the values (`GET/PUT /api/v1/global-admin/contacts`, `GLOBAL_ADMIN` only). Public read: `GET /api/v1/contacts`. Stored in the new global table `platform_contacts` (migration V93); Telegram entries are limited to `@handle` / `https://t.me/` links, max 10.

### Fixed (Paginator rows-per-page dropdown clipped)

- The rows-per-page dropdown in paginated tables was cut off by the table container (`overflow: hidden`). All paginated `p-table`s now render the dropdown overlay in `<body>` (`paginatorDropdownAppendTo="body"`).

### Added (Global admin — user presence and statistics)

- Global admin → Users: each user now shows a presence marker (**Online** / **Offline** / **Blocked**) with a "last seen" tooltip, and a summary strip shows total, online and blocked users across all organizations (refreshed every minute and after each suspend / reactivate / delete). Blocked = suspended by an admin or temporarily locked after failed logins; the marker shows which. Online = authenticated request within the last 5 minutes (`app.presence.online-window`).
- New `GET /api/v1/global-admin/users/stats`; the user list gains `presence`, `blockReason` and `lastSeenAt`. Activity is tracked in the new `users.last_seen_at` column (migration `V92`), written at most once per user per minute (`app.presence.write-interval`) from the existing per-request token check; a failed write never affects authentication.
- Tests: `UserActivityTrackerTest`, `UserPresenceQueriesIntegrationTest` (two organizations), extended service/controller/validator tests, frontend specs, integration tests, scenarios GADM-011 – GADM-013.

### Added (Global admin — suspend and remove users)

- Global admin → Users list now has per-row actions: **Suspend / Reactivate** and **Delete** (with confirmation). New endpoints `POST|DELETE /api/v1/global-admin/users/{id}/suspension` and `DELETE /api/v1/global-admin/users/{id}`. Suspending sets the user inactive, revokes their refresh tokens and writes `USER_DEACTIVATED` / `USER_REACTIVATED` audit entries; delete writes `USER_DELETED`.
- Delete is only possible for users with no related records; otherwise the API returns 409 `USER_HAS_HISTORY` and the UI suggests suspending. The caller's own account and the configured global-admin account cannot be suspended or deleted.
- Access tokens of suspended or deleted users are now rejected immediately (new `ActiveUserJwtValidator`, one primary-key lookup of `active` per request), instead of staying valid until they expire. This also applies to deactivation through the system-admin user screen.
- Tests: `GlobalAdminUserServiceTest`, `GlobalAdminUserControllerTest`, `ActiveUserJwtValidatorTest`, frontend list/service specs, integration tests, scenarios GADM-006 – GADM-010.

### Changed (Client rejection via Telegram)

- When a client declines a session from the Telegram bot, the session is no longer cancelled and removed from the calendar. It gets the new status `CLIENT_REJECTED`, stays on the board highlighted in pink (badge "Rejected by client" / "Відхилено клієнтом") and the therapist is notified in Telegram. Its time slot no longer blocks new bookings, its pending reminders are dropped, and it is excluded from utilization and caseload counts but counted as a cancellation in the no-show/cancellation report. The therapist can then cancel or reschedule it as usual. Migration `V91` extends the status check constraint. The late/on-time distinction is now only shown in the therapist's notice, not stored.
- Added `ClientRejectionIntegrationTest` (Spring Boot on H2, Telegram API mocked): a client rejecting a session late or in good time keeps it as `CLIENT_REJECTED`, still visible to the calendar query, with the matching therapist notice, and a link from another organization cannot touch it.

### Fixed
- Solo/SaaS owners now get a linked therapist profile at registration and first boot (migration V90 backfills existing ones), restoring the "Book appointment" button and the `therapistProfileId` JWT claim.

### Fixed (Prod startup)

- Backend failed to start with `Schema-validation: wrong column type ... chat_id_hash` (every login failed). Migrations `V88` and `V89` convert `chat_id_hash` in `therapist_notification_settings` and `client_telegram_link`, and `token_hash` in `telegram_link_token`, from `CHAR(64)` to `VARCHAR(64)` to match the entity mapping.

### Added (Client Telegram link)

- A therapist can now invite a client to the Telegram bot: `POST /api/v1/clients/{id}/telegram/link?language=en|uk` returns a one-time `https://t.me/<bot>?start=<token>` link, `GET` reports whether the client is linked, and `DELETE` unlinks. When the client presses Start, the bot binds that private chat to the client stored on the token (never to an id typed by the client). The client can send `/stop` to disconnect. Migration `V85` adds `client_telegram_link` (encrypted chat id, unique chat hash, `org_id`) and lets `telegram_link_token` belong to a client. A chat can belong to only one therapist or client, and access reuses the client-profile checks (org filter and assigned-therapist rule). 

### Changed (Separate client bot)

- Clients now talk to their **own Telegram bot** with its own token, separate from the therapist bot. Configure it with `TELEGRAM_CLIENT_BOT_TOKEN`, `TELEGRAM_CLIENT_BOT_USERNAME` and, in webhook mode, `TELEGRAM_CLIENT_WEBHOOK_URL` / `TELEGRAM_CLIENT_WEBHOOK_SECRET` (webhook endpoint `/api/v1/telegram/client-webhook`, secret must differ from the therapist bot's). Without a client bot token the client bot stays idle, invites return 503 and the client page shows "not configured".
- Each bot has its own handler, long-polling offset (migration `V87` adds a second `telegram_poll_state` row) and webhook, and each rejects the other audience's invite tokens. Client reminders and replies are sent only through the client bot; the therapist notice about a client cancellation still goes through the therapist bot. A person may now be a therapist on one bot and a client on the other.
- `spring.task.scheduling.pool.size` is 4, so two long-polling bots do not starve the outbox and schedulers.

### Added (Client session reminders and self-service cancellation)

- Linked clients now get a Telegram reminder before each upcoming session (`notifications.telegram.client-reminder-minutes`, default 1440 = 24 h), shown in the time zone given when the invite was created (`POST /api/v1/clients/{id}/telegram/link?timezone=Europe/Kyiv`). The reminder has a **Cancel session** button; pressing it asks for confirmation (with a late-cancellation warning), and confirming cancels the session through `AppointmentService`. The therapist gets a Telegram notice when they are linked, and the client's other pending reminders for that session are dropped.
- Cancellations closer than `notifications.telegram.late-cancellation-hours` (default 24) to the start are recorded as `LATE_CANCELLATION`, otherwise `CLIENT_INITIATED`. Because `appointment.cancelled_by` and the audit trail reference a user, the action is recorded under the session's therapist with the actor name "Client (Telegram)".
- Only the client, organization and appointment stored in the link and the database are trusted, never the button payload; sessions of another client or organization, and sessions that are cancelled or already started, cannot be cancelled. Reminders for sessions that stop being upcoming are dropped at send time.
- Frontend: the client detail page has a **Telegram** section to create an invite link (client language and the therapist's browser time zone are sent along), copy it, see whether the client is connected, and disconnect.
- Migration `V86` adds `timezone` to links and tokens, and lets `telegram_delivery_log` rows address a client (`client_id`, `appointment_id`). The bot now also subscribes to `callback_query` updates; in webhook mode the webhook is re-registered on startup.

### Fixed (Client timeline)

- The client timeline no longer shows appointment notes. They were returned as raw `enc:k1:…` ciphertext because the timeline view bypassed field decryption. Migration `V84` recreates `client_activity_timeline` without the `notes` key, and the timeline UI no longer renders it.

### Fixed (Therapist availability)

- `GET /api/v1/therapists/{id}/availability` now removes 30-minute slots that overlap a non-cancelled appointment, instead of listing every scheduled slot as free. This is the groundwork for letting clients pick a new slot from a Telegram bot.

### Changed (Telegram settings)

- The Telegram timezone now defaults to the browser's timezone whenever the stored value is still the UTC default, and it is saved automatically once the chat is linked, so digests fire in local time without a manual save.

### Fixed (Reports navigation)

- The Reports menu opened the Clients page in solo mode, because `/reports` redirected to the clinic-only caseload report. It now redirects to the first report available for the current mode and role, and the menu item is hidden for solo-mode therapists (no reports are available to them).

### Fixed (Telegram settings)

- Saving Telegram notification settings with a reminder lead time below 5 minutes failed with a generic error (the API enforces 5–1440). The form now validates the range client-side and shows a specific message

### Changed (local seed)

- `R__seed_personal_therapist.sql` now also grants `RECEPTION_ADMIN_STAFF` and `FINANCE` to the dev account, so Leads and Billing appear in the menu (local profile only)

### Added (change password)

- **Self-service password change** — `POST /api/v1/users/me/password` (`currentPassword`, `newPassword`) for any signed-in user. Verifies the current password, enforces the configured password policy and rejects reuse of the current password. All refresh tokens are revoked and a fresh token pair is returned, so the calling session stays signed in; other devices are signed out when their access token expires (up to 60 minutes — access tokens are stateless)
- **Brute-force protection** — wrong current passwords count towards the normal login lockout (5 attempts, 30 minutes); a locked account gets `423 ACCOUNT_LOCKED`. Rejections use 400/423 with codes `INVALID_CURRENT_PASSWORD`, `SAME_PASSWORD`, `ACCOUNT_LOCKED` instead of 401, so the frontend does not trigger a token refresh
- **Audit and notification** — `PASSWORD_CHANGED` audit event (`self-service`) and a best-effort confirmation email (`email.subject.password.changed`, en/uk)
- **Settings → Change password** section (en/uk)


### Added (Telegram notifications)

- **Telegram digest and reminders for therapists** — one platform bot sends each therapist a daily schedule (at their local time, on chosen weekdays) and a reminder N minutes before every session. Messages contain only time, session type and the opaque client code; client first names are an opt-in per therapist
- **Safe account linking** — Settings → "Connect Telegram" creates a single-use, 10-minute deep link (`t.me/<bot>?start=<token>`, only the SHA-256 hash is stored). The bot binds the chat to exactly the user that issued the token; group chats are refused and one chat can belong to only one user. The chat id is encrypted at rest and never exposed by the API
- **Webhook or long polling** — `notifications.telegram.mode` (`webhook` verifies `X-Telegram-Bot-Api-Secret-Token`; `polling` uses `getUpdates` with a DB-locked offset so only one instance polls). Configured with `TELEGRAM_ENABLED`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_MODE`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_WEBHOOK_URL`
- **Outbox delivery** — `telegram_delivery_log` with unique dedup keys (no double sends across restarts/instances), SKIP LOCKED claiming, backoff, Telegram `retry_after` support, auto-unlink when the user blocks the bot (Flyway `V83`)
- **API** `GET/PUT /api/v1/telegram/settings`, `POST/DELETE /api/v1/telegram/link`, `POST /api/v1/telegram/test` (therapist / system administrator, always scoped to the caller); Telegram settings section on the Settings page (en/uk)

### Security (tenant isolation)

- **Hibernate `orgFilter` was never active** — `TenantHibernateJpaDialect` was registered as a plain `JpaDialect` bean, which Spring Boot ignores, so every JPA query (clients, leads, appointments, …) returned all organisations' rows. The dialect is now installed on the entity manager factory (`TenantConfig`); `TenantFilterIntegrationTest` proves two organisations no longer see each other's rows
- **Raw SQL is now scoped to the caller's organisation** — native/JDBC queries bypass the Hibernate `orgFilter`, so they leaked data across organisations. Added `org_id` conditions to client search, revenue / no-show / client-retention / lead-conversion / therapist-utilization reports, caseload list and snapshots, appointment conflict checks, bulk series cancel and the finance dashboard summary
- **`TenantContext.require()`** — raw-SQL callers fail fast if no organisation is bound instead of returning unscoped data

### Added (global admin)

- **Users tab in Global Admin** — read-only, paginated list of all registered users across all organisations (email, name, roles, organisation, status, created) with role/status/search filters and sorting; frontend route `/global-admin/users`
- **`GET /api/v1/global-admin/users`** — `GLOBAL_ADMIN` authority only, available in every deployment mode; `UserSpecification.withFilters` gained an optional email/name `search`

### Security (database encryption)

- **Field-level encryption of clinical free text** (AES-256-GCM): client/lead `notes`, referral notes, risk-flag notes, care plan descriptions and goal progress notes, outcome measure notes, session-record notes, attendance/appointment notes, and the old/new values copied into client-profile, care-plan and appointment audit tables. Name, email, phone and DOB stay plaintext so client search is unchanged.
- **Versioned keys:** ciphertext is now `enc:<keyId>:...`; `k1` is the existing `SESSION_NOTES_ENCRYPTION_KEY`, more keys via `app.encryption.keys.<id>` + `app.encryption.active-key-id`. Legacy session-note ciphertext remains readable.
- **`EncryptionBackfillRunner`** (`app.encryption.backfill.enabled=true`, run once): encrypts existing plaintext rows, upgrades legacy ciphertext and re-encrypts rows to the active key (key rotation). Idempotent.
- **Postgres TLS** in the `prod` profile via `DB_SSLMODE` (default `require`) / `DB_SSLROOTCERT`.
- ADR `docs/adr/002-encryption-at-rest.md`.

### Added (contact methods)

- **`MESSENGER` contact method type** for leads and clients — new option in the create/edit/convert lead dialogs (en/uk), accepted by the API (`EMAIL|PHONE|MESSENGER`); Flyway V82 widens the `lead_contact_methods` and `client_contact_methods` type CHECK constraints.

### Removed

- **Service catalog `category`** — dropped the free-text category field (nothing read it besides the detail view and the duplicate check) from the entity, API (`category` removed from create/update/list/detail), UI and translations. Flyway V81 drops the column and replaces the `(org_id, name, category)` unique constraint with `(org_id, name)`; services that shared a name across categories are renamed to `<name> (<category>)` first so the migration cannot fail.

### Changed

- **BREAKING (saas): `POST /api/v1/register` now requires email confirmation** — returns `202 Accepted` with no body and no tokens. The owner `User` is created inactive with `email_verified=false`; a single-use link (24 h) is emailed via the existing outbox. Registering an already-used address returns the identical `202` and emails the existing owner instead (no account enumeration).

### Added

- **Email confirmation for saas registration** — `POST /api/v1/register/confirm` (activates the account) and `POST /api/v1/register/resend` (rate-limited, 3/h per address and per IP). Login returns `EMAIL_NOT_VERIFIED` for correct credentials on an unconfirmed account. Flyway V79 adds `users.email_verified` (existing users stay verified) and `one_time_tokens`.
- **Generic `OneTimeTokenService`** (`auth.token`) — 256-bit random tokens stored as SHA-256 hashes, single-use, purpose-bound; reusable for future flows such as password reset.
- **CAPTCHA on public registration** — `CaptchaVerifier` port with Cloudflare Turnstile implementation, enabled via `CAPTCHA_ENABLED`, `CAPTCHA_SITE_KEY`, `CAPTCHA_SECRET_KEY`; site key exposed through `GET /api/v1/meta`.
- **`UnverifiedRegistrationCleanupJob`** — daily purge of registrations unconfirmed after 7 days (user, tokens and empty organization).
- **Frontend**: `/auth/register` (with "check your email" + resend state) and `/auth/confirm-email` pages, saas-only; register link on the login page; en/uk translations.

### Fixed

- **`UserManagementService` missing `orgId` on new users** — `createUser` and `createUserWithTemporaryPassword` now call `user.setOrgId(TenantContext.get())` before the INSERT, fixing a NOT NULL constraint violation that caused every therapist-creation call to return HTTP 500 in multi-tenant (saas/clinic) deployments.

### Added

- **`Organization` entity + multi-tenancy foundation** — introduces an `Organization` table as the root tenant boundary. All 25 core domain tables (`users`, `clients`, `leads`, `therapist_profile`, `appointments`, `session_record`, `session_note`, `care_plan`, `invoices`, `prepaid_package_*`, `service_catalog*`, `discount_rules`, `caseload_snapshot`, `client_risk_flags`, `follow_up_tasks`, `therapist_*schedule/leave`, `notification_templates`, `outcome_measure_definition`, `note_template`) receive an `org_id FK NOT NULL` column via Flyway V76–V78.
- **Row-level isolation via Hibernate `@Filter`** — a single `orgFilter` declared in `package-info.java` and applied to each org-scoped entity class; activated at transaction-begin time by `TenantHibernateJpaDialect` (extends `HibernateJpaDialect`) reading from a request-scoped `TenantContext` ThreadLocal populated by `TenantInterceptor`.
- **`orgId` JWT claim** — `TokenService.buildAccessToken()` now includes the authenticated user's organization UUID in the JWT, enabling the interceptor to scope all subsequent queries automatically.
- **`saas` deployment profile** — third deployment mode accepted by `DeploymentModeValidator`; enables `GET /api/v1/meta` mode=SAAS and activates the registration controller.
- **`POST /api/v1/register`** (`@Profile("saas")`) — public self-service registration endpoint. Creates one `Organization` (type SOLO) + one `User` (all five roles) in a single transaction and immediately returns a JWT + refresh token so the caller is logged in without a separate login step.
- **`AuthService.issueTokensForUser(User)`** — new package-level method used by registration to build a token pair for an already-persisted user without re-validating credentials.
- **`UserRepository.existsByEmailAndOrgId`** — org-scoped email uniqueness check for use in clinic user management (global uniqueness enforced at registration time, org-scoped uniqueness available for admin-created users).
- **Org-scoped unique constraints** — V78 replaces four global unique constraints (`users.email`, `therapist_profile.email`, `service_catalog(name,category)`, `prepaid_package_definition.name`) with org-scoped composite variants and updates the matching `@Table` annotations.
- **Bootstrap creates Organization** — `SoloUserInitRunner` and `ClinicSetupController` now create an `Organization` row before the first user, keeping solo/clinic single-org deployments fully functional with the new schema.

---

## [Unreleased] — 2026-05-27

### Added

- **Solo/Clinic deployment mode** — the application now requires an explicit Spring Boot profile at startup (`--spring.profiles.active=solo` or `clinic`). Starting without a declared mode fails fast with a descriptive error.
- **`GET /api/v1/meta`** — unauthenticated endpoint returning the active deployment mode (`SOLO`/`CLINIC`) and application version; consumed by the Angular frontend on boot.
- **Solo first-boot user creation (`SoloUserInitRunner`)** — on first boot in solo mode the system auto-creates one user account from `SOLO_USERNAME`/`SOLO_PASSWORD` environment variables with all five roles and `mustChangePassword=true`. Subsequent boots are idempotent.
- **Clinic first-boot admin endpoint (`POST /api/v1/setup/admin`)** — available in clinic mode only; allows creation of the initial administrator account before any users exist. Returns HTTP 201 with a `Location` header; returns HTTP 409 once setup is complete. The count-and-save is transactional to prevent race conditions.
- **Local dev admin seed (`R__seed_admin_user.sql`)** — Flyway repeatable script in `db/local-seed/` that inserts `admin@psyassistant.local` / `Admin1234!` using the current `user_roles` junction-table schema; idempotent via `ON CONFLICT DO NOTHING`.
- **Angular `AppModeService`** — singleton service that fetches `GET /api/v1/meta` during app initialisation and exposes the deployment mode as a `BehaviorSubject`; errors are swallowed so a backend outage does not block the app from loading.
- **`*appIfMode` structural directive** — shows or hides any element based on the current deployment mode; reactive to mode changes via Angular signals.
- **`modeGuard(requiredMode)`** — functional route guard factory that redirects to `/` when the active deployment mode does not match the required mode.

### Changed

- `AdminUserController` and `CaseloadController` are now registered only in clinic mode (`@Profile("clinic")`); requesting those endpoints in solo mode returns HTTP 404.
- The `admin` route in the Angular frontend requires clinic mode; solo-mode users are redirected to `/` by the mode guard.
- The `caseload` and `therapist-utilization` report routes require clinic mode; solo-mode users are redirected to `/`.
- The shell navigation sidebar hides the Admin entry in solo mode using a reactive `clinicOnly` computed filter on `visibleNav`.
- `application-solo.yml` and `application-clinic.yml` profile stubs added; `application-local.yml` `flyway.locations` already included `db/local-seed` (no change required).

### Fixed

- **Proactive `org_id` sweep — 9 remaining entities** — Added `setOrgId()` setters and `TenantContext.get()` calls for: `TherapistProfile` (create + clinic-register paths in `TherapistProfileService`), `TherapistRecurringSchedule` + `TherapistScheduleOverride` (3 sites in `TherapistScheduleService`), `TherapistLeave` (`TherapistLeaveService`), `FollowUpTask` (`NoShowFollowUpService`), `ServiceCatalogTherapistOverride` (`ServiceCatalogService`). Added `setOrgId()` setters (no current creation site) to `OutcomeMeasureDefinition` and `NoteTemplate`. Fixed `CaseloadSnapshotJob` raw-JDBC upsert to select and pass `org_id` from `therapist_profile` into the `caseload_snapshot` INSERT.
- **`client_risk_flags.org_id` null on flag creation** — `RiskFlagService.createFlag` now sets `orgId` from `TenantContext` before persisting. Added `setOrgId()` to `ClientRiskFlag`.
- **`prepaid_package_instance.org_id` null on package sale** — `PackageService.sellPackage` now sets `orgId` from `TenantContext` before persisting. Added `setOrgId()` to `PrepaidPackageInstance`.
- **`care_plan.org_id` null on creation** — `CarePlanService.create` now sets `orgId` from `TenantContext` before persisting. Added `setOrgId()` to `CarePlan`.
- **`service_catalog_price_history.org_id` null on creation** — `ServiceCatalogService` now sets `orgId` from `TenantContext` on both `ServiceCatalogPriceHistory` construction sites (`createService` and `updateDefaultPrice`). Added `setOrgId()` to `ServiceCatalogPriceHistory`.
- **`notification_templates.org_id` null on template creation** — `NotificationTemplateService.createTemplate` now sets `orgId` from `TenantContext` before persisting. Added `setOrgId()` to `NotificationTemplate`.
- **`GET/POST /api/v1/billing/discounts` returned 404** — the discount rules REST layer was missing entirely. Added `DiscountRuleService` and `DiscountRuleController` implementing `GET` (list all / filter by `clientId` or `serviceCatalogId`), `POST` (create), and `PATCH /{id}/status` (toggle active). Added `MANAGE_DISCOUNTS` permission to `Permission` enum, assigned to `FINANCE` and `SYSTEM_ADMINISTRATOR` roles. Added `setOrgId()` to `DiscountRule`; service sets it from `TenantContext` on creation.
- **`service_catalog.org_id` null on creation** — `ServiceCatalogService.createService` now sets `orgId` from `TenantContext` before persisting. Added `setOrgId()` setter to `ServiceCatalog`.
- **`prepaid_package_definition.org_id` null on creation** — `PackageService.createDefinition` now sets `orgId` from `TenantContext` before persisting. Added `setOrgId()` setter to `PrepaidPackageDefinition`.
- **`invoices.org_id` null on all invoice creation paths** — `InvoiceService` now calls `invoice.setOrgId(TenantContext.get())` on all four creation sites: auto-generated from session completion, generated from session, manual, and package. Added `setOrgId()` setter to `Invoice`.
- **`session_note.org_id` null on note creation** — `SessionNoteService.createNote` now sets `orgId` from `TenantContext` before persisting, fixing a `NOT NULL` constraint violation on `POST /api/sessions/{id}/notes`.
- **`session_record.org_id` null on appointment status change** — `SessionRecordService.createSessionIfNotExists` and `startSessionFromAppointment` now set `orgId` from the loaded `Appointment` entity before persisting the new `SessionRecord`. Previously the field was left null, causing a `NOT NULL` constraint violation when marking an appointment `IN_PROGRESS` or `COMPLETED`.
- `RbacIntegrationTest` and `PsyAssistantApplicationTest` updated to activate the `clinic` profile, preventing false 404s on clinic-only endpoints that previously masked 403 assertions.

---

## [Unreleased] — 2026-05-22

### Added

- **Service catalog item selector in appointment booking dialog** — an optional "Service" dropdown appears after a session type is chosen and shows only active catalog items that match that session type. Selecting a service pre-fills the duration field from the catalog item's configured `durationMin`.
- **DB migration V69** — adds nullable `service_catalog_item_id` FK column to both `appointment` and `session_record` tables, referencing `service_catalog`.
- **Deterministic invoice pricing** — when a booking includes a specific service catalog item, the auto-generated invoice on session completion uses that item's price (including therapist-specific override if present) rather than picking the first active match by session type. Backward-compatible: appointments without a service selection fall through to the existing pricing chain.
- **Attended checkbox for individual session records** — therapists can mark a session as attended directly from the session list view; translations updated for both English and Ukrainian.
- **Settings feature** — new `/settings` route with language selection, enabling users to switch between English and Ukrainian UI.

### Changed

- All form `<select>` elements replaced with PrimeNG `p-select` for consistent look, keyboard navigation, and accessible dropdown behaviour.
- Tables across the Leads, Clients, and other list views migrated to PrimeNG `p-table` with built-in pagination, sortable columns, and uniform row styling.
- PrimeNG select and multiselect components now share consistent background, border colour, and focus ring variables from the design-system tokens.
- Button component extended with an `outlined` variant for secondary actions.
- Session completion dialogs enriched with a dedicated clinical notes section; notes load and display inline without a separate dialog step.
- User management dialogs now trim whitespace from all text inputs before validation and submission.
- Comprehensive English and Ukrainian translations added for all previously untranslated screen labels, placeholders, validation messages, and ARIA strings.

### Fixed

- User seed script updated to insert roles via the `user_roles` junction table instead of the deprecated `users.role` column (V68 multi-role migration compatibility).

---

## [2026-05-13]

### Added

- **Risk flag subsystem** — full backend and frontend implementation of structured, role-protected risk flag indicators on client profiles (PA-27).
- **DB migration V67** — three new tables: `risk_flag_types` (configurable flag types with soft-delete), `client_risk_flags` (per-client flags with status, clinical note, review date, resolve workflow), and `risk_flag_audit_log` (append-only audit trail with no FK on `flag_id`, matching the `care_plan_audit` pattern).
- **Five seed risk flag types**: Self-Harm Risk, Crisis History, Safeguarding Concern, Domestic Abuse Concern, Suicidal Ideation.
- **Four new permissions**: `MANAGE_RISK_FLAGS`, `READ_RISK_FLAGS`, `READ_RISK_FLAG_NOTES`, `MANAGE_RISK_FLAG_TYPES` — propagate automatically to JWTs via existing `TokenService`.
- **`RiskFlagService`** — create, resolve, list (active and all) with THERAPIST assignment enforcement, clinical note stripping for callers lacking `READ_RISK_FLAG_NOTES`, and N+1-safe batch flag type name resolution.
- **`RiskFlagTypeService`** — list active types (all authenticated staff), full admin CRUD with deterministic `displayOrder`-sorted listing.
- **REST endpoints** under `/api/v1/clients/{clientId}/risk-flags` (4 endpoints) and `/api/v1/risk-flag-types` + `/api/v1/admin/risk-flag-types` (4 endpoints).
- **`AppointmentResponse`** extended with `activeRiskFlagTypes: List<String>` — populated only on single-appointment GET (detail view), not on list endpoints.
- **`AppointmentMapper`** split into `toDetailResponse()` (enriched, batch-safe) and `toResponse()` (slim, `List.of()`) to avoid N+1 on calendar/list views.
- **Frontend risk flag feature module** at `features/clients/components/risk-flags/` — `RiskFlagsPanelComponent`, `RiskFlagFormDialogComponent`, `RiskFlagResolveDialogComponent` with reactive forms, role-gated clinical note display, and red chip indicators.
- **Risk flag panel** integrated into `ClientDetailComponent` with `MANAGE_RISK_FLAGS` and `READ_RISK_FLAG_NOTES` permission guards using JWT decode (consistent with `CarePlanListComponent`).
- **Risk flag chips on appointment detail panel** — red chip row (`#FEE2E2` / `#991B1B`) displayed when `activeRiskFlagTypes` is non-empty.
- **Admin risk flag type management** at `features/admin/risk-flag-types/` — list table with deactivate action and create dialog; routed under `admin/risk-flag-types`.
- **i18n keys** for risk flags panel, appointment chips, and admin panel in `en.json` and `uk.json`.

### Changed

- `RolePermissions`: THERAPIST and SUPERVISOR now hold `MANAGE_RISK_FLAGS`, `READ_RISK_FLAGS`, `READ_RISK_FLAG_NOTES`; RECEPTION_ADMIN_STAFF holds `READ_RISK_FLAGS`; SYSTEM_ADMINISTRATOR holds all four new permissions.
- `AppointmentController.getAppointment()` (GET-by-ID) now calls `appointmentMapper.toDetailResponse()` to include active risk flag types in the single-appointment response; list endpoints remain on `toResponse()` (no change in behaviour).
- Admin layout nav updated with a "Risk Flag Types" tab.

### Fixed

- Resolved N+1 query in risk flag service (flag type name resolution now uses a single `findAllById` batch call per request).
- Resolved N+1 query in appointment mapper (risk flag enrichment is skipped entirely on list/calendar endpoints).
- `actorName` in audit log now stores human-readable display name (fullName → email → UUID fallback) instead of raw JWT subject UUID.
