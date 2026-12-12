import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { paths } from './paths'
import { SECTIONS, type Section } from './sections'
import AppShell from '../components/app/AppShell.vue'
import { initSession, loadProfile, useSession } from '../lib/session'
import { safeRedirect } from '../lib/redirect'
import { storeUrlFor } from '../lib/config'
import { updatePageHead } from '../seo/document'

declare module 'vue-router' {
  interface RouteMeta {
    /** Reachable without signing in. */
    public?: boolean
    /** Only for signed-out visitors (login, registration); signed-in users go to the diary. */
    guestOnly?: boolean
    /** Signed-in route that must work before onboarding is finished. */
    allowIncomplete?: boolean
    section?: Section
    title?: string
  }
}

const appRoutes: RouteRecordRaw[] = [
  { path: '', redirect: SECTIONS.diary.path },
  { path: paths.diary, component: () => import('../views/diary/DiaryView.vue'), meta: { section: 'diary', title: 'Deník' } },
  { path: paths.log, component: () => import('../views/log/LogMenuView.vue'), meta: { section: 'log', title: 'Zápis' } },
  { path: paths.logFood, component: () => import('../views/log/FoodSearchView.vue'), meta: { section: 'log', title: 'Přidat do deníku' } },
  { path: paths.quickNutrition, component: () => import('../views/log/QuickNutritionView.vue'), meta: { section: 'log', title: 'Přidat kalorie' } },
  { path: paths.savedMeals, component: () => import('../views/log/FoodLibraryView.vue'), meta: { section: 'log', title: 'Moje jídla' } },
  { path: paths.recipes, name: 'recipes', component: () => import('../views/log/FoodLibraryView.vue'), meta: { section: 'log', title: 'Moje recepty' } },
  { path: paths.newRecipe, component: () => import('../views/log/RecipeEditView.vue'), meta: { section: 'log', title: 'Nový recept' } },
  { path: paths.editRecipe, component: () => import('../views/log/RecipeEditView.vue'), meta: { section: 'log', title: 'Upravit recept' } },
  { path: paths.foodDetail, component: () => import('../views/log/FoodDetailView.vue'), meta: { section: 'log', title: 'Detail potraviny' } },
  { path: paths.customFood, component: () => import('../views/log/CustomFoodView.vue'), meta: { section: 'log', title: 'Nové jídlo' } },
  { path: paths.editCustomFood, component: () => import('../views/log/CustomFoodView.vue'), meta: { section: 'log', title: 'Upravit jídlo' } },
  { path: paths.editEntry, component: () => import('../views/log/EntryEditView.vue'), meta: { section: 'diary', title: 'Upravit záznam' } },
  { path: paths.weight, component: () => import('../views/log/WeightView.vue'), meta: { section: 'log', title: 'Hmotnost' } },
  { path: paths.activity, component: () => import('../views/log/ActivityView.vue'), meta: { section: 'log', title: 'Pohybová aktivita' } },
  { path: paths.editActivity, component: () => import('../views/log/ActivityView.vue'), meta: { section: 'log', title: 'Upravit aktivitu' } },
  { path: paths.barcode, component: () => import('../views/log/BarcodeView.vue'), meta: { section: 'log', title: 'Čárový kód' } },
  { path: paths.aiLog, component: () => import('../views/log/AiLogView.vue'), meta: { section: 'log', title: 'Hlas a fotka' } },
  { path: paths.workouts, component: () => import('../views/workout/WorkoutListView.vue'), meta: { section: 'workout', title: 'Trénink' } },
  { path: paths.newWorkout, component: () => import('../views/workout/WorkoutEditView.vue'), meta: { section: 'workout', title: 'Sestavit trénink' } },
  { path: paths.workout, component: () => import('../views/workout/WorkoutOverviewView.vue'), meta: { section: 'workout', title: 'Přehled tréninku' } },
  { path: paths.editWorkout, component: () => import('../views/workout/WorkoutEditView.vue'), meta: { section: 'workout', title: 'Upravit trénink' } },
  { path: paths.exercises, component: () => import('../views/workout/ExercisesView.vue'), meta: { section: 'workout', title: 'Moje cviky' } },
  { path: paths.workoutSession, component: () => import('../views/workout/WorkoutSessionView.vue'), meta: { section: 'workout', title: 'Průběh tréninku' } },
  { path: paths.workoutHistory, component: () => import('../views/workout/WorkoutHistoryView.vue'), meta: { section: 'workout', title: 'Historie tréninků' } },
  { path: paths.sessionDetail, component: () => import('../views/workout/SessionDetailView.vue'), meta: { section: 'workout', title: 'Detail tréninku' } },
  { path: paths.statistics, component: () => import('../views/stats/StatisticsView.vue'), meta: { section: 'statistics', title: 'Statistiky' } },
  { path: paths.exerciseStats, component: () => import('../views/stats/ExerciseStatsView.vue'), meta: { section: 'statistics', title: 'Detail cviku' } },
  { path: paths.community, name: 'community', component: () => import('../views/community/CommunityView.vue'), meta: { section: 'community', title: 'Komunita' } },
  { path: paths.communityProfile, name: 'community-profile', component: () => import('../views/community/CommunityProfileView.vue'), meta: { section: 'community', title: 'Profil' } },
  { path: paths.addFriend, component: () => import('../views/community/AddFriendView.vue'), meta: { section: 'community', title: 'Přidat přítele' } },
  { path: paths.sharing, component: () => import('../views/community/SharingView.vue'), meta: { section: 'community', title: 'Sdílení s přáteli' } },
  { path: paths.coachingClient, name: 'coaching-client', component: () => import('../views/community/CoachingClientView.vue'), props: true, meta: { section: 'community', title: 'Deník klienta' } },
  { path: paths.invite, name: 'friend-invite', component: () => import('../views/community/InviteView.vue'), meta: { section: 'community', title: 'Pozvánka' } },
  { path: paths.settings, component: () => import('../views/settings/SettingsView.vue'), meta: { section: 'settings', title: 'Nastavení' } },
  { path: paths.coaching, name: 'coaching', component: () => import('../views/settings/CoachingSettingsView.vue'), meta: { section: 'settings', title: 'Trenérská spolupráce' } },
  { path: paths.profile, component: () => import('../views/settings/ProfileSettingsView.vue'), meta: { section: 'settings', title: 'Profil' } },
  { path: paths.goals, component: () => import('../views/settings/GoalsSettingsView.vue'), meta: { section: 'settings', title: 'Výživové cíle' } },
  { path: paths.reminders, component: () => import('../views/settings/RemindersView.vue'), meta: { section: 'settings', title: 'Připomínky' } },
  { path: paths.consents, component: () => import('../views/settings/ConsentsView.vue'), meta: { section: 'settings', title: 'Souhlasy a personalizace' } },
  { path: paths.recoverySettings, component: () => import('../views/settings/RecoverySettingsView.vue'), meta: { section: 'settings', title: 'Výchozí regenerace' } },
  { path: paths.address, component: () => import('../views/settings/AddressView.vue'), meta: { section: 'settings', title: 'Doručovací adresa' } },
  { path: paths.account, component: () => import('../views/settings/AccountView.vue'), meta: { section: 'settings', title: 'Účet a zabezpečení' } },
  { path: paths.data, component: () => import('../views/settings/DataView.vue'), meta: { section: 'settings', title: 'Export a smazání účtu' } },
]

const routes: RouteRecordRaw[] = [
  { path: paths.welcome, component: () => import('../views/auth/WelcomeView.vue'), meta: { public: true, guestOnly: true, title: 'Vítej' } },
  { path: paths.login, component: () => import('../views/auth/LoginView.vue'), meta: { public: true, guestOnly: true, title: 'Přihlášení' } },
  { path: paths.register, component: () => import('../views/auth/RegisterView.vue'), meta: { public: true, guestOnly: true, title: 'Registrace' } },
  { path: paths.registerEmail, component: () => import('../views/auth/RegisterEmailView.vue'), meta: { public: true, guestOnly: true, title: 'Vytvořit účet' } },
  { path: paths.confirm, component: () => import('../views/auth/ConfirmView.vue'), meta: { public: true, title: 'Potvrzení e-mailu' } },
  { path: paths.forgotPassword, component: () => import('../views/auth/ForgotPasswordView.vue'), meta: { public: true, title: 'Obnova hesla' } },
  { path: paths.resetPassword, component: () => import('../views/auth/ResetPasswordView.vue'), meta: { public: true, title: 'Nové heslo' } },
  { path: paths.about, component: () => import('../views/AboutView.vue'), meta: { public: true, title: 'O aplikaci a zdroje dat' } },
  { path: paths.onboarding, component: () => import('../views/OnboardingView.vue'), meta: { allowIncomplete: true, title: 'Úvodní nastavení' } },
  ...[paths.shop, paths.legacyShop].map(
    (path): RouteRecordRaw => ({
      path: `/${path}`,
      component: () => import('../views/NotFoundView.vue'),
      meta: { public: true, title: 'Obchod' },
      beforeEnter: (to) => {
        window.location.replace(storeUrlFor(to.fullPath))
        return false
      },
    }),
  ),
  { path: '/', component: AppShell, children: appRoutes },
  { path: '/:pathMatch(.*)*', component: () => import('../views/NotFoundView.vue'), meta: { public: true, title: 'Stránka nenalezena' } },
]

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
})

router.beforeEach(async (to) => {
  await initSession()
  const { session, onboarded } = useSession()

  if (!session.value) {
    if (to.meta.public) return true
    // Opening the diary starts at the welcome screen for guests; other deep links return after sign-in.
    if (to.fullPath === '/' || to.fullPath === '/denik') return '/vitej'
    return { path: '/prihlaseni', query: { redirect: to.fullPath } }
  }

  try {
    await loadProfile()
  } catch {
    // Network problems surface on the page itself; never block navigation here.
  }

  if (to.meta.guestOnly) return safeRedirect(to.query.redirect)
  if (!to.meta.public && !to.meta.allowIncomplete && !onboarded.value) {
    return { path: '/uvod', query: to.fullPath === '/denik' ? {} : { redirect: to.fullPath } }
  }
  return true
})

router.afterEach((to, _from, failure) => {
  if (!failure) updatePageHead(to.path, to.meta.title)
})
