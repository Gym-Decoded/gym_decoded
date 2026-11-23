<script setup lang="ts">
import { computed } from 'vue'
import LoginStreak from '../home/LoginStreak.vue'

/** Stat values are `null` when the friend has not allowed sharing them. */
const props = withDefaults(
  defineProps<{
    name?: string
    handle?: string
    initials?: string
    /** `null` hides the streak when the friend does not share it. */
    streakDays?: number | null
    weightKg?: number | null
    energyKcal?: number | null
    proteinG?: number | null
    carbsG?: number | null
    fatG?: number | null
  }>(),
  {
    name: 'Jakub Novák',
    handle: '@jakubnovak',
    initials: 'JK',
    streakDays: 7,
    weightKg: 82.5,
    energyKcal: 2140,
    proteinG: 152,
    carbsG: 248,
    fatG: 60,
  },
)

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
    <div class="community-friend-card__header">
      <div class="community-friend-card__identity">
        <span class="community-friend-card__avatar text-body-sm-semibold" aria-hidden="true">{{ initials }}</span>
        <div class="community-friend-card__name">
          <h3 class="text-body-md-semibold community-friend-card__title">{{ name }}</h3>
          <p class="text-body-xs community-friend-card__handle">{{ handle }}</p>
        </div>
      </div>
      <div class="community-friend-card__trailing">
        <LoginStreak v-if="streakDays != null" class="community-friend-card__streak" :days="streakDays" />
        <!-- Place for the host view's actions (e.g. the ellipsis menu in the friends list). -->
        <slot name="actions" />
      </div>
    </div>

    <dl v-if="bodyStats.length" class="community-friend-card__row community-friend-card__row--body">
      <div v-for="stat in bodyStats" :key="stat.id" class="community-friend-card__stat" :data-stat="stat.id">
        <dt class="text-body-xs community-friend-card__stat-label">{{ stat.label }}</dt>
        <dd class="text-body-md-semibold community-friend-card__stat-value">{{ format(stat.value, stat.unit) }}</dd>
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
        <dd class="text-body-sm-semibold community-friend-card__macro-value">{{ format(stat.value, 'g') }}</dd>
      </div>
    </dl>
  </article>
</template>

<style scoped>
.community-friend-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.community-friend-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  height: 40px;
}

.community-friend-card__identity {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
}

.community-friend-card__avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 20px;
  background: var(--color-primary-100);
  color: var(--color-primary-900);
}

.community-friend-card__name {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  min-width: 0;
  white-space: nowrap;
}

.community-friend-card__title {
  overflow: hidden;
  color: var(--color-neutral-900);
  text-overflow: ellipsis;
}

.community-friend-card__handle {
  overflow: hidden;
  color: var(--color-neutral-muted);
  text-overflow: ellipsis;
}

.community-friend-card__trailing {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-sm);
}

.community-friend-card__streak {
  min-width: 76px;
}

.community-friend-card__row {
  display: flex;
  align-items: flex-start;
  height: 40px;
  margin: 0;
  white-space: nowrap;
}

.community-friend-card__row--body {
  gap: var(--space-lg);
}

.community-friend-card__row--macros {
  justify-content: space-between;
}

.community-friend-card__stat {
  display: flex;
  flex: 1 0 0;
  flex-direction: column;
  gap: var(--space-xs);
  min-width: 0;
}

.community-friend-card__macro {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  width: 96px;
}

.community-friend-card dd {
  margin: 0;
}

.community-friend-card__stat-label {
  color: var(--color-neutral-muted);
}

.community-friend-card__stat-value {
  color: var(--color-primary-900);
}

.community-friend-card__macro--protein .community-friend-card__macro-value {
  color: var(--color-nutrient-proteins);
}

.community-friend-card__macro--carbs .community-friend-card__macro-value {
  color: var(--color-nutrient-carbs);
}

.community-friend-card__macro--fat .community-friend-card__macro-value {
  color: var(--color-nutrient-fats);
}
</style>
