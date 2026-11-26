<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import FoodImage from './FoodImage.vue'
import type { FoodItemState } from './types'

const state = defineModel<FoodItemState>('state', { default: 'default' })

withDefaults(
  defineProps<{
    foodName?: string
    imageUrl?: string | null
    portion?: string
    kcal?: number
    deleteLabel?: string
    /** Shows an "Upravit" action next to "Smazat" when the row is opened. */
    editLabel?: string
    detailTo?: RouteLocationRaw
  }>(),
  {
    foodName: 'Ovesná kaše',
    portion: '1 porce · 250 g',
    kcal: 320,
    deleteLabel: 'Smazat',
    editLabel: undefined,
  },
)

const emit = defineEmits<{ delete: []; edit: [] }>()

const SWIPE_THRESHOLD = 30
let startX: number | null = null
// A finished swipe gesture must not also toggle the row through the trailing click.
let suppressClick = false

function toggle() {
  if (suppressClick) {
    suppressClick = false
    return
  }
  state.value = state.value === 'swipe' ? 'default' : 'swipe'
}

function remove() {
  emit('delete')
  state.value = 'deleted'
}

function onKeydown(event: KeyboardEvent) {
  suppressClick = false
  if (event.key === 'Escape' && state.value === 'swipe') state.value = 'default'
}

function onPointerDown(event: PointerEvent) {
  startX = event.clientX
  suppressClick = false
}

function onPointerUp(event: PointerEvent) {
  if (startX === null) return
  const delta = event.clientX - startX
  startX = null
  if (Math.abs(delta) < SWIPE_THRESHOLD) return
  suppressClick = true
  state.value = delta < 0 ? 'swipe' : 'default'
}
</script>

<template>
  <div v-if="state === 'deleted'" class="food-item-row food-item-row--deleted" aria-hidden="true" />
  <div
    v-else
    class="food-item-row"
    :class="`food-item-row--${state}`"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @keydown="onKeydown"
  >
    <button type="button" class="food-item-row__main" :aria-expanded="state === 'swipe'" @click="toggle">
      <FoodImage :src="imageUrl" :size="40" />
      <span class="food-item-row__details">
        <span class="food-item-row__name text-body-sm-semibold">{{ foodName }}</span>
        <span class="food-item-row__portion text-body-xs">{{ portion }}</span>
      </span>
      <span class="food-item-row__kcal text-body-sm-semibold">{{ kcal }} kcal</span>
    </button>
    <button
      v-if="state === 'swipe' && editLabel"
      type="button"
      class="food-item-row__action food-item-row__action--secondary text-body-sm-semibold"
      :aria-label="`${editLabel} ${foodName}`"
      @click="emit('edit')"
    >
      {{ editLabel }}
    </button>
    <RouterLink
      v-if="state === 'swipe' && detailTo"
      :to="detailTo"
      class="food-item-row__action food-item-row__action--secondary text-body-sm-semibold"
      :aria-label="`Detail ${foodName}`"
    >
      Detail
    </RouterLink>
    <button
      v-if="state === 'swipe'"
      type="button"
      class="food-item-row__action text-body-sm-semibold"
      :aria-label="`${deleteLabel} ${foodName}`"
      @click="remove"
    >
      {{ deleteLabel }}
    </button>
  </div>
</template>

<style scoped>
.food-item-row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  padding: 12px 0;
  border-radius: var(--radius-md);
  touch-action: pan-y;
}

.food-item-row--swipe {
  padding: var(--space-md);
  background: var(--color-neutral-200);
}

.food-item-row--swipe:has(.food-item-row__action--secondary) {
  flex-wrap: wrap;
  justify-content: flex-end;
}

.food-item-row--swipe:has(.food-item-row__action--secondary) .food-item-row__main {
  flex-basis: 100%;
}

.food-item-row--deleted {
  height: 24px;
  padding: 0;
}

.food-item-row__main {
  display: flex;
  flex: 1 0 0;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-black-800);
  text-align: left;
  cursor: pointer;
}

.food-item-row__details {
  display: flex;
  flex: 1 0 0;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-sm);
  min-width: 0;
}

.food-item-row__name,
.food-item-row__portion {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.food-item-row__portion {
  color: var(--color-neutral-muted);
}

.food-item-row__kcal {
  flex-shrink: 0;
  white-space: nowrap;
}

.food-item-row__action {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 71px;
  padding: var(--space-md);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-state-danger);
  color: var(--color-white);
  cursor: pointer;
  text-decoration: none;
}

.food-item-row__action--secondary {
  background: var(--color-primary-main);
}

.food-item-row__main:focus-visible,
.food-item-row__action:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
