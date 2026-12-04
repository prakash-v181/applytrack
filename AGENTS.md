# ApplyTrack contributor guide

Read [PLAN.md](PLAN.md), [AUTH_PLAN.md](AUTH_PLAN.md), and this guide before making project changes. Keep documentation synchronized with implemented behavior and test configuration.

## Product scope and status

- ApplyTrack is a private job application tracker for individual job seekers.
- Implemented: registration, login, logout, session restoration, protected dashboard, and per-user application create, list, view, edit, status update, and delete.
- Deployed: frontend on Vercel at https://applytrack-ruby-xi.vercel.app; backend on Render at https://applytrack-api-51cw.onrender.com; public repository at https://github.com/prakash-v181/applytrack. Latest known commit: `e497335`.
- Developer-tested in production: registration, application CRUD, and session persistence after refreshing the page.
- Still unverified: backup and restore, monitoring and alerting, and production trusted-proxy/shared rate-limit configuration. Do not claim all production security checks are complete.
- Later work unless approved: search, filters, follow-up reminders, uploads, and collaboration.
- Explain user-facing behavior and project decisions in beginner-friendly English.

## Technology and architecture

- Frontend: React, Vite, and Tailwind CSS in `client/`.
- Backend: Node.js and Express in `server/`.
- Database: MongoDB with Mongoose.
- Authentication: JWT in the HttpOnly `applytrack_session` cookie. The frontend must never store JWTs in localStorage or sessionStorage.
- The browser calls the API; it never connects directly to MongoDB.

## Implementation and security rules

- Validate input on the server even when the UI also validates it.
- Use bcrypt hashes only; never store plain-text passwords or serialize a password hash.
- Use the approved fixed JWT algorithm, issuer, audience, and short expiry from AUTH_PLAN.md. Keep credentials in ignored local environment files or a deployment secret store.
- Derive the user ID from verified authentication middleware. Never accept a browser-supplied ID as identity or ownership proof.
- Scope every application list, read, update, and delete to the authenticated owner. The database model is in `server/src/models/Application.js`.
- State-changing requests require an exact configured Origin; when Origin is absent, validate Referer against that origin. Reject `Sec-Fetch-Site: cross-site`, require JSON bodies, and never let GET routes change data.
- Use the approved token-free request-forgery protections. Do not add a CSRF token claim, endpoint, or storage mechanism.
- CORS must allow only the configured frontend origin when credentials are enabled. Never use wildcard origins with credentials.
- Keep secrets, passwords, hashes, JWTs, private application notes, and database connection strings out of logs, responses, source control, and documentation.
- Keep `server/.env` ignored. Environment examples may contain variable names and safe placeholders only.
- Keep UI loading, empty, success, and error states useful and accessible. Render notes as plain text.

## API and data behavior

- Keep routes under `/api`, use JSON, and return consistent safe errors.
- Applications belong to the verified user ID. Client-supplied ownership fields must be rejected or ignored safely.
- Allowed application statuses are `Applied`, `Interviewing`, `Selected`, and `Rejected`.
- Add or update API and user documentation when behavior changes.

## Tests and MongoDB safety

- Add tests for changed behavior, validation failures, and authorization boundaries.
- Unit and HTTP tests must not require MongoDB credentials.
- MongoDB integration tests must read only `MONGODB_TEST_URI`, require the database name `applytrack_test`, and never fall back to `MONGODB_URI` or load `server/.env`.
- The integration suite may remove only test-created documents from the explicitly approved `users`, `request_rate_limits`, and `applications` collections. It must preserve the database, collections, and indexes; never call `dropDatabase()` or drop collections. Do not run concurrent copies of the suite.
- Use a test database user scoped to `applytrack_test` with the required data and index privileges. Never use production database credentials for tests.
- Run `npm test --prefix server`, `npm run check --prefix server`, `npm test --prefix client`, and `npm run build --prefix client` as relevant. Run `npm run test:integration --prefix server` only after test database configuration and permissions are confirmed safe.
- Report which checks ran, which passed or failed, and whether integration checks were skipped.

## Git and documentation

- Do not commit, push, or deploy unless the user asks.
- Never commit generated build output, local environment files, credentials, or database dumps.
- Keep README setup steps beginner-friendly and accurate. Keep README.md, PLAN.md, AUTH_PLAN.md, and AGENTS.md consistent with the implementation and verified test results.
