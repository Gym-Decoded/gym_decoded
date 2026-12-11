<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef, watch, watchEffect } from 'vue'
import PageHeader from '../../components/app/PageHeader.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import PageState from '../../components/app/PageState.vue'
import UserAvatar from '../../components/app/UserAvatar.vue'
import CommunityAchievementList from '../../components/community/CommunityAchievementList.vue'
import { applyProfileWrite, redeemReferral, updateProfile, useSession } from '../../lib/session'
import { errorMessage } from '../../lib/errors'
import { parseDecimal } from '../../lib/format'
import { ageError, heightError } from '../../lib/validation'
import { prepareAvatar } from '../../lib/avatar'
import { ACTIVITIES, GOALS, MAX_GOALS, PLANNING, SEXES, type Activity, type Goal, type Planning, type Sex } from '../../lib/profileOptions'
import { saveProfileAvatar } from '../../lib/api/settings'
import { getMyAchievements } from '../../lib/api/social'
import { useLoader } from '../../lib/mutation'

const { userId, profile, details } = useSession()

const achievements = useLoader(async () => userId.value ? getMyAchievements() : [])
watch(userId, () => {
  achievements.data.value = null
  void achievements.reload()
}, { immediate: true })
const earnedMedals = computed(() => (achievements.data.value ?? [])
  .filter((medal) => medal.tier > 0)
  .map((medal) => ({ id: medal.achievement_id, tier: medal.tier })))

const form = reactive({
  username: '',
  display_name: '',
  goals: [] as Goal[],
  activity: null as Activity | null,
  planning: null as Planning | null,
  sex: null as Sex | null,
  age: '',
  height: '',
  timezone: '',
})
let filled = false
watchEffect(() => {
  if (filled || !profile.value || !details.value) return
  filled = true
  Object.assign(form, {
    username: profile.value.username,
    display_name: profile.value.display_name ?? '',
    goals: [...details.value.goals],
    activity: details.value.activity_level,
    planning: details.value.meal_planning,
    sex: details.value.sex,
    age: details.value.age_years?.toString() ?? '',
    height: details.value.height_cm?.toString() ?? '',
    timezone: details.value.timezone,
  })
})

const timeZones = computed(() => {
  const list = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Europe/Prague', 'Europe/Bratislava']
  return list.includes(form.timezone) || !form.timezone ? list : [form.timezone, ...list]
})

const errors = computed(() => ({
  username: /^[a-z0-9_.]{3,7}$/.test(form.username) ? null : 'Uživatelské jméno: 3–7 znaků, malá písmena bez diakritiky, číslice, tečka nebo podtržítko.',
  display_name: form.display_name.length > 60 ? 'Jméno může mít nejvýš 60 znaků.' : null,
  goals: form.goals.length === 0 ? 'Vyber alespoň jeden cíl.' : null,
  age: ageError(form.age),
  height: heightError(form.height),
}))
const showErrors = ref(false)
const busy = ref(false)
const error = ref<string | null>(null)
const saved = ref(false)
const avatarInput = useTemplateRef<HTMLInputElement>('avatarInput')
const avatarBusy = ref(false)
const avatarError = ref<string | null>(null)
const avatarStatus = ref('')

function selectAvatar(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void changeAvatar(file)
}

async function changeAvatar(file: File | null) {
  const uid = userId.value
  if (!uid || !profile.value || busy.value || avatarBusy.value) return
  avatarError.value = null
  avatarStatus.value = ''
  if (file && file.size > 30 * 1024 * 1024) {
    avatarError.value = 'Vyber fotku menší než 30 MB.'
    return
  }
  avatarBusy.value = true
  try {
    const image = file ? await prepareAvatar(file).catch(() => null) : null
    if (file && !image) {
      avatarError.value = 'Fotku se nepodařilo načíst. Zkus obrázek ve formátu JPG, PNG nebo WebP.'
      return
    }
    if (userId.value !== uid) return
    await applyProfileWrite(async () => ({ profile: await saveProfileAvatar(uid, image) }))
    avatarStatus.value = image ? 'Profilová fotka uložena.' : 'Profilová fotka odebrána.'
  } catch (e) {
    avatarError.value = errorMessage(e, file ? 'Profilovou fotku se nepodařilo uložit.' : 'Profilovou fotku se nepodařilo odebrat.')
  } finally {
    avatarBusy.value = false
  }
}

function toggleGoal(goal: Goal) {
  saved.value = false
  if (form.goals.includes(goal)) form.goals = form.goals.filter((g) => g !== goal)
  else if (form.goals.length < MAX_GOALS) form.goals.push(goal)
}

async function save() {
  if (busy.value || avatarBusy.value) return
  showErrors.value = true
  saved.value = false
  error.value = null
  if (!userId.value || Object.values(errors.value).some(Boolean)) return
  busy.value = true
  try {
    await updateProfile({
      profile: { username: form.username, display_name: form.display_name.trim() },
      details: {
        goals: form.goals,
        activity_level: form.activity,
        meal_planning: form.planning,
        sex: form.sex,
        age_years: form.age ? Number(parseDecimal(form.age)) : null,
        height_cm: form.height ? parseDecimal(form.height) : null,
        timezone: form.timezone,
      },
    })
    saved.value = true
  } catch (e) {
    const code = (e as { code?: string }).code
    error.value = code === '23505' ? 'Toto uživatelské jméno už někdo používá.' : errorMessage(e, 'Profil se nepodařilo uložit.')
  } finally {
    busy.value = false
  }
}

const referral = ref('')
const referralBusy = ref(false)
const referralMessage = ref<string | null>(null)
const referralOk = ref(false)

async function redeem() {
  referralMessage.value = null
  const code = referral.value.trim().toUpperCase()
  if (!/^[A-Z0-9-]{3,32}$/.test(code)) {
    referralOk.value = false
    referralMessage.value = 'Kód má 3–32 znaků: písmena, číslice nebo pomlčka.'
    return
  }
  referralBusy.value = true
  try {
    const ok = await redeemReferral(code)
    referralOk.value = ok
    referralMessage.value = ok ? 'Kód jsme uložili.' : 'Kód neplatí nebo už byl vyčerpán.'
  } catch (e) {
    referralOk.value = false
    referralMessage.value = errorMessage(e, 'Kód se nepodařilo uložit.')
  } finally {
    referralBusy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Profil a tělesné údaje" back="/nastaveni" back-label="Nastavení" />
    <form class="stack" novalidate @submit.prevent="save">
      <section class="card stack-sm" aria-labelledby="card-heading">
        <h2 id="card-heading" class="text-body-lg-semibold">Profil</h2>
        <div class="row">
          <UserAvatar :src="profile?.avatar_url" :name="profile?.display_name || profile?.username" :size="64" />
          <div>
            <h3 class="text-body-sm-semibold">Profilová fotka</h3>
            <p class="muted text-body-xs">Zobrazí se u tvého jména v komunitě.</p>
          </div>
        </div>
        <div class="row">
          <input ref="avatarInput" type="file" accept="image/*" aria-label="Profilová fotka" hidden @change="selectAvatar" />
          <AppButton
            variant="secondary"
            :disabled="!profile || busy"
            :busy="avatarBusy"
            @click="avatarInput?.click()"
          >
            {{ profile?.avatar_url ? 'Změnit fotku' : 'Nahrát fotku' }}
          </AppButton>
          <AppButton
            v-if="profile?.avatar_url"
            variant="text"
            :disabled="busy || avatarBusy"
            @click="changeAvatar(null)"
          >
            Odebrat fotku
          </AppButton>
        </div>
        <p v-if="avatarError" class="danger-text text-body-sm" role="alert">{{ avatarError }}</p>
        <p v-if="avatarStatus" class="success-text text-body-sm" role="status">{{ avatarStatus }}</p>
        <AppField v-model="form.username" label="Uživatelské jméno" autocomplete="username" required :maxlength="7" hint="3–7 znaků. Podle něj tě najdou přátelé." :error="showErrors ? errors.username : null" />
        <AppField v-model="form.display_name" label="Zobrazované jméno" autocomplete="name" :maxlength="60" :error="showErrors ? errors.display_name : null" />
      </section>
      <section class="card stack-sm" aria-labelledby="goals-heading">
        <h2 id="goals-heading" class="text-body-lg-semibold">Cíle (nejvýš {{ MAX_GOALS }})</h2>
        <div class="row" role="group" aria-labelledby="goals-heading">
          <button
            v-for="g in GOALS"
            :key="g.value"
            type="button"
            class="chip"
            :aria-pressed="form.goals.includes(g.value)"
            :disabled="!form.goals.includes(g.value) && form.goals.length >= MAX_GOALS"
            @click="toggleGoal(g.value)"
          >
            {{ g.label }}
          </button>
        </div>
        <p v-if="showErrors && errors.goals" class="danger-text text-body-xs" role="alert">{{ errors.goals }}</p>
      </section>
      <section class="card stack-sm" aria-labelledby="habits-heading">
        <h2 id="habits-heading" class="text-body-lg-semibold">Aktivita a návyky</h2>
        <label class="text-body-sm stack-sm">
          Běžná aktivita
          <select v-model="form.activity" class="select">
            <option :value="null">Neuvedeno</option>
            <option v-for="a in ACTIVITIES" :key="a.value" :value="a.value">{{ a.label }} – {{ a.description }}</option>
          </select>
        </label>
        <label class="text-body-sm stack-sm">
          Jak často plánuješ jídlo
          <select v-model="form.planning" class="select">
            <option :value="null">Neuvedeno</option>
            <option v-for="p in PLANNING" :key="p.value" :value="p.value">{{ p.label }}</option>
          </select>
        </label>
      </section>
      <section class="card stack-sm" aria-labelledby="body-heading">
        <h2 id="body-heading" class="text-body-lg-semibold">Tělesné údaje</h2>
        <div class="row" role="group" aria-label="Pohlaví">
          <button v-for="s in SEXES" :key="s.value" type="button" class="chip" :aria-pressed="form.sex === s.value" @click="form.sex = s.value">{{ s.label }}</button>
          <button type="button" class="chip" :aria-pressed="form.sex === null" @click="form.sex = null">Neuvádět</button>
        </div>
        <div class="row">
          <AppField v-model="form.age" label="Věk" inputmode="numeric" suffix="let" :error="showErrors ? errors.age : null" />
          <AppField v-model="form.height" label="Výška" inputmode="decimal" suffix="cm" :error="showErrors ? errors.height : null" />
        </div>
        <p class="text-body-sm">Hmotnost zapisuješ v <RouterLink to="/zapis/vaha">zápisu hmotnosti</RouterLink>, aby zůstala historie měření.</p>
        <label class="text-body-sm stack-sm">
          Časové pásmo (určuje, kdy začíná nový den)
          <select v-model="form.timezone" class="select">
            <option v-for="tz in timeZones" :key="tz" :value="tz">{{ tz }}</option>
          </select>
        </label>
      </section>
      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      <p v-if="saved" class="success-text text-body-sm" role="status">Uloženo.</p>
      <AppButton type="submit" :busy="busy" :disabled="avatarBusy">Uložit profil</AppButton>
    </form>
    <section class="card stack-sm" aria-labelledby="achievement-heading">
      <h2 id="achievement-heading" class="text-body-lg-semibold">Moje medaile</h2>
      <PageState :loading="achievements.loading.value" :error="achievements.error.value" loading-text="Načítám medaile…" @retry="achievements.reload">
        <CommunityAchievementList v-if="earnedMedals.length" :medals="earnedMedals" />
        <p v-else class="muted text-body-sm">Zatím nemáš žádnou medaili.</p>
      </PageState>
      <div class="row">
        <AppButton variant="secondary" to="/komunita?tab=achievements">Všechny medaile</AppButton>
        <AppButton variant="text" to="/komunita/sdileni">Moje sdílení</AppButton>
      </div>
    </section>
    <section class="card stack-sm" aria-labelledby="referral-heading">
      <h2 id="referral-heading" class="text-body-lg-semibold">Doporučovací kód</h2>
      <p v-if="details?.referral_code" class="text-body-sm">Použitý kód: <strong>{{ details.referral_code }}</strong></p>
      <form v-else class="stack-sm" @submit.prevent="redeem">
        <AppField v-model="referral" label="Kód (nepovinné)" autocomplete="off" :maxlength="32" hint="Kód od přítele nebo z kampaně. Použít lze jeden kód." />
        <AppButton type="submit" variant="secondary" :busy="referralBusy">Použít kód</AppButton>
      </form>
      <p v-if="referralMessage" class="text-body-sm" :class="referralOk ? 'success-text' : 'danger-text'" role="status">{{ referralMessage }}</p>
    </section>
  </div>
</template>
