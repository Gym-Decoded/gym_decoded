<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import { formatKg } from './statistics'

const props = withDefaults(
  defineProps<{
    name?: string
    /** Load of the most recent recorded set; `null` when the exercise has no usable load. */
    lastLoadKg?: number | null
  }>(),
  {
    name: 'Dřep',
    lastLoadKg: 20,
  },
)

/** Favourite exercises are listed in the top "Oblíbené" section. */
const favorite = defineModel<boolean>('favorite', { default: true })

const emit = defineEmits<{ open: [] }>()

const lastLoadLabel = computed(() => `Poslední zátěž · ${formatKg(props.lastLoadKg)}`)
</script>

<template>
  <div class="statistics-exercise-card">
    <button type="button" class="statistics-exercise-card__open" @click="emit('open')">
      <span class="statistics-exercise-card__name text-body-md-semibold">{{ name }}</span>
      <span class="statistics-exercise-card__last text-body-xs">{{ lastLoadLabel }}</span>
    </button>
    <button
      type="button"
      class="statistics-exercise-card__favorite"
      :class="{ 'statistics-exercise-card__favorite--on': favorite }"
      :aria-label="`Oblíbený cvik ${name}`"
      :aria-pressed="favorite"
      @click="favorite = !favorite"
    >
      <AppIcon :name="favorite ? 'star' : 'star-inactive'" />
    </button>
  </div>
</template>

<style scoped>
.statistics-exercise-card {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.statistics-exercise-card__open {
  display: flex;
  flex: 1 0 0;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-md);
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.statistics-exercise-card__name {
  color: var(--color-black-800);
}

.statistics-exercise-card__last {
  color: var(--color-neutral-muted);
}

.statistics-exercise-card__name,
.statistics-exercise-card__last {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.statistics-exercise-card__favorite {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-neutral-muted);
  cursor: pointer;
}

.statistics-exercise-card__favorite--on {
  color: var(--color-nutrient-proteins);
}

.statistics-exercise-card__open:focus-visible,
.statistics-exercise-card__favorite:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
