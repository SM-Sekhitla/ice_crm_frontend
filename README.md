# ICE CRM frontend

React + TypeScript CRM for Industrial Computing Engineering, connected to the FastAPI/PostgreSQL backend in `../crm_backend`. Products, contacts, relationships, leads, clients, follow-ups, campaigns, signatures, senders, users and activity come from the server. There are no seeded business records, demo accounts, local database, or fallback datasets.

## Run the connected application

Configure and start the backend first; see [backend setup](../crm_backend/README.md). It needs PostgreSQL, a unique `SECRET_KEY`, migrations, and an initial administrator:

```sh
cd ../crm_backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Configure SECRET_KEY and DATABASE_URL in .env, and create the PostgreSQL database.
alembic upgrade head
# Set DEFAULT_PLATFORM_ADMIN_EMAIL and DEFAULT_PLATFORM_ADMIN_PASSWORD in .env.
uvicorn app.main:app --reload --host 127.0.0.1 --port 5002
```

In another terminal:

```sh
cd crm_frontend
npm install
cp .env.example .env
npm run dev
```

Vite proxies `/api` to `http://127.0.0.1:5002`. On API startup, the configured DEFAULT_PLATFORM_ADMIN_EMAIL is created as Super Admin using DEFAULT_PLATFORM_ADMIN_PASSWORD (12–128 characters), if that email does not exist. Sign in with that account; existing passwords are never reset and no demo credentials are supplied. A fresh server starts with no products or contacts. Create products, add staff and assign products under User management, then create/import contacts.

For deployments, set `VITE_API_URL` to the full API URL ending in `/api/v1` before building, or route `/api` to FastAPI through your web proxy. Set backend `CORS_ORIGINS` and `ALLOWED_HOSTS` for your deployment. Vite's development proxy is not part of the production build.

Frontend configuration is read from `.env` (or mode-specific Vite env files), not `.env.example`. Restart the dev server after editing environment files. `FRONTEND_PORT` sets the dev/preview port with strict port matching. `VITE_API_URL` sets the browser API path. `VITE_API_TARGET` sets the development proxy's backend address; `BACKEND_TARGET` is a fallback for a container address. Explicit process environment proxy settings override values from the local file. For host-side development use `http://localhost:5002`; the hostname `backend` only works in a Docker network where that service exists. `VITE_ALLOWED_HOSTS` accepts a comma-separated hostname list or a JSON array. `VITE_FRONTEND_BASE_URL` and `VITE_GIT_VERSION` are reserved metadata and currently do not affect application behavior.
Never put credentials or provider secrets in `VITE_` settings.

## Authentication and persistence

The login form posts credentials to FastAPI. Access tokens stay in memory; the tab's rotating refresh token is kept in `sessionStorage` to restore a session after reload. Concurrent expired requests share one refresh operation. Logout revokes server sessions and clears credentials and query data. Password changes and administrator account changes revoke sessions. Invalid/expired sessions return to sign-in; server outages show an error with retry rather than fabricated data.

Every signed-in user sees all contacts, leads and clients across owners and product assignments. Related products, follow-ups, history and public owner names are available for display. Write permissions remain ownership-based for BDOs, while Super Admins retain administration and deletion controls. Campaign and email settings keep their separate access rules. Frontend role checks improve the interface; the backend enforces authorization.

CRM records are stored only in PostgreSQL. TanStack Query caches the current server workspace in memory and refreshes it every 15 seconds while active. Browser storage contains only the tab's refresh token and personal UI preferences such as sidebar state, saved filters and recent searches. The old browser demo database, legacy session, and legacy search data are removed on application startup; old CRM demo records are never migrated into PostgreSQL.

## Connected workflows

- Product creation/editing, archival, and protected deletion.
- Contact creation/editing, CSV import, tags, notes, export, confirmed deletion and saved filters.
- Per-product relationships, owner reassignment, lead stages and client conversion with retained history.
- Follow-up creation, editing, completion and reopening.
- Staff invitations by email, one-time password setup, roles and product assignments under User management.
- Sender creation/editing under Email configurations. Verification means the administrator has authorised the address with the configured provider; credentials stay on the server.
- HTML/HTM signature import, safe inline formatting, image replacement/omission, preview, server storage and deletion protection.
- Campaign drafts, saved audiences, personalised previews, duplication, scheduling, cancellation, recipient logs and processing analytics.
- Dashboard, tables, search, charts and CSV exports derived from actual server records.
- Account password change and server-backed logout.

The frontend uses a shared CRM `GET /api/v1/workspace` snapshot with separately scoped campaign and administration data to preserve the existing collection-based screens. Contact and campaign changes use dedicated API routes. IDs and ownership come from the backend; the client never impersonates a supplied user ID. Mutations invalidate the server workspace query. As data grows, individual list queries can replace the snapshot using the backend's paginated routes.

## Campaign delivery

The development runner `python3 run_backend.py` now starts both API and mail worker in one terminal. Ctrl+C stops both. If you start the API manually with Uvicorn instead, start the worker separately:

```sh
cd ../crm_backend
source .venv/bin/activate
python -m app.services.worker
```

Set backend `EMAIL_PROVIDER=smtp` or `EMAIL_PROVIDER=brevo` and add an authorised sender under Email configurations. At launch, the frontend displays **Send email via SMTP/BREVO** or **Server simulation — no email sent**. Real sends require `EMAIL_DELIVERY_ENABLED=true` and valid credentials for the selected provider. The API rejects real sending when disabled; it never silently substitutes a simulation. Restart both API and worker after changing the backend provider.

For Brevo, configure `BREVO_API_KEY`, `BREVO_FROM_EMAIL`, and `BREVO_FROM_NAME` in the backend `.env`. Campaigns can use any CRM sender authorised in your Brevo account and assigned to the product/user. BREVO_FROM_EMAIL and BREVO_FROM_NAME are the defaults for invitation emails. No API key is sent to the browser. See [backend provider setup](../crm_backend/README.md#switching-between-smtp-and-brevo).

Schedules use Africa/Johannesburg (SAST, UTC+02:00); the worker processes them even when the browser is closed. Submission queues the campaign; it does not claim immediate completion. Recipient consent, suppression, access and sender availability are checked again by the worker. Reports show Queued, Dispatching, Accepted, Simulated, Excluded, Failed or Unknown outcomes. Provider acceptance does not establish inbox delivery. Opens, clicks and delivery webhooks need a provider integration.

**Validate server preview** checks the personalised saved draft against server rules without sending email. General file attachments are not yet supported, so the previous filename-only attachment control has been removed. Uploaded signature images are supported: replace local/relative/CID image references in the import dialog, or omit them explicitly. Embedded images are stored with the signature and converted to CID attachments for SMTP delivery. The Brevo API integration requires HTTPS image URLs; unsupported embedded images are rejected before sending.

## Validation

```sh
npm run typecheck
npm test
npm run build
```

Unit tests cover CSV validation, HTTP error handling, session restoration/refresh/logout, request contracts and empty server workspaces. The obsolete demo-backed service and browser tests have been removed. Playwright is not run.

An optional real HTTP integration test exercises this frontend service layer against a running **disposable** FastAPI/PostgreSQL instance and worker. It creates test CRM records and a simulation campaign, so never run it against production. Provide an existing administrator on that test instance:

```sh
CRM_LIVE_API_URL=http://127.0.0.1:5002/api/v1 \
CRM_TEST_EMAIL=your-test-admin-email \
CRM_TEST_PASSWORD=your-test-admin-password \
npm test -- src/services/live-api.test.ts
```

No browser or real email delivery is used in this test. Backend tests and migration commands are documented in the backend README.

## Architecture

`src/services/http.ts` handles bearer authentication, refresh rotation, errors and API configuration. `api.ts` and `campaign-service.ts` translate UI actions to FastAPI routes. `workspace.ts` adapts transport nulls and numeric values without creating records. TanStack Query owns server data, Zustand holds transient identity and sidebar preferences, and TanStack Router handles navigation. Domain types live in `src/types`; features are separated under `src/features`.

The ICE palette uses crimson `#C1121F`, near-black `#0B0B0D`, white and gold `#F4B942`, with a black app header. Styling lives in `src/styles/globals.css`.

## Inviting staff and password setup

User management now sends invitations instead of asking an administrator to enter an initial password. The new user remains pending until they follow the email link and set their own password. The activation page contains only **New password** and **Confirm password**. A successful setup signs them in, shows a welcome popup, and offers a short module tour. Super Admins see administration steps; BDOs see their own modules. Completion or skipping is saved to the account and survives future logins.

The backend must have EMAIL_DELIVERY_ENABLED=true, valid SMTP/Brevo settings, and FRONTEND_BASE_URL pointing to this frontend at an address the recipient can reach. SMTP invitations use SMTP_FROM_EMAIL/SMTP_FROM_NAME or a verified sender; Brevo uses its configured sender. The persistent mail worker must be running; run_backend.py starts it automatically alongside the API. A successful create queues email; it does not claim the provider delivered it. User management shows invitation status and offers **Resend invitation** for pending accounts. Resending invalidates previous links.

Invitations expire after 24 hours by default and can be used once. The token travels in a URL fragment and a POST body, is removed from history after reading, and is never saved to browser storage. Expired, used, and invalid links show a recovery message. Invitations cannot reset already activated accounts.

Apply the backend migration with `alembic upgrade head` before restarting API and worker (run_backend.py applies it automatically). No services need to be started by the code checks; the isolated backend invitation tests mock database/provider access. No real email or Playwright is used by those tests.

## Editing staff emails and deleting accounts

In **User management → Edit**, the email field is editable. A changed address keeps the existing password and signs out sessions; pending accounts receive a replacement invitation and old links stop working.

The **Delete** action opens a confirmation with a replacement-owner choice and affected-work counts. The removed user can no longer sign in; products, relationships, open follow-ups and drafts move to the selected owner. Draft senders/signatures must be reviewed again. Contacts, clients and historical attribution remain. The old email may be used for a new invitation, with a new account ID. Your own account and the last active Super Admin cannot be deleted. Apply the backend migration before using these controls (`run_backend.py` does this on startup).

## Signature images with SMTP and Brevo

Upload your HTML signature and replace missing images inside the CRM. Uploaded images are saved with the signature. SMTP sends them as inline images; Brevo automatically publishes them through the CRM and uses public HTTPS image links. You do not need to upload files to Brevo or paste image URLs.

For Brevo, configure the backend's `EMAIL_IMAGE_BASE_URL` to the public HTTPS backend origin (without `/api/v1`), or use `FRONTEND_BASE_URL` when its `/api` path proxies to the backend. Images are stored in PostgreSQL and survive deployments. Apply backend migrations before use. Published image links are public and retained for previously sent messages. Localhost cannot serve images to email recipients, and email clients may still ask recipients to allow images.

## Docker: frontend, API, PostgreSQL and email worker

Keep `crm_frontend` and `crm_backend` beside each other. The frontend Compose file starts the full stack, waits for PostgreSQL, applies migrations, then starts the API, worker and Nginx frontend. The browser calls `/api/v1` on the frontend's own origin; Nginx forwards those requests to `api:5002`. Direct links to React routes also work.

Configure `../crm_backend/.env` with your real `SECRET_KEY`, initial administrator settings, email settings, and database settings. The Compose database connection must use `db:5432`, not localhost. For example, replace the placeholders below; URL-encode special characters in the connection-string password:

```env
POSTGRES_DB=crm_db
POSTGRES_USER=crm
POSTGRES_PASSWORD=YOUR_DATABASE_PASSWORD
DOCKER_DATABASE_URL=postgresql+asyncpg://crm:YOUR_URL_ENCODED_PASSWORD@db:5432/crm_db
FRONTEND_BASE_URL=http://localhost:5173
ALLOWED_HOSTS=["localhost","127.0.0.1"]
```

From `crm_frontend`, run:

```sh
docker compose --env-file ../crm_backend/.env up --build -d
docker compose --env-file ../crm_backend/.env logs -f api worker frontend
```

Open `http://localhost:5173`. Set `FRONTEND_PORT` and `FRONTEND_BASE_URL` together in the backend `.env` if changing that address. This stack exposes only the frontend, bound to localhost; API and database stay on the internal Compose network. Its `crm_data` volume belongs to this Compose project: it does not automatically reuse a database from a separately started backend stack. To use an existing Compose database volume, explicitly map `crm_data` to that volume before starting this stack. Avoid running two stacks that expose the same frontend port.

To stop while preserving database data:

```sh
docker compose --env-file ../crm_backend/.env down
```

### Frontend Docker image on Render

For a Render Docker web service, use this frontend `Dockerfile` and leave Docker Command empty. Set runtime `BACKEND_TARGET=https://YOUR-BACKEND.onrender.com` with no trailing slash or API path. Nginx listens on Render's `PORT` (8080 by default). The baked-in `VITE_API_URL` defaults to `/api/v1`, so the browser uses the Nginx proxy. Vite variables are build arguments; set them before building if overriding their defaults.

On the backend, set `FRONTEND_BASE_URL` to the frontend's public HTTPS URL so invitations point to the deployed app. Add the backend's public hostname to backend `ALLOWED_HOSTS`; Nginx forwards the upstream host so Render can route to the correct backend service. Local Compose supplies `api`, `localhost` and `127.0.0.1` automatically, including the readiness check host. Add the frontend origin to `CORS_ORIGINS` if also calling the backend directly. Never pass backend secrets through `VITE_*` build arguments. The frontend image excludes local `.env` files.

The proxy uses the official [Nginx image's environment templates](https://hub.docker.com/_/nginx). The Compose command explicitly loads backend variables for [Compose interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation); a service's `env_file` alone does not provide interpolation values.

## Calendar and diary

Open **Calendar & diary** to plan meetings, calls, appointments, tasks and reminders. Month, timed week and 30-day agenda views share the same backend bookings. The calendar includes CRM follow-ups, contact/product links, attendee selection, all-day and multi-day events, status changes, search and event-type filters. Select a day or time slot to add a booking; select an event to view, edit, delete or export it as an `.ics` file. Overlapping week bookings use separate lanes.

Dates and times always use South African time (SAST/UTC+02), regardless of the browser's timezone. Event end times are exclusive; the all-day form shows inclusive dates and converts them on save. Every active signed-in user can view the shared team calendar; organisers and Super Admins can change diary bookings. Follow-up completion retains existing CRM ownership checks. The backend validates linked records and active attendees and rejects stale edits with a refresh message.

Reminders appear in-app while Calendar is open, for upcoming events you organise or attend; they are not background notifications. `.ics` exports include reminder alarms for calendar applications that support them. Attendee selection records attendance in the diary and does not send email invitations or synchronise an external calendar.

Deploy both apps and apply backend migration `f13b4505e006` before using the calendar. Docker backend startup and the local runner apply migrations automatically. No additional frontend dependencies or external calendar credentials are needed.

## System Logs explorer

The Super Admin logs page now provides **modules** and **services** folders, file-name filtering, retained-entry counts and modification dates, a monospace preview, log-content search, severity/category filters, pagination and live refresh. Download exports up to the latest 2,000 matching entries in chronological order. The entries are protected, redacted PostgreSQL records represented as virtual `.log` files; the interface does not expose arbitrary server paths or files. Preview/export timestamps use UTC, and file modification labels use SAST.

## Installable CRM and mobile navigation

The production build includes a PWA manifest, company-logo home screen icons and a versioned service worker. Deploy using the existing `npm run build` command and Docker setup; the build also generates `dist/sw.js`. Serve the site over HTTPS. No backend changes or additional environment variables are needed for the PWA.

On a supported browser, open **Settings → CRM on your device → Install CRM**. If the browser does not offer an install prompt, use its install/home-screen menu. On iPhone/iPad, open the site in Safari, choose **Share → Add to Home Screen**. Installation is optional; ordinary browser access continues to work. The PWA worker is disabled during `npm run dev` to avoid stale development builds.

At widths up to 760px, a floating charcoal navigation bar shows **Home, Contacts, +, Calendar and More**. The red **+** opens the existing add-contact form from any module. **More** opens all remaining modules and account options, with the same role restrictions as desktop. Desktop navigation keeps its sidebar. The calendar initially uses Agenda on mobile; Month and Week remain selectable. Wide data tables, email signatures and the weekly calendar scroll within their panels. Mobile forms stack, inputs avoid iOS focus zoom, and the layout reserves space for the dock and device safe areas.

The service worker caches only explicit public app assets. It never stores API responses, authenticated requests, activation pages, exports or navigated HTML pages. CRM records require a network connection; offline navigation shows a reconnect screen and the open app shows an offline notice. This is not offline editing or background synchronization. Updates wait until you choose **Settings → Update app**, which asks you to save changes before reloading. Docker serves `sw.js` and the manifest without long-lived HTTP caching so new deployments can be detected.

## Collect contacts with a personal QR code

Open **Contacts → My contact QR** (also available in **My profile**), then choose **Generate my QR code**. Show it on your screen or download the PNG for clients to scan. **Copy link** and **Open contact form** provide alternatives to scanning. You can replace the code or disable its link; previously captured contacts are kept.

The QR opens a public, mobile-friendly form at `/connect#token=…` with only first name, last name, email address, phone number, company and job title. First/last name and email are required; the other three fields are optional. Clients do not sign in and see no CRM navigation or records. New submissions appear in the shared Contacts list with source **QR contact form**, attributed to the user who shared the code. That user can edit the contact and add product relationships afterwards. An existing email receives the same thank-you screen without changing its contact details or creating a duplicate. Submission does not send an email or subscribe the contact to marketing.

Deploy both frontend and backend and apply the new backend migration. Set backend `FRONTEND_BASE_URL` to the actual public HTTPS frontend URL before generating codes. A localhost URL cannot be opened from a client's phone. The PWA continues to require internet access for public form verification and submission. QR images are generated locally in the browser, and API responses or submitted details are never cached by the service worker.

## Campaign CC and BCC

In **Campaigns → Compose**, enter optional CC/BCC addresses separated by commas, semicolons or newlines (up to 20 per field). CC is visible to message recipients; BCC is hidden from their email headers. These addresses are visible to CRM users viewing campaign details, as other campaign information is shared with the team.

Every primary contact receives an individual personalised email. A CC/BCC address therefore receives one copy per primary contact, not one campaign summary. The Compose notice and launch review show the potential additional copies. Repeated addresses across To, CC and BCC are deduplicated per message; known do-not-email addresses are omitted from copies at delivery. Copy recipients are not automatically added as CRM contacts. Campaign report counts remain based on primary recipients, not each copy. SMTP partial refusals are treated as uncertain to prevent automatic duplicate sends.

Deploy both applications and apply the backend campaign-copies migration. Existing campaigns receive empty CC/BCC lists. Submitted campaigns retain their address lists; editing is limited to drafts. SMTP and Brevo API delivery support copies; simulations do not send any messages.
