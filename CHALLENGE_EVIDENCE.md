# ApplyTrack — Build with Codex Challenge Evidence

This document maps evidence currently present in the ApplyTrack repository, plus production checks confirmed by the developer, to the eight stages of the GeeksforGeeks “Build with Codex: One-Month Challenge.” It does not claim that the challenge is complete. Items described as pending still need evidence or work.

## Project and release snapshot

- **Purpose and user:** ApplyTrack helps an individual job seeker privately track job applications. See `PLAN.md`, “Goal and users,” and `README.md`, “Current project status.”
- **Frontend:** [Live ApplyTrack app](https://applytrack-ruby-xi.vercel.app), hosted on Vercel.
- **Backend:** [Render API](https://applytrack-api-51cw.onrender.com), hosted on Render.
- **Health check:** [Render API health endpoint](https://applytrack-api-51cw.onrender.com/api/health).
- **Source repository:** [prakash-v181/applytrack on GitHub](https://github.com/prakash-v181/applytrack).
- **Git history inspected:** current repository HEAD is `49f3593` (“Update challenge documentation and deployment status”). Recent relevant commits include `e497335` (“Update README with production deployment details”), `101d725` (“Fix production API requests through Vercel proxy”), `adc6d08` (“Prepare ApplyTrack for Vercel and Render deployment”), and `34f169f` (“Build ApplyTrack authentication and application tracking”). Therefore, `e497335` is a relevant earlier commit, not the current HEAD.
- **Production checks confirmed by the developer:** registration, application create/view/edit/delete, and session persistence after a page refresh were tested in production.
- **Fresh verification (2026-12-04):** 96 backend tests and 21 frontend tests passed; backend syntax/check and frontend production build passed. The four command results and exit codes are recorded below. MongoDB integration tests were not rerun; their earlier reported result is 10 passed, 0 failed.

## 1. Understand — PARTIALLY VERIFIED

**Evidence already present**

- `PLAN.md`, “Goal and users,” describes the problem as keeping job applications organized in one private place and identifies the individual job seeker as the user.
- `README.md`, “Main user flows,” describes registration, login, session restoration, the protected dashboard, and logout.
- `AGENTS.md`, “Product scope and status,” records the product audience and current feature scope.

**Missing evidence**

- No user interviews, survey results, personas, observed workflow, or other user-research record was found. The documents explain the intended problem and user; they do not prove research was done.

**Recommended next evidence**

- If research was actually conducted, record who was consulted, the date, the questions, and the findings. Otherwise, prepare a short problem-and-user summary without presenting assumptions as research.

## 2. Plan — VERIFIED

**Evidence already present**

- `PLAN.md` contains the project goal, milestone table, system architecture, repository structure, MongoDB data design, API endpoints, security design, and test strategy.
- `AUTH_PLAN.md` describes registration, login, session restoration, logout, password rules, JWT and cookie settings, Origin/Referer and Fetch Metadata protections, rate limits, and application ownership.
- `AGENTS.md` gives contributors implementation, security, testing, database-safety, and documentation rules.

**Missing evidence**

- No separate dated planning meeting notes or challenge submission form were found. The repository plans are the evidence for this stage.

**Recommended next evidence**

- Capture a screenshot of the milestone plan or architecture section if the challenge submission requires visual proof. Keep the plan documents as the main source of truth.

## 3. Build — VERIFIED

**Evidence already present**

- React application and routes: `client/src/app/App.jsx`, `client/src/auth/AuthContext.jsx`, and `client/src/auth/ProtectedRoute.jsx`.
- Authentication pages: `client/src/features/auth/RegisterPage.jsx` and `client/src/features/auth/LoginPage.jsx`.
- Dashboard and application form: `client/src/features/dashboard/DashboardPage.jsx` and `client/src/features/dashboard/ApplicationForm.jsx`.
- Frontend API client: `client/src/lib/api.js`; backend routes and app setup: `server/src/app.js`, `server/src/routes/auth.js`, and `server/src/routes/applications.js`.
- MongoDB models and business logic: `server/src/models/User.js`, `server/src/models/Application.js`, `server/src/models/RateLimit.js`, and the service files under `server/src/services/`.
- `PLAN.md`, “Implemented repository structure” and “Implemented API,” describes the current structure and endpoints. Git commit `34f169f` records the authentication and application-tracking build milestone.

**Missing evidence**

- No screenshots or video recordings of the user interface were found in the repository.

**Recommended next evidence**

- Capture the live welcome page, registration/login screens, and dashboard using a test account. Hide email addresses, notes, and other personal data before sharing.

## 4. Test — PARTIALLY VERIFIED

**Evidence already present**

- Backend test files are under `server/tests/`, including `app.test.js`, `auth-routes.test.js`, `authentication-middleware.test.js`, `application-routes.test.js`, `registration-validation.test.js`, `rate-limit.test.js`, and `authentication.integration.test.js`.
- Frontend tests are `client/src/app/App.test.jsx`, `client/src/lib/api.test.js`, and `client/src/features/dashboard/Dashboard.test.jsx`.
- Root scripts in `package.json` include `setup`, `dev`, `build`, and `check`. Backend scripts in `server/package.json` include `test`, `test:integration`, and `check`. Frontend scripts in `client/package.json` include `test`, `test:watch`, `build`, and `check`.
- `README.md`, “Tests and checks,” and `PLAN.md`, “Test and verification strategy,” record the commands and integration-test isolation rules. The fresh 2026-12-04 results are recorded below; the earlier MongoDB integration result is 10 passed, 0 failed and was not rerun.
- Integration tests are in `server/tests/authentication.integration.test.js`; the docs specify that they use only `MONGODB_TEST_URI`, require `applytrack_test`, and clean only test-created records in approved collections.

**Missing evidence**

- No GitHub Actions or other CI workflow was found. The fresh results below are a manually run verification, not a CI run.

**Recommended next evidence**

- If the challenge requires raw run artifacts, save the full output or a screenshot for the fresh checks recorded below.
- Run `npm run test:integration --prefix server` only when the dedicated test database URI and its permissions are confirmed safe. Do not use production database credentials.
- Keep timestamps and pass/fail counts, and remove secrets from logs before sharing them.

### Fresh verification record — 4 December 2026

These four checks were run locally. Each command exited with code 0. MongoDB integration tests were intentionally not run.

| Command | Result | Exit code |
| --- | --- | ---: |
| `npm test --prefix server` | 96 passed, 0 failed, 0 skipped | 0 |
| `npm run check --prefix server` | Backend syntax/check passed | 0 |
| `npm test --prefix client` | 21 passed across 3 test files | 0 |
| `npm run build --prefix client` | Production build passed; 50 modules transformed | 0 |

The last separately reported MongoDB integration result is 10 passed, 0 failed. Integration tests were not rerun for this dated verification; do not present that prior result as part of the four fresh checks.

## 5. Review — PARTIALLY VERIFIED

**Evidence already present**

- Security decisions are documented in `AUTH_PLAN.md`, “Password and user data rules,” “JWT and cookie configuration,” “Origin, CORS, and CSRF protections,” and “Brute-force limits and proxy IPs.”
- `AGENTS.md`, “Implementation and security rules” and “Tests and MongoDB safety,” records requirements for safe ownership checks, secret handling, request protections, and isolated integration tests.
- Relevant tests include `server/tests/auth-routes.test.js`, `server/tests/authentication-middleware.test.js`, `server/tests/application-routes.test.js`, `server/tests/rate-limit.test.js`, and `server/tests/authentication.integration.test.js`. The integration tests include application ownership and cross-user access cases.
- Production feature checks confirmed by the developer: registration, application CRUD, and session persistence after refresh.

**Missing evidence**

- No standalone final security-review report, reviewer sign-off, or record of findings and resolutions was found in the repository.
- Production backup/restore, monitoring/alerting, and trusted-proxy/shared rate-limit configuration review remain explicitly unverified in `README.md`, `PLAN.md`, and `AUTH_PLAN.md`.

**Recommended next evidence**

- Prepare a dated review checklist with reviewer, scope, findings, fixes, and unresolved risks. Include production configuration evidence only after checking it, and do not include secrets.
- Keep backup/restore, monitoring/alerting, and trusted-proxy/rate-limit items marked pending until demonstrated.

## 6. Document — VERIFIED

**Evidence already present**

- `README.md` documents the project, live URLs, local setup, user flows, API endpoints, environment variable names, security behavior, test commands, and deployment status.
- `PLAN.md` documents the architecture, milestones, data models, endpoints, security design, testing, and release status.
- `AUTH_PLAN.md` documents authentication behavior and security requirements.
- `AGENTS.md` documents project conventions and safe contributor workflows.
- `client/vercel.json` records Vercel API proxy and SPA fallback rewrites. `client/vite.config.js` records the local Vite API proxy. No separate Render deployment manifest or other deployment runbook was found in the reviewed repository.

**Missing evidence**

- A dedicated deployment runbook for configuring and checking the Render service was not found.

**Recommended next evidence**

- If useful for handoff, document non-secret deployment steps and verification procedures in a later documentation update. Do not record secret values.

## 7. Ship — VERIFIED

**Evidence already present or confirmed**

- The developer confirmed successful deployment of the frontend to Vercel and backend to Render, and provided the live URLs listed above.
- `README.md` and `PLAN.md` contain the live frontend, backend health endpoint, and public GitHub repository links.
- `client/vercel.json` routes `/api/*` to the Render API before the SPA fallback. `101d725` records the Vercel API proxy fix; `adc6d08` records deployment preparation.
- Production registration, application CRUD, and session persistence after refresh were tested by the developer.
- Git history inspected for this review ends at `49f3593` on the current checked-out branch. The repository was clean before this evidence document was created.

**Missing evidence**

- This review did not independently make requests to the live sites. The deployment and production-flow claims above rely on the developer’s confirmation and repository documentation.
- Backup and restore, monitoring and alerting, and the production trusted-proxy/shared rate-limit setup remain unverified.

**Recommended next evidence**

- Save dated screenshots or a short screen recording of the live app and the backend health response. Do not expose real user data or secrets.
- Keep operational checks separate from feature checks; a successful deployment does not prove backups, monitoring, or all security settings.

## 8. Automate — PARTIALLY VERIFIED

**Evidence already present**

- `package.json`, `server/package.json`, and `client/package.json` provide repeatable commands for setup, development, tests, syntax checks, and builds.
- The backend and frontend test suites can be run with npm scripts; these are local, developer-started checks.

**Missing evidence**

- No `.github/` directory or GitHub Actions workflow was found. No scheduled task, CI/CD pipeline, automatic deployment workflow, or monitoring automation was found in the reviewed repository.
- Monitoring and alerting are explicitly unverified in the project status documents.

**Recommended next evidence**

- If the challenge expects automated checks, add a CI workflow as a separate approved task, then capture a successful workflow run. Until that exists and passes, do not claim CI/CD or GitHub Actions automation.
- Do not describe npm scripts as scheduled or unattended automation; they run when a developer invokes them.

## Evidence still to collect

- [ ] **Understand:** actual user-research notes, if research was conducted; otherwise a clear problem/user summary that is labeled as the team’s understanding rather than research.
- [ ] **Plan:** screenshot of the milestone plan or architecture, if the challenge accepts screenshots.
- [ ] **Build:** privacy-safe screenshots or a short recording of the live registration/login and dashboard flows.
- [x] **Test:** fresh backend, frontend, syntax, and production-build results recorded above for 4 December 2026. MongoDB integration tests were not run; run them only with the isolated `applytrack_test` setup if a fresh integration result is needed.
- [ ] **Review:** dated review checklist or reviewer sign-off with findings, fixes, and pending risks.
- [ ] **Document:** screenshot or link to the README and planning documents as displayed in the repository.
- [ ] **Ship:** screenshot or recording of the live frontend, health endpoint response, public repository, and the developer-tested production flows. Redact personal data.
- [ ] **Automate:** only if automation is later implemented, a passing CI workflow run. No such workflow is currently evidenced.
- [ ] **Operations:** evidence of backup and restore, monitoring/alerting, and trusted-proxy/shared rate-limit configuration after each has actually been checked.

## Overall status

The repository provides substantial evidence for planning, implementation, documentation, and shipping, with fresh local test/check/build results recorded above and production feature flows confirmed by the developer. Understanding and review have partial evidence, and automation is limited to manually invoked local scripts. User research, a formal review record, CI/CD, scheduled automation, monitoring, and several production operations checks are not evidenced as complete. MongoDB integration tests were not included in the fresh verification. This document is an evidence checklist, not a claim that all eight challenge stages or the challenge submission are complete.
