import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import AppShell from '../components/app/AppShell.vue'
import { initSession, loadProfile, useSession } from '../lib/session'

declare module 'vue-router' {
  interface RouteMeta {
    /** Reachable without signing in. */
    public?: boolean
    /** Only for signed-out visitors (login, registration); signed-in users go to the diary. */
    guestOnly?: boolean
    /** Signed-in route that must work before onboarding is finished. */
    allowIncomplete?: boolean
    section?: 'diary' | 'workout' | 'log' | 'statistics' | 'community' | 'shop' | 'settings'
    title?: string
  }
}

const appRoutes: RouteRecordRaw[] = [
  { path: '', redirect: '/denik' },
  { path: 'denik', component: () => import('../views/diary/DiaryView.vue'), meta: { section: 'diary', title: 'Deník' } },
  { path: 'zapis', component: () => import('../views/log/LogMenuView.vue'), meta: { section: 'log', title: 'Zápis' } },
  { path: 'zapis/jidlo', component: () => import('../views/log/FoodSearchView.vue'), meta: { section: 'log', title: 'Přidat do deníku' } },
  { path: 'zapis/potravina/:id(\\d+)', component: () => import('../views/log/FoodDetailView.vue'), meta: { section: 'log', title: 'Detail potraviny' } },
  { path: 'zapis/vlastni-potravina', component: () => import('../views/log/CustomFoodView.vue'), meta: { section: 'log', title: 'Vlastní potravina' } },
  { path: 'zapis/vlastni-potravina/:id(\\d+)', component: () => import('../views/log/CustomFoodView.vue'), meta: { section: 'log', title: 'Upravit vlastní potravinu' } },
  { path: 'zapis/zaznam/:id(\\d+)', component: () => import('../views/log/EntryEditView.vue'), meta: { section: 'diary', title: 'Upravit záznam' } },
  { path: 'zapis/vaha', component: () => import('../views/log/WeightView.vue'), meta: { section: 'log', title: 'Hmotnost' } },
  { path: 'zapis/aktivita', component: () => import('../views/log/ActivityView.vue'), meta: { section: 'log', title: 'Pohybová aktivita' } },
  { path: 'zapis/aktivita/:id(\\d+)', component: () => import('../views/log/ActivityView.vue'), meta: { section: 'log', title: 'Upravit aktivitu' } },
  { path: 'zapis/kod', component: () => import('../views/log/BarcodeView.vue'), meta: { section: 'log', title: 'Čárový kód' } },
  { path: 'zapis/ai', component: () => import('../views/log/AiLogView.vue'), meta: { section: 'log', title: 'Hlas a fotka' } },
  { path: 'trenink', component: () => import('../views/workout/WorkoutListView.vue'), meta: { section: 'workout', title: 'Trénink' } },
  { path: 'trenink/novy', component: () => import('../views/workout/WorkoutEditView.vue'), meta: { section: 'workout', title: 'Sestavit trénink' } },
  { path: 'trenink/:id(\\d+)', component: () => import('../views/workout/WorkoutOverviewView.vue'), meta: { section: 'workout', title: 'Přehled tréninku' } },
  { path: 'trenink/:id(\\d+)/upravit', component: () => import('../views/workout/WorkoutEditView.vue'), meta: { section: 'workout', title: 'Upravit trénink' } },
  { path: 'trenink/cviky', component: () => import('../views/workout/ExercisesView.vue'), meta: { section: 'workout', title: 'Moje cviky' } },
  { path: 'trenink/probiha', component: () => import('../views/workout/WorkoutSessionView.vue'), meta: { section: 'workout', title: 'Průběh tréninku' } },
  { path: 'trenink/historie', component: () => import('../views/workout/WorkoutHistoryView.vue'), meta: { section: 'workout', title: 'Historie tréninků' } },
  { path: 'trenink/historie/:id(\\d+)', component: () => import('../views/workout/SessionDetailView.vue'), meta: { section: 'workout', title: 'Detail tréninku' } },
  { path: 'statistiky', component: () => import('../views/stats/StatisticsView.vue'), meta: { section: 'statistics', title: 'Statistiky' } },
  { path: 'statistiky/cviky/:id(\\d+)', component: () => import('../views/stats/ExerciseStatsView.vue'), meta: { section: 'statistics', title: 'Detail cviku' } },
  { path: 'komunita', component: () => import('../views/community/CommunityView.vue'), meta: { section: 'community', title: 'Komunita' } },
  { path: 'komunita/pridat', component: () => import('../views/community/AddFriendView.vue'), meta: { section: 'community', title: 'Přidat přítele' } },
  { path: 'komunita/sdileni', component: () => import('../views/community/SharingView.vue'), meta: { section: 'community', title: 'Sdílení s přáteli' } },
  { path: 'pozvanka/:code', component: () => import('../views/community/InviteView.vue'), meta: { section: 'community', title: 'Pozvánka' } },
  { path: 'obchod', component: () => import('../views/shop/ShopView.vue'), meta: { section: 'shop', title: 'Obchod' } },
  { path: 'obchod/kolekce/:slug', component: () => import('../views/shop/CollectionView.vue'), meta: { section: 'shop', title: 'Kolekce' } },
  { path: 'obchod/produkt/:slug', component: () => import('../views/shop/ProductView.vue'), meta: { section: 'shop', title: 'Produkt' } },
  { path: 'obchod/kosik', component: () => import('../views/shop/CartView.vue'), meta: { section: 'shop', title: 'Košík' } },
  { path: 'obchod/objednavka', component: () => import('../views/shop/CheckoutView.vue'), meta: { section: 'shop', title: 'Objednávka' } },
  { path: 'obchod/objednavky', component: () => import('../views/shop/OrdersView.vue'), meta: { section: 'shop', title: 'Moje objednávky' } },
  { path: 'obchod/objednavky/:id(\\d+)', component: () => import('../views/shop/OrderDetailView.vue'), meta: { section: 'shop', title: 'Objednávka' } },
  { path: 'nastaveni', component: () => import('../views/settings/SettingsView.vue'), meta: { section: 'settings', title: 'Nastavení' } },
  { path: 'nastaveni/profil', component: () => import('../views/settings/ProfileSettingsView.vue'), meta: { section: 'settings', title: 'Profil' } },
  { path: 'nastaveni/cile', component: () => import('../views/settings/GoalsSettingsView.vue'), meta: { section: 'settings', title: 'Výživové cíle' } },
  { path: 'nastaveni/pripominky', component: () => import('../views/settings/RemindersView.vue'), meta: { section: 'settings', title: 'Připomínky' } },
  { path: 'nastaveni/souhlasy', component: () => import('../views/settings/ConsentsView.vue'), meta: { section: 'settings', title: 'Souhlasy a personalizace' } },
  { path: 'nastaveni/regenerace', component: () => import('../views/settings/RecoverySettingsView.vue'), meta: { section: 'settings', title: 'Výchozí regenerace' } },
  { path: 'nastaveni/adresa', component: () => import('../views/settings/AddressView.vue'), meta: { section: 'settings', title: 'Doručovací adresa' } },
  { path: 'nastaveni/ucet', component: () => import('../views/settings/AccountView.vue'), meta: { section: 'settings', title: 'Účet a zabezpečení' } },
  { path: 'nastaveni/data', component: () => import('../views/settings/DataView.vue'), meta: { section: 'settings', title: 'Export a smazání účtu' } },
]

const routes: RouteRecordRaw[] = [
  { path: '/vitej', component: () => import('../views/auth/WelcomeView.vue'), meta: { public: true, guestOnly: true, title: 'Vítej' } },
  { path: '/prihlaseni', component: () => import('../views/auth/LoginView.vue'), meta: { public: true, guestOnly: true, title: 'Přihlášení' } },
  { path: '/registrace', component: () => import('../views/auth/RegisterView.vue'), meta: { public: true, guestOnly: true, title: 'Registrace' } },
  { path: '/registrace/email', component: () => import('../views/auth/RegisterEmailView.vue'), meta: { public: true, guestOnly: true, title: 'Vytvořit účet' } },
  { path: '/potvrzeni', component: () => import('../views/auth/ConfirmView.vue'), meta: { public: true, title: 'Potvrzení e-mailu' } },
  { path: '/zapomenute-heslo', component: () => import('../views/auth/ForgotPasswordView.vue'), meta: { public: true, title: 'Obnova hesla' } },
  { path: '/nove-heslo', component: () => import('../views/auth/ResetPasswordView.vue'), meta: { public: true, title: 'Nové heslo' } },
  { path: '/o-aplikaci', component: () => import('../views/AboutView.vue'), meta: { public: true, title: 'O aplikaci a zdroje dat' } },
  { path: '/uvod', component: () => import('../views/OnboardingView.vue'), meta: { allowIncomplete: true, title: 'Úvodní nastavení' } },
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
    // Opening the app itself starts at the welcome screen; deep links return after sign-in.
    if (to.fullPath === '/' || to.fullPath === '/denik') return '/vitej'
    return { path: '/prihlaseni', query: { redirect: to.fullPath } }
  }

  try {
    await loadProfile()
  } catch {
    // Network problems surface on the page itself; never block navigation here.
  }

  if (to.meta.guestOnly) {
    const redirect = typeof to.query.redirect === 'string' && to.query.redirect.startsWith('/') ? to.query.redirect : '/denik'
    return redirect
  }
  if (!to.meta.public && !to.meta.allowIncomplete && !onboarded.value) {
    return { path: '/uvod', query: to.fullPath === '/denik' ? {} : { redirect: to.fullPath } }
  }
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Gym Decoded` : 'Gym Decoded'
})
