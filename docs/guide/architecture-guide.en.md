# DriveNet — Architecture and Working Rules (English edition)

> Source: the final guide `docs/guide/DriveNet-Architecture-Guide-KA.pdf` (15 pp., Georgian). This file is its faithful English translation, maintained as the **working knowledge for Claude Code and the team: read it before every development session.**
> **Precedence on conflict:** the guide (PDF / this file) > `docs/foundations.md` > other `docs/*.md`. Exception: product language — see "Repo notes".
> Items marked **[repo note]** record how this repo deliberately differs from, or refines, the guide (details: [ADR-0003](../adr/0003-final-guide-alignment.md)).

## 0 · What this is and how to use it

DriveNet connects the three sides of learning to drive in Georgia: the **student**, the **instructor** and the **driving school**. One backend, one monorepo, five clients: student web + app, partner portal + app, Super Admin. Money: pay with **BOG iPay**, pay out with **BOnline**. Data: **Firestore, reached only through the API**.

### Seven golden rules (for Claude Code and for me)

1. **Plan first, then code:** invariant, failures, indexes, owner module, open questions — build only after the plan is confirmed.
2. **The feature is free, the foundation is strict:** principles never limit what a feature does; on a conflict with a principle we stop and ask.
3. **Contract first:** the endpoint goes into OpenAPI before the code. Additions only.
4. **A changeable rule is definition/config**, not a number scattered in code.
5. **Test → code → gates** in small steps; money and permission code gets a double review.
6. **Definition silent → write "open"** and return the question. Never invent.
7. **Code language is English:** identifiers, comments, logs, error codes, test names. User-facing text lives only in the i18n catalog.

### Decisions (ADR)

| #   | Decision                                                                          | Status    |
| --- | --------------------------------------------------------------------------------- | --------- |
| 1   | 3 deployables from one codebase: `api` · `admin` · `jobs`                         | accepted* |
| 2   | Ledger on Firestore + BigQuery export; revisit if financial reporting outgrows it | accepted* |
| 3   | Search: per-city listing cache + materialised availability (no search service)    | accepted* |
| 4   | Admin: IAP + MFA — "hidden URL" is not protection                                 | accepted* |
| 5   | Error handling: Error Reporting + Crashlytics + own Incident Center               | accepted* |
| 6   | Region: Cloud Run + Firestore in one region, close to Georgia                     | open      |
| 7   | Phone + password sign-in: custom token vs synthetic email                         | open      |
| 8   | SMS and email provider                                                            | open      |
| 9   | Mobile build: Expo EAS vs bare                                                    | open      |
| 10  | Video: Transcoder → HLS; protection level (DRM)                                   | open      |
| 11  | Theory content management (tickets, video): admin screen vs import script         | open      |

\* A recommendation that can be changed.

---

## 1 · Architecture

### 1.1 The whole system (100 000 users)

```
Clients ── HTTPS /v1 · OpenAPI · Firebase JWT · Idempotency-Key ──▶  [Edge: LB + Cloud Armor, on demand]
  student web · partner portal · Super Admin (Next.js on Firebase App Hosting)
  student app · partner app (React Native; store releases, kill switch)

Cloud Run — one codebase, one image, 3 deployables
  api    (public, autoscale)      M1–M7 endpoints
  admin  (IAP + MFA, own IAM)     M8 + admin endpoints
  jobs   (private, OIDC)          /internal/jobs handlers
  ┌──────────── modules ────────────┐
  │ M1 Identity   M2 Partners  M3 Marketplace  M4 Money │
  │ M5 Learning   M6 Routes·Sim  M7 Notify   M8 Admin   │
  └─ kernel (AppError · Money · Clock) · platform (principal · idempotency · outbox · config · logger) ─┘

Data & services
  Firestore (deny-all, PITR, TTL, + config/definitions)      Cloud Storage + CDN (files, video, static bundles; signed URL)
  Cloud Tasks + Scheduler (jobs, retry, sweeper, nightly/monthly, zone Asia/Tbilisi)
  Firebase Auth (+Phone) · FCM · App Check · Crashlytics     Secret Manager
  Logging · Error Reporting · Monitoring → alerts: M8 Incident Center + independent email/SMS
  BigQuery export (finance, analytics)
  External (behind adapters): BOG iPay · BOnline · Google Maps Platform · SMS · email
```

- **Read path:** client → CDN / Cloud Run → listing document → response.
- **Write path:** JWT → `can()` → idempotency → one transaction (+ job record) → response → job → adapter.
- **Scale assumption (not a fact):** 100 000 users, ≈ 20 % concurrent is the upper bound; the real peak is probably lower (exam season, promotions). k6 sets the real target before launch.

**Growth ladder — added only when measurement demands it.** Level 0 (today): Cloud Run + Firestore + Tasks, CDN, per-city listing cache. Level 1 (ready): Load Balancer + Cloud Armor, Memorystore for hot reads. Level 2 (only if needed): split read/write services, Pub/Sub.

### 1.2 Modules, data ownership, deployables

| Module         | Owns (collections)                                  | Functions                                  | External            | Patterns                                       |
| -------------- | --------------------------------------------------- | ------------------------------------------ | ------------------- | ---------------------------------------------- |
| M1 Identity    | person · workspace · membership · permissions · OTP | STU-01–04, 29, 33, 35 · PAR-01, 04, 06, 17 | Firebase Auth · SMS | policy `can()` · IdentityProvider port         |
| M2 Partners    | application · document · vehicle · team · package   | PAR-02, 03, 05, 07, 10, 14, 15, 25         | Cloud Storage       | state machine · draft · signed URL             |
| M3 Marketplace | listing · slot · hold · booking · schedule          | STU-15–22, 24–28 · PAR-08, 09, 19, 20      | —                   | create-only ID · state machine · listing       |
| M4 Money       | ledger · payment · payout · split                   | STU-23 · PAR-16, 22, 26                    | BOG iPay · BOnline  | append-only ledger · port · outbox             |
| M5 Learning    | course · enrollment · attempt · progress            | STU-10–14, 30                              | CDN · Transcoder    | state machine · signed URL · static bundle     |
| M6 Routes·Sim  | route · session · invoice                           | STU-31, 32 · PAR-11, 18, 21, 27, 28        | Google Maps         | Value Object · state machine · job             |
| M7 Notify      | mapping · template · delivery · inbox               | STU-05, 33                                 | FCM · SMS · email   | channel adapter · outbox                       |
| M8 Admin       | approval queue · audit · incidents · config         | ADM-01–09 · STU-26, 34                     | Cloud Monitoring    | reuses module use cases · audit in the same tx |

The three deployables share one image; an environment variable selects the entry. **Why:** one code, one deploy, one test suite — but a failure on one side does not spread: a test-taking peak cannot stop admin or payments, and jobs have no public address. **[repo note]** The code is organised for the three roles; we start with a single deployable and split when M8 and production hardening need it.

### 1.3 Design patterns on the map

1. **Contract-first** — OpenAPI is the only source; old app versions never break.
2. **Policy · principal** — permission in one function; principal cached per instance, invalidated by a version.
3. **Idempotency** — retry and double-tap = one effect.
4. **Modular monolith** — one service, boundaries in code.
5. **Ports & adapters** — the outside world behind an interface (timeout · retry · circuit breaker).
6. **Outbox job** — the effect is never lost; a sweeper re-queues stuck jobs.
7. **create-only ID · state machine · ledger** — correctness on Firestore without unique constraints.
8. **Listing / read model** — search never touches the database filters: per-city cache + CDN bundle.
9. **Signed URL** — files and video bypass the API.
10. **Declarative config** — a rule changes without code, versioned.
11. **Observability** — traceId, Incident Center, alerts on symptoms.
12. **Stateless autoscale** — growth by adding instances.

---

## 2 · Functional map (trees per role)

Tree: platform → area (+ module) → cluster → function. **We build along the tree: one area together.** Phase 1 = launch (theory · languages · payment), phase 2 = booking and the rest. The phase split is our decision; the functional document does not define phases. ADM functions are proposals from the architecture (the functional document does not describe Super Admin screens yet) and need refinement.

### 2.1 🎓 Student (STU) and public (PUB)

| Area (module)                  | Clusters → functions                                                                                                 | Phase |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ----- |
| 🏠 Home & navigation (client)  | home: STU-05, 06, 07 · navigation: STU-08, 09                                                                        | 1     |
| 🔐 Sign-in & account (M1 · M7) | register/sign-in: STU-01, 02, 35 · recovery: STU-03, 04 · profile: STU-29 · settings/language: STU-33 · info: STU-34 | 1     |
| 🎓 Theory (M5)                 | course: STU-10, 11 · tickets/test: STU-12, 13 · signs: STU-14 · progress: STU-30                                     | 1     |
| 💳 Payment (M4)                | STU-23 (course purchase)                                                                                             | 1     |
| 🌐 Landing (client)            | PUB-01, PUB-02 (⏳ to be filled)                                                                                     | 1     |
| 🗓️ Search & booking (M3)       | field: STU-15–18 · city: STU-19–22                                                                                   | 2     |
| 📅 My lessons (M3 · M4)        | schedule: STU-27, 28 · cancel/reschedule: STU-24, 25 · problem: STU-26                                               | 2     |
| 🗺️ Routes (M6)                 | STU-31, 32                                                                                                           | 2     |

### 2.2 👨‍🏫 Instructor (PAR) — independent and school instructor

| Area (module)                            | Clusters → functions                                                                                                     | Phase |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----- |
| 🚪 Sign-in & registration (M1 · M2 · M7) | role/sign-in: PAR-01, 06 · independent registration: PAR-02 · school-instructor activation: PAR-04 · first steps: PAR-05 | 2     |
| 🏠 Home (M3 · M1)                        | PAR-19 (next lesson, role switch)                                                                                        | 2     |
| 📅 Schedule (M3)                         | PAR-20 (package 2)                                                                                                       | 2     |
| 🗺️ Routes & simulator (M6)               | routes: PAR-21 · simulator in lesson: PAR-28 · statistics/invoice: PAR-27                                                | 2     |
| 🚗 Fleet (M2)                            | PAR-25 (independent only)                                                                                                | 2     |
| 💰 Finance & account (M4 · M1)           | finance: PAR-26 (package 2) · my account: PAR-22                                                                         | 2     |
| 🧭 Menu/navigation (client)              | PAR-23, 24                                                                                                               | 2     |

### 2.3 🏫 Partner — driving school (PAR)

| Area (module)                            | Clusters → functions                                                                                   | Phase |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----- |
| 🚪 Registration & sign-in (M1 · M2 · M7) | role/sign-in: PAR-01, 06 · school registration: PAR-03 · team activation: PAR-04 · first steps: PAR-05 | 2     |
| 🏠 Home & schedule (M3 · M4 · M6)        | home: PAR-08 · schedule: PAR-09 (package 2)                                                            | 2     |
| 👥 People (M2 · M1)                      | instructors: PAR-10 · team & permissions: PAR-17                                                       | 2     |
| 🚗 Fleet & routes (M2 · M6)              | fleet: PAR-15 · routes: PAR-11                                                                         | 2     |
| 💰 Finance & statistics (M4 · M6)        | finance: PAR-16 (package 2) · simulator statistics: PAR-18                                             | 2     |
| 🏫 Account & package (M2)                | account/branches: PAR-14 · package change: PAR-07                                                      | 2     |
| 🧭 Menu/navigation (client)              | PAR-12, 13                                                                                             | 2     |

### 2.4 🛡️ Super Admin (ADM) — proposed

| ID     | Function                  | Scope (direction)                                                                                          | Module       | Phase |
| ------ | ------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------ | ----- |
| ADM-01 | Approval queue            | applications (PAR-02/03), vehicles (pending), package change 1→2; the admin claims a task in a transaction | M8 · M2      | 2     |
| ADM-02 | Support                   | "instructor did not show" (STU-26), payout hold, issues                                                    | M8 · M3 · M4 | 2     |
| ADM-03 | Audit log                 | every admin action: who · what · when · previous/new value (immutable)                                     | M8           | 1     |
| ADM-04 | Incident Center           | errors, failed jobs, payment anomalies, user reports; severity, ack/resolve                                | M8           | 1     |
| ADM-05 | Payments · reconciliation | payment statuses, comparison with BOG, "paid but no booking", refunds                                      | M8 · M4      | 1     |
| ADM-06 | Users · roles             | search, profile, permissions, block; MFA for admins                                                        | M8 · M1      | 1     |
| ADM-07 | Finance · analytics       | revenue, commission, payouts, invoices; BigQuery export                                                    | M8 · M4      | 2     |
| ADM-08 | Config · kill switch      | deadlines, thresholds, feature flags, minimum app version; checkout/payout kill switch                     | M8           | 1     |
| ADM-09 | Theory content            | tickets, signs, videos: import/edit, versioning (open: ADR #11)                                            | M8 · M5      | 1     |

Access: personal account + mandatory MFA, behind IAP, separate deployable (`admin`).

---

## 3 · Principles: 12 hard rules + 13 advice

**Hard = a CI gate checks it; a red gate means the work is not finished.** Advice = review/test. Numbers (`P#`) are stable; cite them in code and PRs. A feature's definition (requirements) is primary and is not limited by principles; if it conflicts with a hard rule, stop and ask.

### 3.1 🔒 12 hard rules

| P        | Rule                                                                                                                                                                             | What checks it                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| P1       | Contract-first, additions only — OpenAPI is the only source; types and api-client are generated; the API only grows                                                              | OpenAPI diff: a breaking change fails; the generated client must compile                                   |
| P3 · P18 | Module boundaries and layer direction — a module exposes only `index.ts`; domain ← application ← infrastructure; no cycles, no global mutable state                              | dependency-cruiser / boundaries lint                                                                       |
| P4       | Firestore only through the API — Rules = deny-all; clients never touch the database                                                                                              | rules test; client Firestore SDK banned in `apps/` and `packages/`                                         |
| P6       | Idempotency — `Idempotency-Key` (scope: key + principal + endpoint + body hash; TTL; in-flight lock) or create-only ID                                                           | every POST/PUT/PATCH/DELETE requires the key; duplicate → same response                                    |
| P7       | No external call inside a transaction — reads first, then writes                                                                                                                 | only repositories reachable inside `uow.run`; adapter import in application is red                         |
| P8 · P11 | Side effects as outbox jobs; the outside world behind ports — record in tx → enqueue after commit (task = jobId) + sweeper; unknown result → read the status, never resend money | SDK/adapter imports only in `infrastructure/` and `jobs/`; sweeper test (crash between commit and enqueue) |
| P9       | Status only via a state machine — a transition table; no free UPDATE                                                                                                             | direct `status` assignment banned (lint); transition-table test per machine                                |
| P10      | Money append-only — integer tetri; double entry, sum = 0; fix by a reversing entry                                                                                               | `Money` branded integer; ledger repository has no update/delete; property test: sum = 0                    |
| P13      | One error model — `AppError` → problem+json `{code, traceId, retryable}`; expected failure is a value                                                                            | no business `throw` of raw errors; contract test: every error is problem+json                              |
| P14      | Georgian time — instants in UTC; business day, schedule, nightly/monthly jobs in Asia/Tbilisi (UTC+4, no DST); `Clock` injected                                                  | `Date.now()` / `new Date()` banned in domain/application; day-boundary test                                |
| P15      | Security — secrets in Secret Manager; no PII/token/code in logs; admin MFA; signed URLs; App Check; least privilege                                                              | secrets scan · dependency audit · log-redaction test · cross-tenant matrix · admin MFA test                |
| P19      | Strict TypeScript + zod — no `any`; branded types (money, IDs); discriminated unions for status; external data validated at the boundary                                         | `strict`, no-explicit-any; untyped body banned                                                             |

**[repo note]** P13: the repo's idiom is a thrown typed `AppError`; we therefore forbid **bare `new Error`** for expected failures in `modules/**`. P14 gate applies to all of `apps/api/src` except `shared/clock.ts`. P7/P8/P11: `modules/*/(domain|application)` never import `shared/infrastructure`.

### 3.2 💡 13 advice items

P2 the server decides (price, permission, payment result, cancellation — on the server; e2e + review) · P5 read scenario first (limit + index + cursor; indexes in code + emulator test) · P12 definition ≠ engine (deadlines, thresholds, texts → definition/config, versioned) · P16 clean code (small functions, English, comment = "why") · P17 simplest solution (abstract on the third use; new service/library only with an ADR) · P20 pure core (logic = pure functions) · P21 tests by risk · P22 design for failure (timeout, backoff, fail fast, graceful degradation) · P23 observability (structured log + traceId; alert on symptoms) · P24 scale (stateless; measured; load test before launch; cost alerts) · P25 small, reversible changes (small PRs, kill switch, rollback) · P26 decisions recorded (ADR) · P27 continuous small refactoring.

---

## 4 · Repository structure — one repo, every app, one backend

Target layout of the guide:

```
drivenet/                      # one GitHub repo · pnpm workspaces
├─ apps/
│  ├─ web-student/ web-partner/ web-admin/     # Next.js (admin behind IAP + MFA)
│  └─ mobile-student/ mobile-partner/          # React Native
├─ services/api/src/
│  ├─ entry/                  # api.ts · admin.ts · jobs.ts — assembly only
│  ├─ modules/<name>/         # http · application · domain · infrastructure · definition.ts · index.ts
│  ├─ kernel/                 # AppError · Result · Money · Clock · ids (framework-free)
│  └─ platform/               # principal · idempotency · outbox · config · logger · incidents
├─ packages/
│  ├─ contracts/ · api-client/                 # openapi.yaml + generated client
│  ├─ features/<name>/        # headless logic: hooks, view-models (web + mobile)
│  ├─ schemas/ · i18n/ · tokens/ · ui-web/ · ui-native/ · config/
├─ infra/ (terraform · firebase rules/indexes · cloudbuild)
├─ docs/ (principles · adr/ · modules/ · functions-map)
├─ CLAUDE.md
└─ .claude/ (commands · agents · settings)
```

**[repo note] Actual layout:** `services/api` → `apps/api`; `web-student|partner|admin` → `apps/web` (route groups; admin is split out later if its security surface requires); `packages/features` → `apps/*/src/features/*` until a second surface needs them; `ui-web|ui-native` → `packages/ui`; `contracts` + `api-client` → `packages/api-client` (OpenAPI in `openapi/v1.yaml`).

**Import direction:** `apps/*` → `packages/features` → `api-client` → `contracts`. `services/api` → `contracts` (types). `services ↔ apps`: never. `module ↔ module`: only through `index.ts`.

**Naming:** files kebab-case (`cancel-lesson.usecase.ts`); tests beside the file (`*.test.ts`); no default exports; barrels only in a module's `index.ts`; a file ≈ up to 200 lines (soft limit); English names in the domain language (`Lesson`, `Slot`, `Payout`).

**Adding a feature — in this order:** 1. `contracts` endpoint (additive) → 2. `api/modules/X`: domain → use case → http → 3. regenerate api-client → 4. feature hook → 5. screen (thin) + i18n keys → 6. tests + gates.

---

## 5 · Backend — how it is built

Rules are not repeated here: `P#` refers to §3.

### 5.1 Request pipeline (middleware order)

1. traceId (request context) → 2. authN (JWT · App Check) → 3. principal (per-instance cache) → 4. idempotency (key + body) → 5. zod validation → 6. use case (one transaction). An error at any stage → `AppError` → problem+json; an unexpected error → 500 + incident.

### 5.2 Layers (identical in every module)

| Layer            | Contains                                                     | Must not                    |
| ---------------- | ------------------------------------------------------------ | --------------------------- |
| `http`           | route, controller, zod, DTO ↔ use case                       | business rules, database    |
| `application`    | one use case per file; transaction; port calls; `outbox.add` | Firestore SDK, HTTP         |
| `domain`         | pure TS: rules, state machine, Value Objects, policy         | I/O, time, SDKs, frameworks |
| `infrastructure` | repositories (Firestore), adapters (BOG, Maps, SMS)          | business decisions          |

### 5.3 The reference use case — every use case is written like this

```ts
// modules/lessons/application/cancel-lesson.usecase.ts
export const cancelLesson =
  (d: Deps) =>
  async (cmd: CancelLesson, p: Principal): Promise<Result<Cancelled>> => {
    if (!can(p, "lesson.cancel", cmd.lessonId)) return err(forbidden()); // P2 authorization
    return d.uow.run(async (tx) => {
      // P7 one transaction
      const lesson = await d.lessons.get(tx, cmd.lessonId); // 1. all reads first
      if (!lesson) return err(notFound("lesson"));
      const policy = await d.config.cancellation(tx, lesson.policyVersion); // P12 versioned policy
      const decision = decideCancellation(lesson, policy, d.clock.now()); // P20 pure function
      if (!decision.ok) return err(decision.error);
      d.lessons.save(tx, transition(lesson, "cancelled")); // 2. then writes · P9
      d.ledger.refund(tx, lesson, decision.refund); // P10 append-only
      d.outbox.add(tx, job("notify.lesson_cancelled", lesson.id)); // P8 side effect as a job
      return ok({ refund: decision.refund });
    });
  };
```

✓ do: inject deps (uow, repos, clock, outbox); keep rules as pure functions tested without mocks; expected failure = `err(...)`. ✗ don't: `Date.now()`, `fetch`, SDKs in domain; read another module's collections directly; external call inside `uow.run`; throw on a business rule.

**Cross-module transactions (ADR-0003, proposed):** a module owns its collections; a use case may span modules in one transaction only when the other module exposes, through its `index.ts`, a command that accepts the ambient `tx` (e.g. `ledger.refund(tx, …)`). The calling use case owns the transaction. Where atomicity is not required, use the outbox (eventual consistency). Confirm on the first M3×M4 use case.

### 5.4 Outbox — effects are never lost (P8)

The use case writes the data and a job record in one transaction → after commit, enqueue to Cloud Tasks (task name = jobId, so duplicates collapse) → an idempotent handler under `/internal/jobs` runs the adapter. A **sweeper** (Scheduler, about once a minute) re-enqueues jobs stuck in `pending`. Failure after retries → job `failed` + incident.

### 5.5 Idempotency (P6) — the full rule

Key: `hash(principal + endpoint + Idempotency-Key)`. Stored: body hash · status (in-flight / done) · response · TTL (config). Same key + different body → 422. Same key still in flight → 409 + retry-after. For "once" business objects use a create-only ID (slot = person + date + slot).

### 5.6 Authorization (P2)

`Principal = { userId, workspaceId, role, permissions, entitlements }`; cached per instance, invalidated by `permissionVersion`. `can(principal, action, resource)` is a pure function with a matrix test. `workspaceId` comes from the principal, never from the body; repositories are always tenant-scoped.

### 5.7 Firestore conventions (P4, P5, P12)

Root collection + owner field; one screen = one read; `schemaVersion` on every document; new fields optional with a default; migration = expand → migrate → contract; indexes in code (`firestore.indexes.json`) + test; TTL for hold, OTP and idempotency; history (ledger, audit) is never deleted; search from a per-city listing cache, not a combination of database filters.

### 5.8 Definition and config (P12)

`definition.ts` — declarative, in code (steps, transitions). A config document — schema-validated, versioned, effective-dated. `GET /v1/config` gives clients texts, deadlines, kill switches and the minimum app version. A record stores the version it used.

### 5.9 Errors — one model (P13)

| HTTP      | code                                                 | Client does                           |
| --------- | ---------------------------------------------------- | ------------------------------------- |
| 400       | `validation_failed`                                  | show field errors                     |
| 401 · 403 | `unauthenticated` · `forbidden(reason)`              | sign in · "no permission"             |
| 404       | `not_found`                                          | "not found" screen                    |
| 409       | `slot_taken` · `hold_expired` · `invalid_transition` | alternatives · choose again · refresh |
| 412 · 429 | `version_mismatch` · `rate_limited`                  | reload · try shortly                  |
| 503       | `dependency_unavailable` (retryable)                 | "try again" + traceId                 |

**[repo note]** `internal_error` (500) is added for bugs; `429` is `retryable=false`. See ADR-0001.

### 5.11 Three foundation conventions — flexibility (cheap now, expensive later)

These are the one-way doors: decided now, applied from the first module, because changing them later means migrating live data.

1. **Base fields on every document:** `id` (opaque, no business meaning) · `workspaceId` · `schemaVersion` · `version` (optimistic concurrency) · `createdAt` / `updatedAt` (UTC). A business-meaningful ID only where uniqueness is required (slot, payout — create-only). Status instead of deletion; history (ledger, audit) is never deleted.
2. **One event shape in the outbox:** every job is an event `{ id, type, version, occurredAt, aggregateId, payload }`, where `type` names the event (e.g. `lesson.cancelled`). A new feature (notification, analytics, integration) is a new consumer; the producing code does not change.
3. **Tenant-scoped repository from the first module:** a repository cannot be created without a `workspaceId`; `workspaceId` comes from the principal, never from the body; a cross-tenant test runs on every resource.

Deliberately **not** decided now (YAGNI, P17): a read-model rebuild pattern (when the first projection — M3 listing — is built), BigQuery export (when reports are needed), extra ADRs. Repository ports, a generic ledger, permissions as data and additive-only API already exist or are already rules.

### 5.10 API standards (web = mobile = admin)

Auth: Firebase ID token as `Authorization: Bearer`, verified by the service. Workspace: `X-Workspace-Id`. Writes: `Idempotency-Key`. Lists: `cursor` + `limit` (no offset). Time: UTC ISO-8601 + business date in Asia/Tbilisi; money: integer tetri + currency. Versioning: `/v1`, additions only; minimum app version lives in config.

---

## 6 · Testing and release reliability

How we know the product will run without problems (P21–P25).

### 6.1 Test levels

| Level       | What it checks                                                                                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| unit        | domain rules, every state-machine transition, refund/ledger (property-based), hooks, zod schemas                                                                                                       |
| integration | repository + transaction on the Emulator Suite: duplicate request, **N parallel bookings → exactly one wins**, crash between commit and enqueue → sweeper repairs, BOG callback duplicate/out-of-order |
| contract    | OpenAPI lint + diff (additions only); the generated client compiles; MSW from OpenAPI on the frontend                                                                                                  |
| security    | Rules deny-all test; cross-tenant matrix on every resource; dependency and secrets scan                                                                                                                |
| e2e         | critical path: register → buy course → test (phase 1); book → pay → cancel (phase 2)                                                                                                                   |
| load        | k6 on staging: browse, test, booking, payment callback; thresholds: p95, error rate                                                                                                                    |

### 6.2 CI gates (every PR; red = no merge)

lint (types · arch rules) → unit → integration (Emulator) → contract (OpenAPI diff) → build (image) → staging (e2e smoke). In this repo: `pnpm gates` (format, lint, typecheck, architecture, tests, api contract), `pnpm test:integration`, `pnpm test:e2e`, `pnpm test:load`.

### 6.3 Error handling

Backend: expected failure → `err(AppError)`; unexpected → 500 + incident (P13). Every external call has a timeout; retry only on idempotent calls; circuit breaker on BOG (P22). Client: one error boundary; `code → behaviour` table; `retryable` → "try again". Show the user the `traceId` for support.

### 6.4 Definition of Ready (before launch)

CI green; k6 thresholds passed · staging soak without incident · BOG sandbox e2e: success, decline, **duplicate callback** · rollback rehearsal; backup-restore rehearsal · a test incident reached admin and email · security checklist (Rules, secrets, IAP + MFA).

### 6.5 Problem reporting — Incident Center (ADM-04)

Errors, bugs and problems on the live product → admin + notification.

- **Sources:** backend (500, failed job, payment anomaly) · web (JS error, failed API call) · mobile (Crashlytics + `POST /v1/client-errors`) · users ("report a problem" with traceId, app version, device) · infrastructure (Cloud Monitoring alerts).
- **Store:** `incidents` — fingerprint = hash(code + route + stack-top); count, firstSeen, lastSeen, severity, status (open → ack → resolved), release, sample traceId.
- **Notify only on:** a new fingerprint · a regression after resolved · a count threshold — no spam. Severity: **critical** — payment/ledger/outbox failure, 5xx spike · **high** — job exhausted retries · **medium/low** — client errors. High/critical → push (FCM); low/medium → email digest.
- **Independent channel:** Cloud Monitoring → email/SMS, because if the API is down the Incident Center cannot warn anyone.
- Client errors are rate-limited, sampled and contain no PII.

### 6.6 Release safety

Backend: Cloud Run revision with traffic split; rollback = previous revision. Web: instant rollback. Mobile: no store rollback → **kill switch + minimum version** from config. Risky features behind a config flag; separate kill switches for checkout and payout; every release carries a tag so an incident shows which release introduced it.

---

## 7 · External services

Every external service sits behind an adapter (P11). Phase = from when it is needed.

| Group        | Service                                           | Purpose                                      | Phase                   | Port / protection                 |
| ------------ | ------------------------------------------------- | -------------------------------------------- | ----------------------- | --------------------------------- |
| Google Cloud | Cloud Run                                         | the API's 3 deployables                      | 1                       | —                                 |
|              | Firestore                                         | main database; PITR, TTL                     | 1                       | —                                 |
|              | Cloud Storage + CDN                               | files, video, ticket bundles (signed URL)    | 1                       | —                                 |
|              | Cloud Tasks + Scheduler                           | jobs, retry, sweeper, nightly/monthly        | 1                       | —                                 |
|              | Secret Manager                                    | secrets (never on clients)                   | 1                       | —                                 |
|              | Cloud Build + Artifact Registry                   | CI/CD, images                                | 1                       | —                                 |
|              | Logging · Error Reporting · Monitoring            | logs, errors, alerts (independent channel)   | 1                       | —                                 |
|              | Identity-Aware Proxy                              | protects Super Admin                         | 1                       | —                                 |
|              | Transcoder API                                    | video → HLS (ADR #10)                        | 1                       | port                              |
|              | BigQuery                                          | Firestore export: finance, analytics         | 2                       | —                                 |
|              | Cloud Armor + LB                                  | rate limit (on demand)                       | 2                       | —                                 |
| Firebase     | Authentication (+ Phone; MFA = Identity Platform) | sign-in, token                               | 1                       | IdentityProvider                  |
|              | FCM                                               | push                                         | 1                       | Notifier                          |
|              | Crashlytics                                       | mobile crashes                               | 1                       | —                                 |
|              | App Check                                         | protects the API from bots                   | 1                       | —                                 |
|              | App Hosting                                       | Next.js web (SSR/ISR)                        | 1                       | —                                 |
| External     | BOG iPay                                          | customer payment (card, Apple/Google Pay)    | 1 (course) · 2 (lesson) | PaymentProvider · circuit breaker |
|              | BOnline                                           | nightly partner payout                       | 2                       | PayoutProvider                    |
|              | Google Maps Platform                              | routes, map                                  | 2                       | MapsProvider · budget alert       |
|              | SMS provider                                      | OTP, notifications (ADR #8, open)            | 1                       | SmsProvider                       |
|              | Email provider                                    | admin alerts, school recovery (ADR #8, open) | 1                       | EmailProvider                     |
|              | App Store · Google Play                           | app releases                                 | 1                       | —                                 |
|              | Expo EAS (ADR #9)                                 | mobile build                                 | 1                       | —                                 |
|              | GitHub                                            | code, PRs, review                            | 0                       | —                                 |
|              | k6 · Playwright · Maestro                         | load · web e2e · mobile e2e                  | 1                       | —                                 |

A new external service needs an ADR, a port and a fake adapter for tests. If a provider changes, only the adapter changes.

---

## 8 · Development sequence

Two product phases plus a foundation. Each phase ends with a working, testable slice, and we do not start a phase without the previous phase's gates.

**0 · Foundation (no product).** Repo, monorepo, CI gates, environments (dev / staging / prod), minimal Terraform, `CLAUDE.md` + `docs/` + lint boundaries · `contracts` pipeline → api-client; `i18n`, `tokens` · kernel + platform: AppError, Result, Money, Clock, principal, idempotency, **outbox + sweeper**, config, logger, incidents · M1/M7/M8 skeletons (Firebase Auth, `can()`, OTP, audit + **Incident Center**) · one complete reference module vertical that the rest follow.

**Phase 1 · Launch: theory · languages · payment.**
Backend: M1 full (register, sign-in, recovery, profile, settings, language) · M5 (course, enrollment, tickets, quick test with a server timer, signs, progress) · M4 (BOG iPay for course purchase, ledger, reconciliation, kill switch) · M7 (OTP, push) · M8 (Incident Center, users, payments view, config/kill switch, content import).
Clients: web-student + mobile-student: STU-01–14, 23, 29, 30, 33–35 · landing (PUB-01) · minimal admin · i18n (languages beyond the first are catalogs; which — open) · directions "field/city" (STU-07) show "coming soon".
Stop point: Definition of Ready (§6.4) + BOG sandbox + a load test at the theory peak.

**Phase 2 · Booking and the rest** (in this order): 1. **Partners:** M2 (registration, documents, fleet, team, package) + M8 approvals → web-partner · 2. **Search and schedule:** M3 listing (per-city cache) + materialised availability → STU-15–22 · 3. **Booking and payment:** create-only slot + hold + M4 → double booking impossible (parallel test) · 4. **Cancel · reschedule · "did not show":** policy version, preview, payout hold (STU-24–28) · 5. **Payouts:** split, BOnline nightly job, reconciliation → PAR-16, 22, 26 · 6. **Routes and simulator:** M6, invoice, statistics (simulator rules are a separate document, not yet available) · 7. **Partner mobile** (mobile-partner), full notification mapping, BigQuery analytics.
Stop point: booking-peak load test · concurrency tests · payout dry run on the BOnline sandbox.

### A feature that is not on the map yet

1. **Which data does it touch?** An existing module's data → a new use case in that module.
2. **A new data owner?** A new concept (not part of an existing one) → a new module, only via an ADR.
3. **A new external system?** → port + adapter + a fake for tests + ADR.
4. **Does it touch money, permission or status?** → P9 / P10 / P2 strictly + double review.
5. **Is it a changeable rule?** → definition/config, not code.
6. The feature is added to the function tree (`docs/functions-map.md`) in the same PR.

**Claude Code stops and asks when:** the feature contradicts a principle · the definition is silent (deadline, limit, tariff, rule → write "open", never invent) · a new module, external service or breaking API change is needed · a data migration is needed (expand → migrate → contract) · two reference paths contradict each other.

### Open questions about the product (they change the M3 / M4 / M6 design)

What the simulator physically is (PAR-28 is a separate document, not yet available) · who receives the money when a booking is with a school instructor (school or instructor; bank details are not in the registration fields) · deadlines and numbers (hold time before payment, "in time" for cancellation, DriveNet commission, simulation tariff) · rating (who rates and when, #5) · what in theory is free vs paid (#9) and who adds tickets and videos · guest mode: can a guest book (#1) · which languages besides the first.
