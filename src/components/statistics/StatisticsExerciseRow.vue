<script setup lang="ts">
import { nextTick } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import { kg, num } from '../../lib/format'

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
  <tr class="exercise-row text-body-sm-semibold">
    <th scope="row">
      <button type="button" class="exercise-row__open" @click="emit('open')">
        <span>
          {{ name }}
          <span class="exercise-row__summary muted text-body-xs">
            <template v-if="lastLoadKg != null">{{ kg(lastLoadKg) }}</template>
            <template v-if="lastReps != null"><template v-if="lastLoadKg != null"> · </template>{{ num(lastReps) }} opakování</template>
            <template v-if="lastLoadKg == null && lastReps == null">—</template>
          </span>
        </span>
        <AppIcon name="angle-right" :width="6" />
      </button>
    </th>
    <td class="exercise-row__metric">{{ kg(lastLoadKg) }}</td>
    <td class="exercise-row__metric">{{ num(lastReps) }}</td>
    <td>
      <button
        type="button"
        class="exercise-row__favorite"
        :aria-label="`Oblíbený cvik ${name}`"
        :aria-pressed="favorite"
        :aria-disabled="favoritePending || undefined"
        @click="toggleFavorite"
      >
        <AppIcon :name="favorite ? 'star' : 'star-inactive'" />
      </button>
    </td>
  </tr>
</template>

<style scoped>
.exercise-row {
  position: relative;
  height: 62px;
  color: var(--color-black-800);
}

.exercise-row > * {
  padding: 0 var(--space-sm);
  border-bottom: 1px solid var(--color-divider);
  text-align: left;
}

.exercise-row > th {
  padding-left: var(--space-md);
}

.exercise-row > td:last-child {
  padding: 0;
}

.exercise-row:last-child > * {
  border-bottom: 0;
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
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  min-height: 44px;
  color: var(--color-primary-800);
  text-align: left;
  overflow-wrap: anywhere;
}

@media (hover: hover) {
  .exercise-row:hover {
    background: var(--color-neutral-100);
  }
}

/* Stretches the open button's hit area over the whole row. */
.exercise-row__open::after {
  content: '';
  position: absolute;
  inset: 0;
}

.exercise-row__favorite {
  position: relative;
  z-index: 1;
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

.exercise-row__summary {
  display: none;
}

@media (width < 560px) {
  .exercise-row__metric {
    display: none;
  }

  .exercise-row__open {
    justify-content: space-between;
    gap: var(--space-lg);
    padding-block: var(--space-md);
    padding-inline-end: var(--space-md);
  }

  .exercise-row__summary {
    display: block;
    margin-top: var(--space-sm);
  }
}

.exercise-row button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}
</style>
