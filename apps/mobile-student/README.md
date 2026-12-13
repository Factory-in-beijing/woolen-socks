# DriveNet student app (React Native, Expo)

First release: the theory app (video course, tickets, quick test, road signs, account). Screens follow the design 1:1 and run on
fixtures behind view-model hooks; the backend is attached later through the generated `@drivenet/api-client`.

```bash
pnpm --filter @drivenet/mobile-student start        # Expo dev server
pnpm --filter @drivenet/mobile-student export:web   # web build (used for visual checks)
```

## Layout

| Path                                | What lives there                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------- |
| `app/`                              | Thin routes (expo-router). One file per screen, re-exporting its Screen component |
| `src/features/<feature>/screens/`   | Screen components (layout)                                                        |
| `src/features/<feature>/art/`       | SVG illustrations as strings (rendered with `react-native-svg`)                   |
| `src/features/<feature>/strings.ts` | UI texts of the feature (English)                                                 |
| `src/components/`                   | Shared UI building blocks (`ScreenFrame`, ...)                                    |
| `src/theme/`                        | Fonts and design tokens                                                           |

## Performance

What is in place (principle 24: measured, not guessed):

| Measure                                                        | Where                                     | Why                                                                                              |
| -------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Inline requires                                                | `metro.config.cjs`                        | A module runs when first used, not at start-up; opening one sign group no longer loads all eight |
| React Compiler                                                 | `experiments.reactCompiler` in `app.json` | Automatic memoisation of screens and view models, so a tap re-renders only what changed          |
| Native splash screen held until fonts are ready                | `app/_layout.tsx`                         | No blank first frame                                                                             |
| `freezeOnBlur` on the stack                                    | `app/_layout.tsx`                         | Screens under the top one stop re-rendering                                                      |
| Virtualised sign grid (`FlatList`, 6 cards first, window of 5) | `SignGroupScreen`                         | A 48-sign group parses only the SVGs near the viewport                                           |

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
