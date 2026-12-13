# DriveNet student app (React Native, Expo)

First release: the theory app (video course, tickets, quick test, road signs, account). Screens follow the design 1:1 and run on
fixtures behind view-model hooks; the backend is attached later through the generated `@drivenet/api-client`.

```bash
pnpm --filter @drivenet/mobile-student start        # Expo dev server
pnpm --filter @drivenet/mobile-student export:web   # web build (used for visual checks)
```

## Layout

| Path                                                                   | What lives there                                                                                           |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `app/(<feature>)/`                                                     | Routes (expo-router), one thin file each. The bracketed folder is not part of the address                  |
| `src/features/<feature>/`                                              | `screens/` · `components/` · `hooks/` (view models) · `domain/` (pure rules) · `art/` (SVG) · `strings.ts` |
| `src/components/`                                                      | Building blocks shared by features                                                                         |
| `src/navigation/`                                                      | Addresses and navigation helpers; the test that every link has a screen                                    |
| `src/services/`                                                        | API client, sign-in, device services                                                                       |
| `src/state/`, `src/hooks/`, `src/lib/`, `src/theme/`, `src/providers/` | Shared state, hooks, pure helpers, fonts, app-wide providers                                               |
| `src/data/`                                                            | Sample content, until the API is attached                                                                  |

A feature never imports another feature, and shared code never imports a feature (`pnpm architecture`).
See [ADR-0008](../../docs/adr/0008-repository-and-app-layout.md).

### Moving between screens

- `router.push` to go forward; `router.dismissTo` for back, close and tab links, so a screen is reused, not stacked.
- `router.replace` for a step that must not be returned to; `startOver` after log-in, log-out and account deletion.

## Performance

What is in place (principle 24: measured, not guessed):

| Measure                                                        | Where                                     | Why                                                                                              |
| -------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Inline requires                                                | `metro.config.cjs`                        | A module runs when first used, not at start-up; opening one sign group no longer loads all eight |
| React Compiler                                                 | `experiments.reactCompiler` in `app.json` | Automatic memoisation of screens and view models, so a tap re-renders only what changed          |
| Native splash screen held until fonts are ready                | `app/_layout.tsx`                         | No blank first frame                                                                             |
| `freezeOnBlur` on the stack                                    | `app/_layout.tsx`                         | Screens under the top one stop re-rendering                                                      |
| Virtualised sign grid (`FlatList`, 6 cards first, window of 5) | `SignGroupScreen`                         | A 48-sign group parses only the SVGs near the viewport                                           |
| Virtualised ticket list (`FlatList`)                           | `TicketsScreen`                           | Opening it builds 681 elements instead of 1,205                                                  |
| Back and tab links return to the existing screen               | `router.dismissTo`                        | The screen stack stays flat: 137 elements after 8 round trips, not 12,625                        |
| Only the font weights the screens use                          | `theme/fonts.ts`                          | 6 font files shipped instead of 21                                                               |

Measured on the web build with the CPU throttled 4x (median of 5 loads, time until the screen is visible), before → after:
sign group 1 1396 → 1128 ms, sign group 7 1430 → 1187 ms, tickets 1789 → 1224 ms, quick test 1263 → 1218 ms, home 1345 → 1244 ms.
Screenshots of all 65 screens are unchanged by these measures.

Still to do, and needs a real device or a native build to measure: cold start and memory on a mid-range Android and an older
iPhone, embedding the fonts natively (`expo-font` config plugin), and `FlatList` with cursor paging for the lists that become
server-backed (tickets, mistakes, saved, notifications) when the API is attached.

## Sign-up and log-in on your computer

Three terminals, from the repository root. The settings in `apps/api/.env.example` give the test number
`+995555000000` with the code `000000`.

```bash
pnpm emulators                                                    # needs Java
cp apps/api/.env.example apps/api/.env && pnpm dev:api            # once: the copy
pnpm --filter @drivenet/mobile-student exec expo start --web --port 8090   # 8081 is the database emulator
```

On a real phone see `.env.example`: `localhost` there is the phone itself.
