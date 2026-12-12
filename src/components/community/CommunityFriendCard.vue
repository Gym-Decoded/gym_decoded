<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import type { SharedAchievement } from '../../lib/api/social'
import LoginStreak from '../home/LoginStreak.vue'
import UserAvatar from '../app/UserAvatar.vue'
import CommunityAchievementList from './CommunityAchievementList.vue'

/** Stat values are `null` when the friend has not allowed sharing them. */
const props = defineProps<{
  name: string
  handle: string
  avatarUrl?: string | null
  profileTo?: RouteLocationRaw
  /** `null` hides the streak when the friend does not share it. */
  streakDays: number | null
  weightKg: number | null
  energyKcal: number | null
  proteinG: number | null
  carbsG: number | null
  fatG: number | null
  achievements?: readonly SharedAchievement[]
}>()

const number = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 })
const format = (value: number, unit: string) => `${number.format(value)} ${unit}`

const isShared = <T extends { value: number | null }>(stat: T): stat is T & { value: number } => stat.value != null

const bodyStats = computed(() =>
  [
    { id: 'weight', label: 'Váha', value: props.weightKg, unit: 'kg' },
    { id: 'energy', label: 'Dnes snědeno', value: props.energyKcal, unit: 'kcal' },
  ].filter(isShared),
)

const macros = computed(() =>
  [
    { id: 'protein', label: 'Protein', value: props.proteinG },
    { id: 'carbs', label: 'Sacharidy', value: props.carbsG },
    { id: 'fat', label: 'Tuky', value: props.fatG },
  ].filter(isShared),
)
</script>

<template>
  <article class="community-friend-card" :aria-label="name">
    <header class="stack-sm">
      <div class="community-friend-card__header">
        <component :is="profileTo ? RouterLink : 'div'" :to="profileTo" class="community-friend-card__identity">
          <UserAvatar :src="avatarUrl" :name="name" />
          <div class="community-friend-card__name">
            <h3 class="text-body-md-semibold community-friend-card__title">{{ name }}</h3>
            <p class="text-body-xs community-friend-card__handle">{{ handle }}</p>
          </div>
        </component>
        <div class="community-friend-card__trailing">
          <LoginStreak v-if="streakDays != null" :days="streakDays" />
          <!-- Place for the host view's actions (e.g. the ellipsis menu in the friends list). -->
          <slot name="actions" />
        </div>
      </div>
      <CommunityAchievementList v-if="achievements?.length" :medals="achievements" icons-only />
    </header>

    <dl v-if="bodyStats.length" class="community-friend-card__row community-friend-card__row--body">
      <div v-for="stat in bodyStats" :key="stat.id" class="community-friend-card__stat" :data-stat="stat.id">
        <dt class="text-body-xs community-friend-card__stat-label">{{ stat.label }}</dt>
        <dd class="text-body-md-semibold">{{ format(stat.value, stat.unit) }}</dd>
      </div>
    </dl>

    <dl v-if="macros.length" class="community-friend-card__row community-friend-card__row--macros">
      <div
        v-for="stat in macros"
        :key="stat.id"
        class="community-friend-card__macro"
        :class="`community-friend-card__macro--${stat.id}`"
        :data-stat="stat.id"
      >
        <dt class="text-body-xs community-friend-card__stat-label">{{ stat.label }}</dt>
        <dd class="text-body-sm-semibold">{{ format(stat.value, 'g') }}</dd>
      </div>
    </dl>
    <p v-if="$slots.footer" class="community-friend-card__footer text-body-sm"><slot name="footer" /></p>
  </article>
</template>

<style scoped>
.community-friend-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
  width: 100%;
  padding: var(--space-lg);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.community-friend-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  min-height: 44px;
}

.community-friend-card__identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

a.community-friend-card__identity .community-friend-card__title {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.community-friend-card__name {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  min-width: 0;
}

.community-friend-card__title {
  display: -webkit-box;
  overflow: hidden;
  color: var(--color-black-800);
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.community-friend-card__handle {
  overflow: hidden;
  color: var(--color-neutral-strong);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.community-friend-card__trailing {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-sm);
}

.community-friend-card__trailing :deep(.login-streak--pill) {
  min-width: 0;
  padding-inline: var(--space-md);
}

.community-friend-card__row {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  margin: 0;
}

.community-friend-card__row--body {
  gap: var(--space-sm);
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.community-friend-card__row--macros {
  gap: var(--space-md);
}

.community-friend-card__stat,
.community-friend-card__macro {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  min-width: 0;
}

.community-friend-card__stat {
  padding: 12px;
}

.community-friend-card__stat + .community-friend-card__stat {
  border-inline-start: 1px solid var(--color-divider);
}

.community-friend-card__macro {
  border-top: 2px solid var(--macro-color);
  padding-block-start: var(--space-md);
}

.community-friend-card dd {
  margin: 0;
  color: var(--color-primary-900);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.community-friend-card__stat-label,
.community-friend-card__footer {
  color: var(--color-neutral-strong);
  overflow-wrap: anywhere;
}

.community-friend-card__footer {
  padding-top: var(--space-md);
  border-top: 1px solid var(--color-divider);
}

.community-friend-card__macro--protein {
  --macro-color: var(--color-nutrient-proteins);
}

.community-friend-card__macro--carbs {
  --macro-color: var(--color-nutrient-carbs);
}

.community-friend-card__macro--fat {
  --macro-color: var(--color-nutrient-fats);
}
</style>
