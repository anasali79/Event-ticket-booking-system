# AI Usage Log

This log records AI assistance phase by phase for transparency and reflection.

## Template Entry

- **Phase**: Phase X — <Title>
- **Date**: YYYY-MM-DD
- **What AI generated**: <Files, tests, boilerplate, or plans drafted with AI>
- **What I reviewed or changed**: <Checks run, corrections made, or decisions overridden>
- **What I learned**: <Key technical or process takeaways>

---

## Phase 0 — Repository Bootstrap

- **Phase**: Phase 0 — Repository bootstrap
- **Date**: 2026-12-12
- **What AI generated**: Installed `nutlope/hallmark` globally as requested, initialized the Git repository and `origin` remote, created `.agents/rules/project-rules.md`, monorepo skeleton folders (`backend/`, `frontend/`, `docs/`, `docs/screenshots/`, `prompts/.gitkeep`), `.gitignore`, `.editorconfig`, `docker-compose.yml`, `README.md` skeleton, and `docs/AI_USAGE_LOG.md`.
- **What I reviewed or changed**: Flagged the rule conflict between `nutlope/hallmark` / animated UI and `design-kit` (`design-rules.md` + `DESIGN_BRIEF.md`) before moving forward, and left `design-kit/` uncommitted pending user decision.
- **What I learned**: Checking rule conflicts early prevents rework in later frontend phases; explicit git staging keeps untracked design-kit files separate until approved.


## Phase 1 — Backend Foundation

- **Phase**: Phase 1 — Backend foundation
- **Date**: 2026-12-12
- **What AI generated**: Backend tooling (`package.json`, `tsconfig.json`, `jest.config.cjs`, `eslint.config.mjs`, `.prettierrc`, `.env.example`), unit/integration tests and implementations for `env`, `errors`, `constants`, `clock`, `errorHandler`, `asyncHandler`, `app`, `database`, and `server.ts`.
- **What I reviewed or changed**: Configured MongoDB Atlas connection strings in `backend/.env`; reviewed the Supertest CORS test catch (`origin` string vs array), diagnosed the Windows Node.js `c-ares` `querySrv ECONNREFUSED` issue (`127.0.0.1` loopback DNS fallback for `mongodb+srv://`), and addressed the initial 73.52% branch coverage gap until all suites reached 100%.
- **What I learned**: Passing a single string to `cors({ origin })` echoes it unconditionally instead of allow-list filtering; Node.js `c-ares` on Windows can fail `mongodb+srv://` lookups unless non-loopback DNS servers are present; coverage gates catch unreachable branches early.


## Phase 2 — Authentication & Authorisation

- **Phase**: Phase 2 — Authentication and authorisation
- **Date**: 2026-12-12
- **What AI generated**: Password hashing (`BcryptPasswordHasher`), deterministic `Clock`-based JWT service (`JwtTokenService`), Zod validators (`registerSchema`, `loginSchema`, `passwordRuleSchema`) + `validateBody`, Mongoose `UserModel` + `MongoUserRepository`, `AuthService`, `AuthController`, `createAuthRouter` with configurable rate limiting, `authenticate`/`authorize` middleware, `seedAdmin` + `seed-admin.ts`, and unit/integration test suites.
- **What I reviewed or changed**: Verified `express-rate-limit` named export (`rateLimit`) to remove deprecation warning; ensured `JwtTokenService` passes explicit `iat`/`exp` and `clockTimestamp` from `Clock` rather than wall-clock `Date.now()`; caught that Supertest trims trailing spaces from `Bearer   `, tightened `authenticate` with `/^Bearer\s+(\S+)$/`, extracted shared `toPublicUser`, and verified real MongoDB `11000` unique-index duplicate conflict + idempotent `npm run seed:admin`.
- **What I learned**: HTTP header normalization trims trailing whitespace before Express sees `Authorization`; testing `MongoUserRepository.create` directly against MongoDB verifies the unique-index race fallback even when service-level `findByEmail` catches sequential duplicates first.
