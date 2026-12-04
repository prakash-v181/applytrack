# ApplyTrack Authentication Design and Status

This document records the approved authentication design and the behavior implemented in ApplyTrack. Authentication protects the dashboard and every application API route.

## Implemented authentication flows

### Registration

1. The React form collects full name, email, password, and confirmation.
2. The frontend checks required fields, email format, password boundaries, and matching confirmation for usability.
3. The API independently validates the request, normalizes email consistently, rejects unexpected fields, and enforces password length.
4. Passwords must be at least 12 characters and no more than 72 UTF-8 bytes. Overlong values are rejected before bcrypt; they are never truncated.
5. The server stores only a bcrypt hash in `passwordHash`. A unique email index prevents duplicate accounts, including concurrent registration races.
6. On success, the API sets the session cookie and returns only the safe user profile.

### Login

The API normalizes email, explicitly selects the otherwise excluded password hash, and uses bcrypt verification. Unknown email and incorrect password return the same generic authentication error. Successful login sets the same session cookie and returns only the safe profile.

### Session restoration and protected routes

The React authentication provider calls `GET /api/auth/me` when the app starts. A successful response restores the signed-in profile; a 401 produces the logged-out state; other errors are presented as errors. The protected dashboard redirects anonymous users to Login. Application routes use the authenticated `userId` attached by middleware after JWT verification. User IDs in a request body, query string, or header never establish identity.

### Logout

`POST /api/auth/logout` requires an authenticated session, trusted-origin checks, and a JSON request body. It clears `applytrack_session` with the same path, domain, Secure, and SameSite scope used when setting it. The JWT is stateless, so a copied token remains valid until its 15-minute expiry even though the browser cookie is cleared.

## Password and user data rules

- Store only a bcrypt hash; never store a plain-text password.
- Require 12 or more characters and 72 or fewer UTF-8 bytes. Do not trim or silently change passwords.
- Normalize email consistently for registration, login, and lookup; enforce uniqueness in MongoDB.
- Exclude `passwordHash` from normal queries and always remove it during JSON serialization, including when explicitly selected.
- Never return or log submitted passwords, password hashes, JWTs, CSRF tokens, credentials, private application notes, or connection strings.

The User model stores `_id`, `name`, normalized unique `email`, `passwordHash`, and Mongoose timestamps. It has no plain-text password field.

## JWT and cookie configuration

JWTs are signed and verified with HS256 only. Claims include the user ID in `sub`, `iat`, `exp`, issuer `applytrack-api`, and audience `applytrack-web`. Expiry is 15 minutes. The server reads `JWT_SECRET` from the environment and refuses to start when it is missing or shorter than 32 bytes. The deployment must generate at least 32 cryptographically random bytes and keep the secret in a secret manager or ignored local environment file.

The JWT is sent only in the HttpOnly cookie; it is never placed in frontend storage or API JSON.

| Cookie setting | Local HTTP development | Production |
| --- | --- | --- |
| Name | `applytrack_session` | `applytrack_session` |
| HttpOnly | `true` | `true` |
| Secure | `false` only for local HTTP | `true`, with HTTPS |
| SameSite | `Lax` by default | `Lax` for same-site; `None` only when cross-site is required and always with Secure |
| Path | `/` | `/` |
| Domain | Unset unless necessary | Unset unless necessary |
| Max-Age | 900 seconds | 900 seconds |

## Origin, CORS, and CSRF protections

ApplyTrack uses a token-free CSRF strategy. It does not create a CSRF-token endpoint, JWT claim, storage record, or frontend token flow.

Every state-changing request (POST, PUT, PATCH, DELETE) must satisfy all of these checks:

1. `Origin` must exactly match the configured frontend origin. If Origin is absent, the request must have a Referer whose parsed origin exactly matches. Missing, malformed, or mismatched values are rejected.
2. `Sec-Fetch-Site: cross-site` is rejected.
3. A JSON request body is required.
4. Protected routes must also pass authentication middleware. These checks apply to registration and login as well as authenticated operations, including logout and application CRUD.

Credentialed CORS permits only the configured frontend origin; wildcard origins are not allowed. The cookie identifies the user, CORS controls which frontend can read credentialed responses, and Origin/Referer plus Fetch Metadata checks reject cross-site state changes. SameSite is an additional browser control, not a replacement for the request checks.

## Brute-force limits and proxy IPs

- Login: 10 attempts per IP per 15-minute window.
- Registration: 5 attempts per IP per one-hour window.
- Excess attempts receive a safe 429 response and `Retry-After` header. Successful and failed login requests consume an attempt.
- Counters use atomic updates in the shared MongoDB `request_rate_limits` collection and expire through a TTL index. Store failures fail closed with HTTP 503; there is no production in-memory fallback.
- Express proxy trust is disabled by default. Prefer exact IPs (`/32` IPv4 or `/128` IPv6). If a CIDR is needed, the accepted minimum is IPv4 `/24` and IPv6 `/64` (or narrower networks). Verify configured ranges against the provider's current trusted proxy list and prevent public clients from bypassing the proxy. Never trust arbitrary forwarded headers, `true`, or a hop count.

## Application ownership

Every MongoDB application document has a required `userId` ObjectId. Create operations assign it from the verified session. List operations filter by that ID; get, update, and delete operations match both application ID and owner ID. A user cannot read, change, or delete another user's record. The API rejects ownership fields supplied by the client.

## Environment variables and secret handling

Names used by the project include `VITE_API_BASE_URL`, `PORT`, `CLIENT_ORIGIN`, `TRUSTED_PROXY_CIDRS`, `MONGODB_URI`, `JWT_SECRET`, `AUTH_COOKIE_SAME_SITE`, `AUTH_COOKIE_DOMAIN`, and `MONGODB_TEST_URI`. Real values belong only in ignored local environment files or deployment secret storage. Never include values in source, examples, test output, logs, or documentation. The integration suite never reads `server/.env`.

## Test commands and verified results

```sh
npm test --prefix server
npm run check --prefix server
npm test --prefix client
npm run build --prefix client
npm run test:integration --prefix server
```

Fresh verification on 2026-12-04: backend tests 96 passed, 0 failed, 0 skipped; frontend tests 21 passed across 3 files; backend syntax/check passed; and frontend production build passed with 50 modules transformed. All four commands exited 0. MongoDB integration tests were not run in this verification; the previously reported result is 10 passed, 0 failed.

Unit and HTTP tests do not require MongoDB. Integration tests use only `MONGODB_TEST_URI`; its URI must explicitly target exactly `applytrack_test`, and the connection's database name is checked. The URI is not overridden, `MONGODB_URI` is never a fallback, and `dropDatabase()` is not used. Cleanup runs after the tests and deletes only test-created documents from the explicitly checked `users`, `request_rate_limits`, and `applications` collections. It preserves the database, collections, and indexes. Use a dedicated test database user restricted to `applytrack_test` with the data and index actions required by tests, including `find`, `insert`, `update`, `remove`, `createCollection`, and `createIndex`. Never run concurrent copies of the integration suite.

## Release status and remaining deployment work

Authentication, protected dashboard behavior, and application CRUD are implemented. ApplyTrack is deployed with its frontend on [Vercel](https://applytrack-ruby-xi.vercel.app), its backend on [Render](https://applytrack-api-51cw.onrender.com), and source on the [public GitHub repository](https://github.com/prakash-v181/applytrack). The backend health endpoint is https://applytrack-api-51cw.onrender.com/api/health. Latest known commit: `e497335` — Update README with production deployment details.

The developer has tested production registration, application create/view/edit/delete, and session persistence after a page refresh. This confirms those user flows, but does not mean all production security and operations checks are complete. Backup and restore, monitoring and alerting, and production trusted-proxy/shared rate-limit configuration remain pending explicit verification. Do not claim production readiness until those checks are completed and recorded.
