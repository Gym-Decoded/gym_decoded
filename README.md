# Gym Decoded

Fitness diary for mobile and desktop (Vue 3 + TypeScript + Vite) on a [self-hosted Supabase](https://supabase.gymdecoded.com/),
implemented from the [Gym Decoded Figma file](https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=10-540).
Architecture and the catalogue decision: [docs/architecture.md](docs/architecture.md); operations, deployment and
release checklist: [docs/operations.md](docs/operations.md); database and API: [supabase/README.md](supabase/README.md).

## Getting started

```bash
npm ci
cp .env.example .env.local        # point VITE_SUPABASE_URL / _PUBLISHABLE_KEY at an environment
npx supabase start                # optional: isolated local stack (Docker) with migrations + seed
npm run dev                       # http://localhost:5173
```

For the local stack use `VITE_SUPABASE_URL=http://127.0.0.1:54321` and the publishable key printed by
`npx supabase status`. Confirmation e-mails land in Mailpit at http://127.0.0.1:54324.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server at http://localhost:5173/ |
| `npm run build` | Type check + production build |
| `npm run typecheck` | `vue-tsc` type check (app, components, stories, tests) |
| `npm run storybook` | Storybook on http://localhost:6006 |
| `npm run build-storybook` | Static Storybook in `storybook-static/` |
| `npm run test:storybook` | Runs every story as a test (play functions) in headless Chromium |
| `npm run test:unit` | Unit tests of the pure logic in `src/lib` |
| `npm run test:integration` | RLS / RPC / catalogue import tests against the local Supabase stack |
| `npm run test:e2e` | Playwright user flows (desktop + mobile) on a production build against the local stack |
| `npm run test:watch` | Vitest in watch mode |

First-time test setup needs a Playwright browser: `npx playwright install chromium`. Integration and E2E tests need
`npx supabase start` and refuse to run against anything but a local stack.

## App structure

```
src/
  main.ts, App.vue  router + configuration error screen
  router/           routes (Czech paths), auth / onboarding guards, page titles
  lib/              session, dates (user time zone), formatting, errors, retries with request ids, stats, recovery
  lib/api/          typed Supabase calls per area (diary, workouts, social, settings, shop)
  views/            screens: auth, onboarding, diary, log, workout, stats, community, shop, settings, about
  components/app/   AppShell (sidebar / bottom navigation, offline banner, error boundary), fields, dialogs, states
tests/unit, tests/integration, e2e/   see Testing
```

## Component library

```
src/
  styles/          design tokens (tokens.css), Figma text styles (typography.css), global base (index.css)
  assets/icons/    Figma icon set (node 11:66), rendered through AppIcon
  assets/brand/    logo symbol (one vector per color, scaled to every Figma size); also used as public/favicon.svg
  assets/<domain>/ other static assets exported from Figma
  components/
    base/          AppIcon
    brand/         BrandSymbol, BrandHorizontal, BrandStacked, BrandAppIcon (logo; colors brand / inverse / mono)
    auth/          AuthButton
    nutrition/     DayNavigator, KcalStat, KcalHeader, MacroProgress, MacroDetails, WaterCounter, FoodItemRow, MealSection,
                   DiaryQuickLog, DiaryCalendar, MealCompositionHeader, MealIngredientRow, MealIngredientTotals,
                   MealDaySelectionRow, MyMealsQuickLog, LoggedCompositeMeal
    logging/       FoodSelectorRow, FoodAndDrinkSelector, LoggingMenu, WeightLog, LoggingDayPicker, LoggingMealPicker
    workout/       WorkoutCard, WorkoutCardActions, WorkoutOverviewMetadata, WorkoutExercise, WorkoutRestTimer, WorkoutLiveRestTimer, ExerciseLoadInput,
                   CustomWorkoutCountInput, ActualExerciseRepsInput, WorkoutRoutineRow, WorkoutSelectionRow,
                   WorkoutExerciseList, WorkoutBodyPartOption, WorkoutBodyPartFilter, WorkoutRecoveryLength
    shop/          ShopProductIllustration, ShopProductCard, ShopCartItem, ShopOrderField, ShopPriceSummary,
                   ShopSizePicker, ShopCollectionHeader, ShopCollectionLink, ShopColorChoice, ShopTextLink,
                   ShopOrderRow, ShopSecondaryButton, ShopBackButton (catalogue in shop.ts)
    statistics/    StatisticsExerciseCard, StatisticsExerciseRow, StatisticsExerciseTable, StatisticsHistoryRow,
                   StatisticsPagination, StatisticsWeightChart (mobile + desktop), InfoIcon, E1rmHistoryRow,
                   StatisticsDropdown, StatisticsTabs, NutritionPeriod, NutritionLegendRow, NutritionChartSelector
    navigation/    BottomNavbar
    desktop/       DesktopSidebar
    onboarding/    OnboardingOption, OnboardingPhoto
    home/          LoginStreak, HomeHeader, HomeLoginDay
    community/     CommunityFriendCard, CommunityRequestCard, CommunitySharingSwitch, CommunityRequestOption,
                   CommunityRequestSwitcher, CommunityNotificationBadge, CommunitySampleQrCode, CommunityBackButton,
                   CommunityClearButton, CommunityDetailHeader, CommunityAddMethodTabs, CommunityStatusCard,
                   CommunityQrInvite, CommunityScannerAccess, CommunityScannerArea, CommunityRequestStatus,
                   CommunitySentRequest, CommunityAddButton, CommunitySearchField, CommunityAccountIdentity,
                   CommunitySearchTab, CommunityMySharingButton, CommunityOverviewHeader, CommunityOverviewTabs,
                   CommunityRequestTabs
    settings/      SettingsNavigationRow, SettingsInputField
    app/           AppShell, AppButton, AppField, AppDialog, PageHeader, PageState, SaveStatus (app-only, no stories)
```

Every component has a sibling `*.stories.ts` with one story per Figma variant plus interaction stories. Each story's
`parameters.design` links to its Figma node.

## Backend

The Supabase schema (migrations, RLS, RPCs), Edge Functions and the Open Food Facts import live in
[`supabase/`](supabase/README.md). Generated database types are in `src/types/database.ts` and the client in
`src/utils/supabase.ts` is typed with them.

### Conventions

- Styling uses scoped CSS with the CSS custom properties from `src/styles/tokens.css` (mirrors of the Figma variables)
  and the `text-*` classes from `src/styles/typography.css` (mirrors of the Figma text styles). Poppins is bundled via
  `@fontsource/poppins`. Import `src/styles/index.css` once in any app that uses the components.
- Icons: `<AppIcon name="house" />`. Icons are CSS masks painted with `currentColor`, so set their color with CSS `color`.
- Figma variants become typed props; data snapshot variants (e.g. water `Amount=1250…2000`, rest timer `Seconds=120…0`)
  are modelled as data props. Selectable/editable state uses `v-model`.

## Testing

- **Storybook** – `@storybook/addon-vitest` turns each story into a Vitest browser test (Playwright Chromium), running
  its `play` function, which asserts rendering, emitted events, `v-model` updates, ARIA state and key token styles.
  Accessibility checks (`@storybook/addon-a11y`) are reported in the Storybook UI (`a11y.test: 'todo'` in
  `.storybook/preview.ts`; switch to `'error'` to fail tests on violations).
- **Unit** (`tests/unit`) – dates in the user's time zone, decimal parsing, recovery status, statistics (averages,
  moving average, Brzycki e1RM), shop validation.
- **Integration** (`tests/integration`) – real Supabase API with throw-away accounts: sharing privacy for owner /
  friend / stranger / anonymous (#28), diary, hydration, targets, weight, workouts, e1RM, recovery, reminders in local
  time, consent, export and account deletion, shop orders and the OFF import pipeline on a fixture. Behaviour tests
  call the app's API modules bound to a test user's client (e.g. `createDiaryApi(user.client)`); access-rule checks
  send raw `rpc` / `from` requests, as any non-app client would.
- **E2E** (`e2e`) – registration with e-mail confirmation (Mailpit), onboarding, food / drink / weight logging,
  workout session, navigation on desktop and mobile, axe checks; every flow is re-checked after a page reload.

## CI

- `.github/workflows/storybook-tests.yml` – typecheck, Storybook tests and the static Storybook build.
- `.github/workflows/app-tests.yml` – starts the Supabase CLI stack, checks generated types against the migrations,
  typecheck, build, unit, integration and E2E tests, database advisors; uploads JUnit / Playwright reports.
- `.github/workflows/production-smoke.yml` – scheduled read-only smoke test of the deployed API (needs repository
  variables, see docs/operations.md).
