# ApplyTrack Project Plan

## Goal and users

ApplyTrack helps an individual job seeker keep applications organized in one private place. The implemented first release supports accounts, protected application tracking, and a dashboard. Search, filters, reminders, uploads, and collaboration remain later work unless approved.

## Milestone status

| Milestone | Status |
| --- | --- |
| React/Vite frontend, Express API, Tailwind styling, health check, and development setup | Complete |
| MongoDB connection configuration and backend test foundation | Complete |
| Registration, login, logout, cookie sessions, and protected account routes | Complete |
| Origin, Referer fallback, Fetch Metadata, JSON-only writes, credentialed CORS, and shared rate limits | Complete |
| Protected dashboard and application create, list, view, edit, status update, and delete | Complete |
| MongoDB CRUD integration and cross-user isolation verification | Previously reported integration result: 10 passed, 0 failed; not rerun in the 2026-12-04 verification |
| Backend tests, frontend tests, backend syntax check, and frontend production build | Fresh 2026-12-04 results: 96 backend and 21 frontend tests passed; syntax/check and build passed |
| Production deployment and public GitHub publication | Complete; frontend on Vercel, backend on Render, public repository available |
| Production registration, application CRUD, and session restoration after refresh | Developer-tested in production |
| Production backup/restore, monitoring/alerting, and trusted-proxy/shared rate-limit review | Pending verification; do not claim production security review is complete |
| Search, filters, and follow-up reminders | Later scope |

## Architecture

```text
Browser: React + Vite + Tailwind
   | JSON API requests with credentials; exact-origin checks on writes
   v
Express API: routes, validation, authentication, ownership rules
   | Mongoose models
   v
MongoDB: users, applications, and shared request-rate-limit records
```

The browser never connects directly to MongoDB. On startup, the frontend requests `GET /api/auth/me` to restore the session. It redirects signed-out visitors away from the protected dashboard. The API derives identity from the verified JWT cookie and returns only safe profiles and application fields.

## Implemented repository structure

- `client/src/app/` contains application setup and page routing.
- `client/src/auth/` contains authentication state and protected-route behavior.
- `client/src/features/auth/` contains registration and login screens.
- `client/src/features/dashboard/` contains the protected dashboard and application form.
- `client/src/lib/api.js` contains credentialed frontend API calls.
- `server/src/config/` contains environment, database, JWT, cookie, proxy, and test-URI configuration.
- `server/src/models/` contains the User, Application, and RateLimit Mongoose models.
- `server/src/routes/`, `services/`, `middleware/`, and `validators/` contain API behavior and security checks.
- `server/tests/` contains backend unit, HTTP, and MongoDB integration tests.

## Database design

### User (`users`)

| Field | Type and rule |
| --- | --- |
| `_id` | MongoDB ObjectId |
| `name` | Required, trimmed, length-limited string |
| `email` | Required, normalized to lowercase, unique index |
| `passwordHash` | Required bcrypt hash; excluded by default from queries and removed during JSON serialization |
| `createdAt`, `updatedAt` | Mongoose timestamps |

Passwords are never stored in plain text. Validation requires at least 12 characters and at most 72 UTF-8 bytes; longer passwords are rejected rather than truncated.

### Application (`applications`)

| Field | Type and rule |
| --- | --- |
| `_id` | MongoDB ObjectId |
| `userId` | Required ObjectId reference to the authenticated owner |
| `company`, `jobTitle` | Required, trimmed, bounded strings |
| `jobUrl`, `location` | Optional bounded strings; URL is validated when supplied |
| `status` | `Applied`, `Interviewing`, `Selected`, or `Rejected` |
| `dateApplied` | Optional date |
| `notes` | Optional bounded plain text |
| `createdAt`, `updatedAt` | Mongoose timestamps |

The model indexes owner and update time. Every list query filters on `userId`; item reads, updates, and deletes filter on both `_id` and the verified `userId`. The API does not accept a client-provided owner ID.

### RateLimit (`request_rate_limits`)

Shared rate-limit entries use hashed keys, an atomic counter update, and an expiry timestamp with a TTL index. All production API instances must use the same application MongoDB store.

## Implemented API

| Method | Endpoint | Access and behavior |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Public with origin checks; creates user, hashes password, sets session cookie |
| POST | `/api/auth/login` | Public with origin checks; generic credential failure, sets session cookie on success |
| POST | `/api/auth/logout` | Authenticated and origin-protected; clears matching cookie |
| GET | `/api/auth/me` | Authenticated; returns safe current-user profile |
| POST | `/api/applications` | Authenticated; create an owned application |
| GET | `/api/applications` | Authenticated; list own applications |
| GET | `/api/applications/:id` | Authenticated; read an owned application |
| PATCH | `/api/applications/:id` | Authenticated; update an owned application |
| DELETE | `/api/applications/:id` | Authenticated; delete an owned application |

## Authentication and request security

- Passwords are hashed with bcrypt. Login returns the same generic error for an unknown email and an incorrect password.
- JWTs use HS256, issuer `applytrack-api`, audience `applytrack-web`, a 15-minute expiry, and a secret supplied through `JWT_SECRET` with at least 32 cryptographically random bytes. Startup fails if it is missing or shorter than required.
- JWT delivery is only through the HttpOnly `applytrack_session` cookie; JWTs and password hashes are not returned in JSON or logged.
- Cookies use `Path=/`, a 900-second lifetime, and no Domain by default. `Secure` is false only for local HTTP development and true in production. `SameSite=Lax` is the default; `None` is only for cross-site HTTPS and requires Secure.
- State-changing requests require an exact configured Origin, or an exact Referer origin if Origin is absent. Cross-site Fetch Metadata is rejected and JSON bodies are required. CORS allows only the configured frontend origin with credentials.
- Login is limited to 10 requests per IP per 15 minutes; registration is limited to 5 per IP per hour. The shared MongoDB store fails closed with HTTP 503 if unavailable.
- Trusted proxy configuration is disabled by default. Prefer exact proxy IP addresses; accepted CIDRs are IPv4 `/24` or narrower and IPv6 `/64` or narrower. Verify provider ranges and prevent direct public access around the proxy.

## Test and verification strategy

- Backend unit and HTTP tests use Node's built-in test runner and Supertest and do not require a database: `npm test --prefix server`.
- Frontend component and API tests use Vitest: `npm test --prefix client`.
- Backend syntax check: `npm run check --prefix server`.
- Frontend production build: `npm run build --prefix client`.
- MongoDB integration tests: `npm run test:integration --prefix server`. The previously reported result is 10 passed, 0 failed; they were not run in the 2026-12-04 verification. Integration tests cover authentication persistence, unique email indexing, shared rate limiting, application CRUD, stored owner identity, and cross-user isolation.

The integration suite reads only `MONGODB_TEST_URI`, requires its path to name exactly `applytrack_test`, and verifies the connected database name. It never reads `server/.env`, uses `MONGODB_URI`, overrides the database name, or calls `dropDatabase()`. Cleanup runs after the suite and removes only test-created records from explicitly checked `users`, `request_rate_limits`, and `applications` collections. It preserves the database, collections, and indexes. Use a dedicated test account scoped to `applytrack_test` with the required data and index permissions. Do not run concurrent copies of the suite.

Fresh verification on 2026-12-04: `npm test --prefix server` — 96 passed, 0 failed, 0 skipped (exit 0); `npm run check --prefix server` — passed (exit 0); `npm test --prefix client` — 21 passed across 3 test files (exit 0); `npm run build --prefix client` — passed, 50 modules transformed (exit 0). MongoDB integration tests were not run in this verification; the prior reported integration result remains 10 passed, 0 failed.

## Deployment and release status

ApplyTrack is deployed with the frontend on [Vercel](https://applytrack-ruby-xi.vercel.app) and the backend on [Render](https://applytrack-api-51cw.onrender.com). The [public GitHub repository](https://github.com/prakash-v181/applytrack) is available. The backend health endpoint is https://applytrack-api-51cw.onrender.com/api/health. Latest known commit: `e497335` — Update README with production deployment details.

The developer has tested production registration, application create/view/edit/delete, and session persistence after refreshing the page. Backup and restore, monitoring and alerting, and production trusted-proxy/shared rate-limit configuration still require explicit verification. Do not treat deployment or these feature checks as proof that every production security and operations control is complete.
