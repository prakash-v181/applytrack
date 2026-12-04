# ApplyTrack

ApplyTrack is a MERN job application tracker for individual job seekers. It uses React, Vite, Tailwind CSS, Node.js, Express, MongoDB, Mongoose, and JWT sessions in HttpOnly cookies.

## Current project status

- **Implemented:** account registration, login, logout, session restoration, protected dashboard, and application create, list, view, edit, and delete.
- **Persistence and privacy:** applications are stored in MongoDB and associated with the authenticated user. Application reads, updates, and deletes are scoped to that user.
- **Fresh checks (2026-12-04):** backend tests 96 passed, 0 failed, 0 skipped; frontend tests 21 passed across 3 files; backend syntax/check passed; frontend production build passed (50 modules transformed). All four commands exited 0. MongoDB integration tests were not run in this verification; the previously reported integration result is 10 passed, 0 failed.
- **Verified in production:** the developer has tested registration, application CRUD, and session persistence after a page refresh.
- **Deployed:** the frontend is hosted on Vercel and the backend is hosted on Render. The public GitHub repository is available. See the links below.
- **Still pending:** production security and operations checks that have not been confirmed, including backup and restore, monitoring and alerting, and production rate-limit/proxy configuration review. Optional later features such as search, filters, and follow-up reminders are also not implemented.

## Live demo and repository

- **Live application:** [Open ApplyTrack](https://applytrack-ruby-xi.vercel.app)
- **Backend health check:** [Check API health](https://applytrack-api-51cw.onrender.com/api/health)
- **GitHub repository:** [prakash-v181/applytrack](https://github.com/prakash-v181/applytrack)
- **Hosting:** Vercel serves the React frontend; Render runs the Express backend.
- **Latest known commit:** `e497335` — Update README with production deployment details.

## Local setup

Requirements: Node.js 22 or newer, npm, and a MongoDB database for local application use.

1. Install dependencies from the project root with `npm run setup`.
2. Copy `.env.example` to `.env` and `server/.env.example` to `server/.env`.
3. In the ignored `server/.env`, configure `MONGODB_URI`, a cryptographically random `JWT_SECRET` of at least 32 bytes, and the exact frontend `CLIENT_ORIGIN`. Do not put real secrets in source files, example files, or documentation.
4. Start the frontend and backend together with `npm run dev`, then open `http://localhost:5173`. To start them separately, use `npm run dev:client` and `npm run dev:server` in two terminals.

## Main user flows

- **Registration and login:** users submit their name, email, and password or their email and password. Passwords are hashed with bcrypt; only the hash is stored. Email is normalized. Login failures use a generic authentication message.
- **Session restoration:** on startup, the frontend calls `GET /api/auth/me`. A valid session restores the user's profile; a 401 means the user is logged out. Other errors are shown as session errors.
- **Cookie authentication:** the API sends the JWT only in the HttpOnly `applytrack_session` cookie. Frontend requests include credentials. The frontend does not put JWTs in localStorage or sessionStorage.
- **Protected dashboard:** signed-in users can add, view, edit, change the status of, and delete their own job applications. The dashboard displays data returned by the API, not sample records.
- **Logout:** `POST /api/auth/logout` requires a valid session and trusted-origin checks, then clears the cookie using matching settings.

Application statuses are `Applied`, `Interviewing`, `Selected`, and `Rejected`.

## API endpoints

All endpoints use the `/api` prefix and JSON responses.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Create an account and start a session |
| POST | `/api/auth/login` | Sign in and start a session |
| POST | `/api/auth/logout` | End the browser session |
| GET | `/api/auth/me` | Restore or inspect the signed-in profile |
| POST | `/api/applications` | Create an application |
| GET | `/api/applications` | List the signed-in user's applications |
| GET | `/api/applications/:id` | Read one owned application |
| PATCH | `/api/applications/:id` | Update one owned application |
| DELETE | `/api/applications/:id` | Delete one owned application |

Every application route requires authentication. The server takes the owner ID from the verified JWT session; it does not trust an owner ID supplied by the browser. MongoDB queries constrain each record operation by both its ID and authenticated owner.

## Environment variable names

Configure values locally or in the deployment secret manager. This list contains names only, not credentials.

- `VITE_API_BASE_URL` — optional frontend API base URL; the Vite proxy is used when blank.
- `PORT` — backend port.
- `CLIENT_ORIGIN` — exact allowed frontend origin for CORS and state-changing request checks.
- `TRUSTED_PROXY_CIDRS` — optional trusted proxy IPs or narrow CIDRs; unset disables proxy trust.
- `MONGODB_URI` — application database connection used by the running API.
- `JWT_SECRET` — signing key with at least 32 cryptographically random bytes.
- `AUTH_COOKIE_SAME_SITE` — `lax` by default; `none` only when cross-site HTTPS deployment requires it.
- `AUTH_COOKIE_DOMAIN` — optional cookie domain; normally unset.
- `MONGODB_TEST_URI` — test-only connection for MongoDB integration tests. It must explicitly target `applytrack_test`; tests never fall back to `MONGODB_URI` or read `server/.env`.

## Security behavior

- Passwords must be at least 12 characters and no more than 72 UTF-8 bytes. Longer passwords are rejected, not truncated.
- JWTs use HS256, issuer `applytrack-api`, audience `applytrack-web`, and a 15-minute expiry.
- Cookies are HttpOnly, Path `/`, and expire after 15 minutes. `Secure` is false only for local HTTP development and true in production. `SameSite=Lax` is the default; `None` requires `Secure`. Domain is unset unless required by deployment.
- State-changing requests require an exact configured Origin, or an exact Referer origin if Origin is absent; `Sec-Fetch-Site: cross-site` is rejected and JSON bodies are required.
- Credentialed CORS allows only the configured frontend origin. Login is limited to 10 attempts per IP per 15 minutes; registration to 5 attempts per IP per hour. Shared MongoDB rate-limit storage fails closed with HTTP 503 if unavailable.
- Proxy trust is disabled by default. Prefer exact proxy addresses. Accepted network ranges are IPv4 `/24` or narrower and IPv6 `/64` or narrower. Verify provider ranges and prevent clients from bypassing the proxy before enabling this setting.
- Logout clears the browser cookie, but a copied stateless JWT remains valid until its short expiry.

## Tests and checks

Run independent backend unit and HTTP tests:

```sh
npm test --prefix server
```

Run frontend tests and build:

```sh
npm test --prefix client
npm run build --prefix client
```

Check backend JavaScript syntax:

```sh
npm run check --prefix server
```

Run MongoDB integration tests separately, only after configuring a dedicated test database and confirming its permissions:

```sh
npm run test:integration --prefix server
```

The integration URI must explicitly name `/applytrack_test`. The suite uses only `MONGODB_TEST_URI`, verifies the connected database name, and does not read `server/.env`, use `MONGODB_URI`, override the database name, or call `dropDatabase()`. After the suite, it deletes only test-created records from the explicitly checked `users`, `request_rate_limits`, and `applications` collections. It preserves the database, collections, and indexes. Do not run multiple copies of the suite concurrently because they share the fixed test database.

The integration database user should be restricted to `applytrack_test` and have only the data and index permissions needed by the suite, including `find`, `insert`, `update`, `remove`, `createCollection`, and `createIndex`. Never use production credentials for tests.

`npm run db:check --prefix server` checks the application database through the server's local environment configuration; it is separate from the integration tests.

## Deployment and publication status

ApplyTrack is deployed: Vercel hosts the frontend and Render hosts the backend. The source repository is public on GitHub. The developer has confirmed production registration, application create/view/edit/delete, and session persistence after refreshing the page.

These confirmations do not establish that every production security and operations control has been reviewed. Backup and restore procedures, monitoring and alerting, and the deployed trusted-proxy and shared rate-limit configuration still need explicit verification. Do not treat those checks as complete based only on the successful deployment or feature tests.
