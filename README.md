# Gym Decoded

Vue 3 + TypeScript + Vite UI component library for the Gym Decoded app, implemented from the
[Gym Decoded Figma file](https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=10-540) (Components page) and for backend [self hosted Supabase](https://supabase.gymdecoded.com/).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server at http://localhost:5173/ (components are browsed in Storybook) |
| `npm run build` | Type check + production build |
| `npm run typecheck` | `vue-tsc` type check (components and stories) |
| `npm run storybook` | Storybook on http://localhost:6006 |
| `npm run build-storybook` | Static Storybook in `storybook-static/` |
| `npm run test:storybook` | Runs every story as a test (play functions) in headless Chromium |
| `npm run test:watch` | Vitest in watch mode |

First-time test setup needs a Playwright browser: `npx playwright install chromium`.

## Structure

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
```

Every component has a sibling `*.stories.ts` with one story per Figma variant plus interaction stories. Each story's
`parameters.design` links to its Figma node.

### Conventions

- Styling uses scoped CSS with the CSS custom properties from `src/styles/tokens.css` (mirrors of the Figma variables)
  and the `text-*` classes from `src/styles/typography.css` (mirrors of the Figma text styles). Poppins is bundled via
  `@fontsource/poppins`. Import `src/styles/index.css` once in any app that uses the components.
- Icons: `<AppIcon name="house" />`. Icons are CSS masks painted with `currentColor`, so set their color with CSS `color`.
- Figma variants become typed props; data snapshot variants (e.g. water `Amount=1250…2000`, rest timer `Seconds=120…0`)
  are modelled as data props. Selectable/editable state uses `v-model`.

## Testing

Stories are the test suite: `@storybook/addon-vitest` turns each story into a Vitest browser test (Playwright Chromium),
running its `play` function, which asserts rendering, emitted events, `v-model` updates, ARIA state and key token styles.
Accessibility checks (`@storybook/addon-a11y`) are reported in the Storybook UI (`a11y.test: 'todo'` in
`.storybook/preview.ts`; switch to `'error'` to fail tests on violations).

## CI

`.github/workflows/storybook-tests.yml` runs on pushes to `main`/`master`, pull requests and manual dispatch:

1. **test** – `npm ci`, cached Playwright Chromium install, `npm run typecheck`, `npm run test:storybook`
   (JUnit report uploaded as the `storybook-test-report` artifact).
2. **build-storybook** – builds the static Storybook and uploads it as the `storybook-static` artifact.
