<script setup lang="ts">
import AuthButton from '../components/auth/AuthButton.vue'
import AppIcon from '../components/base/AppIcon.vue'
import { ICON_NAMES } from '../components/base/icons'
import BrandAppIcon from '../components/brand/BrandAppIcon.vue'
import BrandHorizontal from '../components/brand/BrandHorizontal.vue'
import BrandStacked from '../components/brand/BrandStacked.vue'
import BrandSymbol from '../components/brand/BrandSymbol.vue'
import { BRAND_COLORS, HORIZONTAL_METRICS, STACKED_METRICS, SYMBOL_SIZES } from '../components/brand/brand'
import type { HorizontalSize, StackedSize } from '../components/brand/brand'
import CommunityFriendCard from '../components/community/CommunityFriendCard.vue'
import CommunityRequestCard from '../components/community/CommunityRequestCard.vue'
import CommunitySharingSwitch from '../components/community/CommunitySharingSwitch.vue'
import DesktopSidebar from '../components/desktop/DesktopSidebar.vue'
import HomeHeader from '../components/home/HomeHeader.vue'
import HomeLoginDay from '../components/home/HomeLoginDay.vue'
import LoginStreak from '../components/home/LoginStreak.vue'
import FoodAndDrinkSelector from '../components/logging/FoodAndDrinkSelector.vue'
import FoodSelectorRow from '../components/logging/FoodSelectorRow.vue'
import LoggingDayPicker from '../components/logging/LoggingDayPicker.vue'
import LoggingMealPicker from '../components/logging/LoggingMealPicker.vue'
import LoggingMenu from '../components/logging/LoggingMenu.vue'
import WeightLog from '../components/logging/WeightLog.vue'
import BottomNavbar from '../components/navigation/BottomNavbar.vue'
import DayNavigator from '../components/nutrition/DayNavigator.vue'
import FoodItemRow from '../components/nutrition/FoodItemRow.vue'
import KcalHeader from '../components/nutrition/KcalHeader.vue'
import KcalStat from '../components/nutrition/KcalStat.vue'
import MacroDetails from '../components/nutrition/MacroDetails.vue'
import MacroProgress from '../components/nutrition/MacroProgress.vue'
import MealSection from '../components/nutrition/MealSection.vue'
import type { MealItem } from '../components/nutrition/types'
import WaterCounter from '../components/nutrition/WaterCounter.vue'
import OnboardingOption from '../components/onboarding/OnboardingOption.vue'
import OnboardingPhoto from '../components/onboarding/OnboardingPhoto.vue'
import SettingsInputField from '../components/settings/SettingsInputField.vue'
import SettingsNavigationRow from '../components/settings/SettingsNavigationRow.vue'
import E1rmHistoryRow from '../components/statistics/E1rmHistoryRow.vue'
import InfoIcon from '../components/statistics/InfoIcon.vue'
import NutritionChartSelector from '../components/statistics/NutritionChartSelector.vue'
import NutritionLegendRow from '../components/statistics/NutritionLegendRow.vue'
import NutritionPeriod from '../components/statistics/NutritionPeriod.vue'
import StatisticsExerciseCard from '../components/statistics/StatisticsExerciseCard.vue'
import StatisticsHistoryRow from '../components/statistics/StatisticsHistoryRow.vue'
import StatisticsPagination from '../components/statistics/StatisticsPagination.vue'
import StatisticsTabs from '../components/statistics/StatisticsTabs.vue'
import StatisticsWeightChart from '../components/statistics/StatisticsWeightChart.vue'
import {
  SAMPLE_BODYWEIGHT_POINTS,
  SAMPLE_DATE_FROM,
  SAMPLE_DATE_TO,
  SAMPLE_PULL_UP_E1RM_POINTS,
  SAMPLE_SQUAT_E1RM_POINTS,
} from '../components/statistics/statisticsSamples'
import ActualExerciseRepsInput from '../components/workout/ActualExerciseRepsInput.vue'
import CustomWorkoutCountInput from '../components/workout/CustomWorkoutCountInput.vue'
import ExerciseLoadInput from '../components/workout/ExerciseLoadInput.vue'
import WorkoutCard from '../components/workout/WorkoutCard.vue'
import WorkoutExercise from '../components/workout/WorkoutExercise.vue'
import WorkoutLiveRestTimer from '../components/workout/WorkoutLiveRestTimer.vue'
import WorkoutRestTimer from '../components/workout/WorkoutRestTimer.vue'
import ShowcaseItem from './ShowcaseItem.vue'
import ShowcaseSection from './ShowcaseSection.vue'
import ShowcaseVariant from './ShowcaseVariant.vue'

const sections = [
  { id: 'brand', title: 'Logo', count: 4 },
  { id: 'base', title: 'Ikony', count: 1 },
  { id: 'auth', title: 'Přihlášení', count: 1 },
  { id: 'nutrition', title: 'Jídelní deník', count: 8 },
  { id: 'logging', title: 'Zápis', count: 6 },
  { id: 'workout', title: 'Trénink', count: 7 },
  { id: 'statistics', title: 'Statistiky', count: 10 },
  { id: 'navigation', title: 'Navigace', count: 2 },
  { id: 'onboarding', title: 'Onboarding', count: 2 },
  { id: 'home', title: 'Domů', count: 3 },
  { id: 'community', title: 'Community', count: 3 },
  { id: 'settings', title: 'Nastavení', count: 2 },
]
const totalComponents = sections.reduce((sum, section) => sum + section.count, 0)

const brandColorLabels = { brand: 'Brand', inverse: 'Inverse', mono: 'Mono' } as const
const horizontalSizes = Object.keys(HORIZONTAL_METRICS).map(Number) as HorizontalSize[]
const stackedSizes = Object.keys(STACKED_METRICS).map(Number) as StackedSize[]
const appIconSizes = [128, 192, 256] as const

const breakfast: MealItem[] = [
  { id: 1, name: 'Ovesná kaše', portion: '1 porce · 250 g', kcal: 320 },
  { id: 2, name: 'Banán', portion: '1 kus · 120 g', kcal: 107 },
]
const lunch: MealItem[] = [{ id: 3, name: 'Kuřecí prsa s rýží', portion: '1 porce · 350 g', kcal: 548 }]
const dinnerLogged: MealItem[] = [{ id: 4, name: 'Řecký jogurt', portion: '1 porce · 150 g', kcal: 146 }]

const restTimerSeconds = [120, 60, 0]
const weightStates = [
  { label: '72.3', weight: 72.3, saved: false },
  { label: '72.4', weight: 72.4, saved: false },
  { label: '72.5', weight: 72.5, saved: false },
  { label: 'Saved', weight: 72.4, saved: true },
  { label: 'Saved 72.3', weight: 72.3, saved: true },
  { label: 'Saved 72.5', weight: 72.5, saved: true },
]
const legendTypes = ['breakfast', 'lunch', 'dinner', 'protein', 'carbs', 'fats'] as const
const desktopSections = [
  { id: 'diary', label: 'Deník' },
  { id: 'workout', label: 'Trénink' },
  { id: 'log', label: 'Zápis' },
  { id: 'statistics', label: 'Statistiky' },
  { id: 'community', label: 'Community' },
  { id: 'settings', label: 'Nastavení' },
] as const
const bottomTabs = [
  { id: 'diary', label: 'Deník' },
  { id: 'statistics', label: 'Statistiky' },
  { id: 'workout', label: 'Trénink' },
  { id: 'community', label: 'Community' },
] as const
</script>

<template>
  <div class="showcase">
    <aside class="showcase__nav" aria-label="Sekce">
      <a class="showcase__brand" href="#top" aria-label="Gym Decoded – na začátek">
        <BrandHorizontal :size="32" label="" />
        <span class="text-body-xs">Knihovna komponent · {{ totalComponents }} komponent</span>
      </a>
      <nav>
        <ul class="showcase__nav-list">
          <li v-for="section in sections" :key="section.id">
            <a class="showcase__nav-link text-body-sm-semibold" :href="`#${section.id}`">
              <span>{{ section.title }}</span>
              <span class="showcase__nav-count text-body-xs">{{ section.count }}</span>
            </a>
          </li>
        </ul>
      </nav>
    </aside>

    <main id="top" class="showcase__main">
      <header class="showcase__intro">
        <h1 class="text-heading-md-m">Showcase komponent</h1>
        <p class="text-body-md">
          Všechny komponenty z
          <a
            href="https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=10-540"
            target="_blank"
            rel="noopener"
            >Figma stránky Components</a
          >
          ve všech variantách. Interaktivní testy a dokumentace jsou ve Storybooku (<code>npm run storybook</code>).
        </p>
      </header>

      <ShowcaseSection
        id="brand"
        title="Logo"
        description="Brand na světlém pozadí, Inverse na modrém/tmavém, Mono pro jednobarevné použití."
      >
        <ShowcaseItem name="BrandSymbol" node="277:658">
          <ShowcaseVariant
            v-for="color in BRAND_COLORS"
            :key="color"
            :label="brandColorLabels[color]"
            :background="color === 'inverse' ? 'dark' : 'white'"
          >
            <div class="showcase__row showcase__row--end">
              <BrandSymbol v-for="size in SYMBOL_SIZES" :key="size" :size="size" :color="color" />
            </div>
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="BrandHorizontal" node="278:651">
          <ShowcaseVariant
            v-for="color in BRAND_COLORS"
            :key="color"
            :label="brandColorLabels[color]"
            :background="color === 'inverse' ? 'dark' : 'white'"
          >
            <div class="showcase__column">
              <BrandHorizontal v-for="size in horizontalSizes" :key="size" :size="size" :color="color" />
            </div>
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="BrandStacked" node="278:762">
          <ShowcaseVariant
            v-for="color in BRAND_COLORS"
            :key="color"
            :label="brandColorLabels[color]"
            :background="color === 'inverse' ? 'dark' : 'white'"
          >
            <div class="showcase__row showcase__row--end">
              <BrandStacked v-for="size in stackedSizes" :key="size" :size="size" :color="color" />
            </div>
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="BrandAppIcon" node="278:853" description="Velikosti 128–1024 px; zde 128, 192 a 256.">
          <ShowcaseVariant v-for="color in BRAND_COLORS" :key="color" :label="brandColorLabels[color]" background="transparent">
            <div class="showcase__row showcase__row--end">
              <BrandAppIcon v-for="size in appIconSizes" :key="size" :size="size" :color="color" />
            </div>
          </ShowcaseVariant>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="base" title="Ikony">
        <ShowcaseItem name="AppIcon" node="11:66" description="Ikony jsou masky v barvě currentColor.">
          <div class="showcase__icons">
            <figure v-for="icon in ICON_NAMES" :key="icon" class="showcase__icon">
              <AppIcon :name="icon" />
              <figcaption class="text-body-xs">{{ icon }}</figcaption>
            </figure>
          </div>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="auth" title="Přihlášení">
        <ShowcaseItem name="AuthButton" node="170:1901">
          <ShowcaseVariant label="Primary" :width="329" background="white"><AuthButton variant="primary" /></ShowcaseVariant>
          <ShowcaseVariant label="Secondary" :width="329" background="white"><AuthButton variant="secondary" /></ShowcaseVariant>
          <ShowcaseVariant label="Secondary · Apple" :width="329" background="white">
            <AuthButton variant="secondary" provider-icon="apple" />
          </ShowcaseVariant>
          <ShowcaseVariant label="Text" :width="329" background="white"><AuthButton variant="text" /></ShowcaseVariant>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="nutrition" title="Jídelní deník">
        <ShowcaseItem name="DayNavigator" node="15:75">
          <ShowcaseVariant label="Default" :width="361" background="white"><DayNavigator /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="KcalStat" node="16:33">
          <ShowcaseVariant label="Zbývá"><KcalStat :value="1675" label="Zbývá" /></ShowcaseVariant>
          <ShowcaseVariant label="Cíl"><KcalStat :value="2650" label="Cíl" /></ShowcaseVariant>
          <ShowcaseVariant label="Size md"><KcalStat :value="975" label="Zkonzumováno" size="md" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="MacroProgress" node="16:114">
          <ShowcaseVariant label="Protein"><MacroProgress macro="protein" :current="51" :goal="159" /></ShowcaseVariant>
          <ShowcaseVariant label="Fat"><MacroProgress macro="fat" :current="22" :goal="80" /></ShowcaseVariant>
          <ShowcaseVariant label="Carb"><MacroProgress macro="carb" :current="122" :goal="286" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="KcalHeader" node="16:181">
          <ShowcaseVariant label="Default" :width="329"><KcalHeader :consumed="975" :goal="2650" /></ShowcaseVariant>
          <ShowcaseVariant label="Překročeno" :width="329"><KcalHeader :consumed="2900" :goal="2650" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="MacroDetails" node="43:503">
          <ShowcaseVariant label="Expanded = false" :width="329"><MacroDetails :expanded="false" /></ShowcaseVariant>
          <ShowcaseVariant label="Expanded = true" :width="329"><MacroDetails :expanded="true" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="WaterCounter" node="33:412">
          <ShowcaseVariant v-for="amount in [1250, 1500, 1750, 2000]" :key="amount" :label="`Amount = ${amount}`" :width="361" background="white">
            <WaterCounter :amount-ml="amount" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="FoodItemRow" node="33:426">
          <ShowcaseVariant label="Default" :width="329"><FoodItemRow state="default" /></ShowcaseVariant>
          <ShowcaseVariant label="Swipe" :width="329"><FoodItemRow state="swipe" /></ShowcaseVariant>
          <ShowcaseVariant label="Deleted" :width="329"><FoodItemRow state="deleted" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="MealSection" node="33:467">
          <ShowcaseVariant label="Snídaně" :width="361"><MealSection meal="breakfast" :items="breakfast" /></ShowcaseVariant>
          <ShowcaseVariant label="Oběd" :width="361"><MealSection meal="lunch" :items="lunch" /></ShowcaseVariant>
          <ShowcaseVariant label="Večeře" :width="361"><MealSection meal="dinner" :items="[]" /></ShowcaseVariant>
          <ShowcaseVariant label="Večeře zapsáno" :width="361"><MealSection meal="dinner" :items="dinnerLogged" /></ShowcaseVariant>
          <ShowcaseVariant label="Svačiny" :width="361"><MealSection meal="snacks" :items="[]" /></ShowcaseVariant>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="logging" title="Zápis">
        <ShowcaseItem name="FoodSelectorRow" node="33:480">
          <ShowcaseVariant label="Selected = false" :width="329" background="white"><FoodSelectorRow :selected="false" /></ShowcaseVariant>
          <ShowcaseVariant label="Selected = true" :width="329" background="white"><FoodSelectorRow :selected="true" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="FoodAndDrinkSelector" node="34:266">
          <ShowcaseVariant label="Type = Jídlo" :width="393">
            <FoodAndDrinkSelector type="food" :selected="['greek-yogurt']" />
          </ShowcaseVariant>
          <ShowcaseVariant label="Type = Pití" :width="393">
            <FoodAndDrinkSelector type="drink" :selected="['still-water']" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="LoggingMenu" node="53:736">
          <ShowcaseVariant label="Default" :width="393"><LoggingMenu /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="WeightLog" node="53:845">
          <ShowcaseVariant v-for="state in weightStates" :key="state.label" :label="`State = ${state.label}`" :width="361">
            <WeightLog :model-value="state.weight" :saved="state.saved" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="LoggingDayPicker" node="58:1113">
          <ShowcaseVariant label="Default" :width="361"><LoggingDayPicker /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="LoggingMealPicker" node="58:1163">
          <ShowcaseVariant label="Selected = None" :width="361"><LoggingMealPicker :model-value="null" /></ShowcaseVariant>
          <ShowcaseVariant label="Selected = Snídaně" :width="361"><LoggingMealPicker model-value="breakfast" /></ShowcaseVariant>
          <ShowcaseVariant label="Selected = Oběd" :width="361"><LoggingMealPicker model-value="lunch" /></ShowcaseVariant>
          <ShowcaseVariant label="Selected = Večeře" :width="361"><LoggingMealPicker model-value="dinner" /></ShowcaseVariant>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="workout" title="Trénink">
        <ShowcaseItem name="WorkoutCard" node="67:1037">
          <ShowcaseVariant label="Default" :width="361"><WorkoutCard /></ShowcaseVariant>
          <ShowcaseVariant label="Bez oblíbení" :width="361"><WorkoutCard :favorite="false" /></ShowcaseVariant>
          <ShowcaseVariant label="Po 72 h" :width="361"><WorkoutCard :hours-since-completion="72" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="WorkoutExercise" node="67:1048">
          <ShowcaseVariant label="Default" :width="329" background="white"><WorkoutExercise /></ShowcaseVariant>
          <ShowcaseVariant label="Editovatelný předpis" :width="329" background="white">
            <WorkoutExercise editable-prescription />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="WorkoutRestTimer" node="67:1180">
          <ShowcaseVariant v-for="seconds in restTimerSeconds" :key="seconds" :label="`Seconds = ${seconds}`" :width="329">
            <WorkoutRestTimer :seconds="seconds" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="WorkoutLiveRestTimer" node="102:410">
          <ShowcaseVariant label="Tick = A" :width="329"><WorkoutLiveRestTimer tick="A" /></ShowcaseVariant>
          <ShowcaseVariant label="Tick = B" :width="329"><WorkoutLiveRestTimer tick="B" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="ExerciseLoadInput" node="85:1369">
          <ShowcaseVariant label="Default" :width="329" background="white"><ExerciseLoadInput /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="CustomWorkoutCountInput" node="92:1422">
          <ShowcaseVariant label="Default" :width="361"><CustomWorkoutCountInput /></ShowcaseVariant>
          <ShowcaseVariant label="Klávesnice otevřená" :width="361">
            <CustomWorkoutCountInput :model-value="12" :keypad-open="true" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="ActualExerciseRepsInput" node="102:397">
          <ShowcaseVariant label="Prázdné" :width="329" background="white"><ActualExerciseRepsInput :model-value="null" /></ShowcaseVariant>
          <ShowcaseVariant label="Vyplněné" :width="329" background="white"><ActualExerciseRepsInput :model-value="8" /></ShowcaseVariant>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="statistics" title="Statistiky">
        <ShowcaseItem name="StatisticsTabs" node="148:1669">
          <ShowcaseVariant label="Active = Váha" :width="361" background="white"><StatisticsTabs model-value="weight" /></ShowcaseVariant>
          <ShowcaseVariant label="Active = Strava" :width="361" background="white"><StatisticsTabs model-value="nutrition" /></ShowcaseVariant>
          <ShowcaseVariant label="Active = Cviky" :width="361" background="white"><StatisticsTabs model-value="exercises" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="NutritionPeriod" node="148:1728">
          <ShowcaseVariant label="Active = Den" :width="361" background="white"><NutritionPeriod model-value="day" /></ShowcaseVariant>
          <ShowcaseVariant label="Active = Týden" :width="361" background="white"><NutritionPeriod model-value="week" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="NutritionLegendRow" node="148:1771">
          <ShowcaseVariant label="Všechny typy" :width="329" background="white">
            <div class="showcase__stack">
              <NutritionLegendRow v-for="type in legendTypes" :key="type" :type="type" />
            </div>
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="NutritionChartSelector" node="151:1701">
          <ShowcaseVariant label="Zavřený" :width="329" background="white"><NutritionChartSelector /></ShowcaseVariant>
          <ShowcaseVariant label="Otevřený" :width="329" :height="220" background="white">
            <NutritionChartSelector :open="true" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="StatisticsWeightChart" node="110:537">
          <ShowcaseVariant label="Metric = Tělesná váha" :width="361">
            <StatisticsWeightChart metric="bodyweight" :points="SAMPLE_BODYWEIGHT_POINTS" />
          </ShowcaseVariant>
          <ShowcaseVariant label="Metric = Dřep" :width="361">
            <StatisticsWeightChart metric="e1rm" :points="SAMPLE_SQUAT_E1RM_POINTS" />
          </ShowcaseVariant>
          <ShowcaseVariant label="Metric = Kliky" :width="361">
            <StatisticsWeightChart metric="e1rm" :points="[]" :date-from="SAMPLE_DATE_FROM" :date-to="SAMPLE_DATE_TO" />
          </ShowcaseVariant>
          <ShowcaseVariant label="Metric = Přítahy" :width="361">
            <StatisticsWeightChart metric="e1rm" :points="SAMPLE_PULL_UP_E1RM_POINTS" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="StatisticsWeightChart · desktop" node="246:4161">
          <ShowcaseVariant label="Metric = Tělesná váha" :width="650">
            <StatisticsWeightChart layout="desktop" metric="bodyweight" :points="SAMPLE_BODYWEIGHT_POINTS" />
          </ShowcaseVariant>
          <ShowcaseVariant label="Metric = Dřep" :width="650">
            <StatisticsWeightChart layout="desktop" metric="e1rm" :points="SAMPLE_SQUAT_E1RM_POINTS" />
          </ShowcaseVariant>
          <ShowcaseVariant label="Metric = Kliky" :width="650">
            <StatisticsWeightChart
              layout="desktop"
              metric="e1rm"
              :points="[]"
              :date-from="SAMPLE_DATE_FROM"
              :date-to="SAMPLE_DATE_TO"
            />
          </ShowcaseVariant>
          <ShowcaseVariant label="Metric = Přítahy" :width="650">
            <StatisticsWeightChart layout="desktop" metric="e1rm" :points="SAMPLE_PULL_UP_E1RM_POINTS" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="StatisticsExerciseCard" node="110:386">
          <ShowcaseVariant label="Oblíbený" :width="361"><StatisticsExerciseCard /></ShowcaseVariant>
          <ShowcaseVariant label="Neoblíbený" :width="361"><StatisticsExerciseCard :favorite="false" /></ShowcaseVariant>
          <ShowcaseVariant label="Bez záznamu" :width="361"><StatisticsExerciseCard :last-load-kg="null" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="StatisticsHistoryRow" node="110:395">
          <ShowcaseVariant label="Default" :width="329" background="white"><StatisticsHistoryRow /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="E1rmHistoryRow" node="122:381">
          <ShowcaseVariant label="Default" :width="329" background="white"><E1rmHistoryRow /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="StatisticsPagination" node="110:398">
          <ShowcaseVariant label="Strana 1" :width="361" background="white"><StatisticsPagination :model-value="1" /></ShowcaseVariant>
          <ShowcaseVariant label="Strana 3" :width="361" background="white"><StatisticsPagination :model-value="3" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="InfoIcon" node="122:378">
          <ShowcaseVariant label="Default" background="white"><InfoIcon /></ShowcaseVariant>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="navigation" title="Navigace">
        <ShowcaseItem name="BottomNavbar" node="48:672">
          <ShowcaseVariant v-for="tab in bottomTabs" :key="tab.id" :label="`Active = ${tab.label}`" :width="393" background="white">
            <BottomNavbar :model-value="tab.id" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="DesktopSidebar" node="242:672">
          <div class="showcase__scroll-row">
            <ShowcaseVariant
              v-for="section in desktopSections"
              :key="section.id"
              :label="`Active = ${section.label}`"
              :height="640"
              background="white"
            >
              <DesktopSidebar :model-value="section.id" />
            </ShowcaseVariant>
          </div>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="onboarding" title="Onboarding">
        <ShowcaseItem name="OnboardingOption" node="199:486">
          <ShowcaseVariant label="Checkbox" :width="345" background="white">
            <OnboardingOption kind="checkbox" label="Zhubnout" :model-value="false" />
          </ShowcaseVariant>
          <ShowcaseVariant label="Checkbox · checked" :width="345" background="white">
            <OnboardingOption kind="checkbox" label="Nabrat svaly" :model-value="true" />
          </ShowcaseVariant>
          <ShowcaseVariant label="Radio" :width="345" background="white">
            <OnboardingOption kind="radio" name="showcase-goal" value="a" label="Začátečník" :model-value="false" />
          </ShowcaseVariant>
          <ShowcaseVariant label="Radio · checked" :width="345" background="white">
            <OnboardingOption kind="radio" name="showcase-goal-checked" value="b" label="Pokročilý" :model-value="true" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="OnboardingPhoto" node="177:2235">
          <ShowcaseVariant label="Gym" :width="200" :height="300" background="transparent"><OnboardingPhoto photo="gym" /></ShowcaseVariant>
          <ShowcaseVariant label="Jídlo" :width="200" :height="300" background="transparent"><OnboardingPhoto photo="food" /></ShowcaseVariant>
          <ShowcaseVariant label="Runner" :width="200" :height="300" background="transparent"><OnboardingPhoto photo="runner" /></ShowcaseVariant>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="home" title="Domů">
        <ShowcaseItem name="LoginStreak" node="219:455">
          <ShowcaseVariant label="Pill" background="white"><LoginStreak :days="7" /></ShowcaseVariant>
          <ShowcaseVariant label="Stacked" background="white"><LoginStreak :days="7" variant="stacked" /></ShowcaseVariant>
          <ShowcaseVariant label="1 den" background="white"><LoginStreak :days="1" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="HomeLoginDay" node="224:458">
          <ShowcaseVariant label="Přihlášen" background="white"><HomeLoginDay label="Po" logged-in /></ShowcaseVariant>
          <ShowcaseVariant label="Dnes" background="white"><HomeLoginDay label="Ne" logged-in today /></ShowcaseVariant>
          <ShowcaseVariant label="Nepřihlášen" background="white"><HomeLoginDay label="St" :logged-in="false" /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="HomeHeader" node="224:447">
          <ShowcaseVariant label="Default" :width="361" background="white"><HomeHeader /></ShowcaseVariant>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="community" title="Community">
        <ShowcaseItem name="CommunityFriendCard" node="230:479">
          <ShowcaseVariant label="Vše sdíleno" :width="361"><CommunityFriendCard /></ShowcaseVariant>
          <ShowcaseVariant label="Částečně sdíleno" :width="361">
            <CommunityFriendCard name="Petra Malá" handle="@petramala" initials="PM" :weight-kg="null" :energy-kcal="null" />
          </ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="CommunityRequestCard" node="230:508">
          <ShowcaseVariant label="Default" :width="361"><CommunityRequestCard /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="CommunitySharingSwitch" node="230:520">
          <ShowcaseVariant label="State = On" background="white"><CommunitySharingSwitch :model-value="true" /></ShowcaseVariant>
          <ShowcaseVariant label="State = Off" background="white"><CommunitySharingSwitch :model-value="false" /></ShowcaseVariant>
        </ShowcaseItem>
      </ShowcaseSection>

      <ShowcaseSection id="settings" title="Nastavení">
        <ShowcaseItem name="SettingsNavigationRow" node="234:2756">
          <ShowcaseVariant label="Default" :width="361"><SettingsNavigationRow /></ShowcaseVariant>
        </ShowcaseItem>
        <ShowcaseItem name="SettingsInputField" node="234:2763">
          <ShowcaseVariant label="Vyplněné" :width="361"><SettingsInputField model-value="tomas@example.cz" /></ShowcaseVariant>
          <ShowcaseVariant label="Prázdné" :width="361"><SettingsInputField model-value="" placeholder="tvuj@email.cz" /></ShowcaseVariant>
        </ShowcaseItem>
      </ShowcaseSection>
    </main>
  </div>
</template>

<style scoped>
.showcase {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  min-height: 100vh;
  background: var(--color-neutral-200);
}

.showcase__nav {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 24px;
  height: 100vh;
  padding: 32px 20px;
  overflow-y: auto;
  background: var(--color-neutral-100);
  border-right: 1px solid var(--color-neutral-bar);
}

.showcase__brand {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-md);
  text-decoration: none;
}

.showcase__brand .text-body-xs {
  color: var(--color-neutral-muted);
}

.showcase__nav-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  margin: 0;
  padding: 0;
  list-style: none;
}

.showcase__nav-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: 12px;
  color: var(--color-primary-900);
  text-decoration: none;
}

.showcase__nav-link:hover,
.showcase__nav-link:focus-visible {
  background: var(--color-neutral-200);
  outline: none;
}

.showcase__nav-count {
  min-width: 24px;
  padding: 2px 8px;
  border-radius: var(--radius-full);
  background: var(--color-white);
  color: var(--color-neutral-muted);
  text-align: center;
}

.showcase__main {
  display: flex;
  flex-direction: column;
  gap: 48px;
  max-width: 1600px;
  padding: 40px 48px 96px;
}

.showcase__intro {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  color: var(--color-primary-900);
}

.showcase__intro p {
  max-width: 720px;
  color: var(--color-neutral-900);
}

.showcase__intro a {
  color: var(--color-primary-main);
}

.showcase__icons {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: var(--space-lg);
  width: 100%;
}

.showcase__icon {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  min-height: 80px;
  margin: 0;
  padding: 12px 8px;
  border-radius: 12px;
  background: var(--color-neutral-100);
  color: var(--color-black-900);
}

.showcase__icon figcaption {
  color: var(--color-neutral-900);
}

.showcase__stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
}

.showcase__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 24px;
}

.showcase__row--end {
  align-items: flex-end;
}

.showcase__column {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 24px;
  max-width: 100%;
  overflow-x: auto;
}

.showcase__scroll-row {
  display: flex;
  gap: 24px;
  width: 100%;
  padding-bottom: var(--space-md);
  overflow-x: auto;
}

@media (max-width: 900px) {
  .showcase {
    grid-template-columns: minmax(0, 1fr);
  }

  .showcase__nav {
    position: static;
    height: auto;
    border-right: 0;
    border-bottom: 1px solid var(--color-neutral-bar);
  }

  .showcase__nav-list {
    flex-direction: row;
    flex-wrap: wrap;
  }

  .showcase__main {
    padding: 24px 16px 64px;
  }
}
</style>
