<script setup lang="ts">
import { nextTick } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import { formatKg, formatNumber } from './statistics'

const props = defineProps<{ name: string; lastLoadKg?: number | null; lastReps?: number | null; favoritePending?: boolean }>()
const favorite = defineModel<boolean>('favorite', { default: false })
const emit = defineEmits<{ open: [] }>()

async function toggleFavorite(event: MouseEvent) {
  if (props.favoritePending) return
  const button = event.currentTarget
  const restoreFocus = document.activeElement === button
  favorite.value = !favorite.value
  if (restoreFocus && button instanceof HTMLButtonElement) {
    await nextTick()
    button.focus()
  }
}
</script>

<template>
  <tr class="exercise-row text-body-md-semibold" @click="emit('open')">
    <th scope="row">
      <button type="button" class="exercise-row__open" @click.stop="emit('open')">{{ name }}</button>
    </th>
    <td>{{ formatKg(lastLoadKg) }}</td>
    <td>{{ lastReps == null || !Number.isFinite(lastReps) ? '—' : formatNumber(lastReps) }}</td>
    <td>
      <button
        type="button"
        class="exercise-row__favorite"
        :aria-label="`Oblíbený cvik ${name}`"
        :aria-pressed="favorite"
        :aria-disabled="favoritePending || undefined"
        @click.stop="toggleFavorite"
      >
        <AppIcon :name="favorite ? 'star' : 'star-inactive'" />
      </button>
    </td>
  </tr>
</template>

<style scoped>
.exercise-row {
  height: 62px;
  color: var(--color-black-800);
  cursor: pointer;
}

.exercise-row > * {
  padding: 0 0 0 var(--space-md);
  border-bottom: 1px solid var(--color-neutral-300);
  text-align: left;
}

.exercise-row > th {
  padding-left: var(--space-lg);
}

.exercise-row__open,
.exercise-row__favorite {
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  cursor: pointer;
}

.exercise-row__open {
  width: 100%;
  min-height: 44px;
  color: inherit;
  text-align: left;
  overflow-wrap: anywhere;
}

.exercise-row__favorite {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-md);
  color: var(--color-neutral-muted);
}

.exercise-row__favorite[aria-pressed='true'] {
  color: var(--color-nutrient-proteins);
}

.exercise-row button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}
</style>
