# DriveNet

A driving-licence theory platform for Georgia. One pnpm monorepo (TypeScript strict): one backend, several clients.

## Repository map

| Folder                | What it is                                                                | Deploys to           |
| --------------------- | ------------------------------------------------------------------------- | -------------------- |
| `apps/api`            | The backend: one Fastify service, a modular monolith on Firestore         | Cloud Run            |
| `apps/mobile-student` | The student app (Expo / React Native). First release                      | App Store, Play      |
| `apps/web`            | The student website (Next.js). Still a skeleton                           | Firebase App Hosting |
| `packages/schemas`    | Zod schemas shared by the backend and the clients                         |                      |
| `packages/api-client` | The OpenAPI contract (`openapi/v1.yaml`) and the client generated from it |                      |
| `packages/i18n`       | Shared UI texts, error messages and formatting                            |                      |
| `packages/ui`         | UI components of the **website** (the app has its own)                    |                      |
| `infra/terraform`     | Google Cloud resources                                                    |                      |
| `load`                | k6 load tests                                                             |                      |
| `docs`                | Rules, architecture, modules and decisions ([index](docs/README.md))      |                      |

Files at the root (`firebase.json`, `firestore.*`, `storage.rules`, `cloudbuild*.yaml`) stay there because the
Firebase and Cloud Build tools look for them there.

## Where new code goes

- **API change:** contract first (`packages/api-client/openapi/v1.yaml`), then `pnpm api:generate`, then code.
- **Backend rule:** `apps/api/src/modules/<module>/{domain,application,infrastructure,http}`; modules meet only at `index.ts`.
- **App screen:** `apps/mobile-student/src/features/<feature>/`, plus a one-line route in `app/(<feature>)/`.
- **Used by two clients:** a package under `packages/`. An app never imports another app.
- **New app** (partner portal, Super Admin, partner app): its own folder under `apps/`, created when its work starts.

`pnpm architecture` fails on an import that breaks these boundaries. Layout decisions:
[ADR-0008](docs/adr/0008-repository-and-app-layout.md).

## Commands

```bash
pnpm install
pnpm dev                # website
pnpm dev:api            # API (:8080)
pnpm --filter @drivenet/mobile-student start   # student app
pnpm emulators          # Firebase Emulator Suite (needs Java)
pnpm gates              # format · lint · typecheck · architecture · tests · API contract
pnpm test:integration   # API against the emulators (needs Java)
```

The first release is English. Documentation text is Georgian (copied from the source documents); code, comments,
identifiers, file names and UI text are English. Rules for working here: [`CLAUDE.md`](CLAUDE.md). Cloud setup:
[`docs/setup-firebase.md`](docs/setup-firebase.md).

When importing the website into Vercel: **Root Directory = `apps/web`** (Framework: Next.js).
