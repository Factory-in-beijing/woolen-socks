# ADR-0003 — Final architecture guide: adoption, repo-layout mapping and foundation decisions

Status: accepted (decisions 1–6, 8) · **proposed** (decision 2 — confirm on the first cross-module use case) · Date: 2026-12-01 · Source: `docs/guide/DriveNet-Architecture-Guide-KA.pdf` (15 pp.)

## Context

The team agreed a final guide: foundations (stack, one backend, modular monolith, contract-first), **12 hard rules enforced by gates + 13 pieces of advice**, role-based function trees, phases, and an Incident Center. The repo (Phase 0) was built on the earlier Visual Guide and v6, with 27 equal principles. This ADR records how the repo adopts the final guide and which foundation decisions were fixed. Everything else is settled while building, per feature, through new ADRs.

## Decisions

1. **The guide PDF is the top source.** Principle numbers `P1…P27` stay stable (code and docs cite them). The 27 split into 12 hard (gate-enforced) and 13 advice (review/test). `docs/foundations.md` is the working summary.
2. **Cross-module transactions (proposed).** A module owns its collections; only its own code writes them. A use case may span modules in one transaction when the other module exposes, through its `index.ts`, a command that accepts the ambient transaction handle (e.g. `ledger.refund(tx, …)`). The calling use case owns the transaction; no module reads or writes another module's collections directly. Where atomicity is not required, use the outbox and accept eventual consistency. _Reason:_ the guide's reference use case (cancel lesson + refund) otherwise contradicts P3. _Confirm on the first M3×M4 use case._
3. **Deployment roles.** The API codebase is organised so that three roles — `api` (public), `admin` (IAP + MFA, own IAM), `jobs` (private, OIDC) — can be started from one image. We start with a single deployable and split when M8 and production hardening need it.
4. **Ledger on Firestore** (append-only, double entry, integer tetri), with a BigQuery export for reporting later. Revisit if financial reporting outgrows it.
5. **Instructor search** is served from a per-city listing read model (cached/CDN) plus materialised availability; booking itself uses create-only slot documents. Details are settled in the M3 plan.
6. **Language.** English-only first release (ADR-0001) stays; it supersedes the guide's "ka by default". Docs stay Georgian, ADRs English.
7. **Repo layout mapping** (guide → repo): `services/api`→`apps/api`; `web-student|partner|admin`→`apps/web` route groups (admin split out later if its security surface requires); `packages/features`→`src/features/*` until a second surface needs them; `ui-web|ui-native`→`packages/ui`.
8. **Gates added for the hard rules** (see `docs/foundations.md` §3): P13 (no bare `throw new Error` in `modules/**`), P14 (no ambient clock in `apps/api/src` except `clock.ts`), P7/P8/P11 (`modules/*/(domain|application)` never import `shared/infrastructure`). Known gaps are listed in `foundations.md` §3.1 and are closed together with the first feature that touches them.

## Reconciliations with the guide

- The guide says "business `throw` is forbidden in domain/application". The repo's idiom is `AppError` (typed, problem+json). We therefore forbid **bare `new Error`** for expected failures and keep `AppError` as the one failure type (P13 as the repo implements it).
- The guide names tools (dependency-cruiser, Spectral, oasdiff, gitleaks) as recommendations. The repo already uses dependency-cruiser and its own additive-only diff; Spectral/gitleaks are adopted only when their gap is closed.

## Open (new ADR when needed)

Region · phone+password sign-in (custom token vs synthetic email) · SMS/email provider · mobile build (EAS vs bare) · video protection · theory-content management · TTL and cache values · verification of IAP with Firebase App Hosting, OIDC for Cloud Tasks and Cloud Run traffic splitting against the official docs.
