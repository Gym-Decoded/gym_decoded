<script setup lang="ts">
import { computed, useId } from 'vue'
import AppIcon from '../base/AppIcon.vue'

export interface ActivityItem {
  id: string | number
  name: string
  /** Secondary line, e.g. duration. */
  detail: string
  kcal: number | null
  /** Short status shown next to the name, e.g. "Ukončeno předčasně". */
  badge?: string
}

const props = withDefaults(
  defineProps<{
    items?: ActivityItem[]
    title?: string
    emptyHint?: string
    addLabel?: string
    note?: string
  }>(),
  {
    items: () => [
      { id: 1, name: 'Push den', detail: '52 min', kcal: 310 },
      { id: 2, name: 'Běh', detail: '30 min · vlastní odhad', kcal: 280 },
    ],
    title: 'Pohybová aktivita',
    emptyHint: 'Zatím žádný trénink.',
    addLabel: 'Přidat trénink',
    note: undefined,
  },
)

const emit = defineEmits<{ add: []; open: [item: ActivityItem] }>()

const titleId = useId()
const totalKcal = computed(() => Math.round(props.items.reduce((sum, item) => sum + (item.kcal ?? 0), 0)))
</script>

<template>
  <section class="activity-section" :aria-labelledby="titleId">
    <div class="activity-section__header">
      <span class="activity-section__icon" aria-hidden="true"><AppIcon name="fire" /></span>
      <h2 :id="titleId" class="activity-section__title text-body-md-semibold">{{ title }}</h2>
      <p class="activity-section__total text-body-sm-semibold">{{ totalKcal }} kcal</p>
    </div>
    <button v-for="item in items" :key="item.id" type="button" class="activity-section__row" @click="emit('open', item)">
      <span class="activity-section__details">
        <span class="activity-section__name text-body-sm-semibold">{{ item.name }}</span>
        <span class="activity-section__detail text-body-xs">
          <span v-if="item.badge" class="badge badge--almost">{{ item.badge }}</span>
          {{ item.detail }}
        </span>
      </span>
      <span v-if="item.kcal != null" class="activity-section__kcal text-body-sm-semibold">{{ Math.round(item.kcal) }} kcal</span>
      <AppIcon class="activity-section__chevron" name="arrow-sm" />
    </button>
    <p v-if="items.length === 0" class="activity-section__empty text-body-sm">{{ emptyHint }}</p>
    <button type="button" class="activity-section__add text-body-sm-semibold" @click="emit('add')">+ {{ addLabel }}</button>
    <p v-if="note" class="activity-section__note text-body-xs">{{ note }}</p>
  </section>
</template>

<style scoped>
.activity-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.activity-section__header {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.activity-section__icon {
  display: flex;
  color: var(--color-nutrient-proteins);
}

.activity-section__title {
  flex: 1 0 0;
  min-width: 0;
  color: var(--color-black-800);
}

.activity-section__total {
  flex-shrink: 0;
  color: var(--color-neutral-900);
  white-space: nowrap;
}

.activity-section__row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  padding: 12px 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-black-800);
  text-align: left;
  cursor: pointer;
}

.activity-section__details {
  display: flex;
  flex: 1 0 0;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-sm);
  min-width: 0;
}

.activity-section__name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.activity-section__detail {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  color: var(--color-neutral-muted);
}

.activity-section__kcal {
  flex-shrink: 0;
  white-space: nowrap;
}

/* arrow-sm points down; rotated it reads as "open detail". */
.activity-section__chevron {
  flex-shrink: 0;
  color: var(--color-neutral-muted);
  transform: rotate(-90deg);
}

.activity-section__empty,
.activity-section__note {
  color: var(--color-neutral-muted);
}

.activity-section__add {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: var(--space-md);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-neutral-200);
  color: var(--color-primary-800);
  cursor: pointer;
}

.activity-section__row:focus-visible,
.activity-section__add:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
