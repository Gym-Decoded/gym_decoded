<script setup lang="ts">
import { computed } from 'vue'
import type { SharedAchievement } from '../../lib/api/social'
import { ACHIEVEMENTS, MEDAL_TIERS } from './achievements'
import CommunityMedal from './CommunityMedal.vue'

const props = defineProps<{ medals: readonly SharedAchievement[]; iconsOnly?: boolean }>()
const earned = computed(() => ACHIEVEMENTS.flatMap((medal) => {
  const tier = props.medals.find((item) => item.id === medal.id)?.tier ?? 0
  const rank = MEDAL_TIERS[tier - 1]
  return rank ? [{ ...medal, rank }] : []
}))
</script>

<template>
  <ul
    v-if="earned.length"
    class="achievement-list list-reset"
    :class="{ 'achievement-list--icons': iconsOnly }"
    aria-label="Získané medaile"
  >
    <li v-for="medal in earned" :key="medal.id" class="text-body-xs" :class="{ 'achievement-list__medal': !iconsOnly }">
      <CommunityMedal class="achievement-list__art" :motif="medal.id" :metal="medal.rank.metal" :show-ribbon="false" />
      <span v-if="iconsOnly" class="visually-hidden">{{ medal.name }} – {{ medal.rank.label }}</span>
      <div v-else>
        <strong>{{ medal.name }}</strong>
        <span class="muted">{{ medal.rank.label }}</span>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.achievement-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm);
}

.achievement-list__medal {
  display: inline-flex;
  align-items: center;
  gap: var(--space-sm);
  min-width: 0;
  padding: var(--space-xs) var(--space-md) var(--space-xs) var(--space-sm);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
  color: var(--color-primary-900);
}

.achievement-list__medal span { display: block; }
.achievement-list__art { width: 34px; flex-shrink: 0; }
.achievement-list--icons .achievement-list__art { width: 48px; }
</style>
