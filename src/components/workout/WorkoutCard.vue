<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../base/AppIcon.vue'

const props = withDefaults(
  defineProps<{
    title?: string
    meta?: string
    /** Recovery countdown copy; an empty string hides the badge. */
    recovery?: string
    /**
     * Badge colouring: `info` (Figma default), `resting` ("Zbývají 2 dny"), `almost` ("Zbývá 1 den")
     * or `ready` ("Připraveno").
     */
    recoveryStatus?: 'info' | 'resting' | 'almost' | 'ready'
    /** Recovery countdown length ("Délka odpočtu"); the badge hides once it has elapsed. */
    recoveryDays?: number
    /** Hours since the workout was last completed – the badge hides after `recoveryDays` × 24 h. */
    hoursSinceCompletion?: number | null
  }>(),
  {
    title: 'Celé tělo A',
    meta: '3 cviky · pauzy podle nastavení',
    recovery: 'Třídenní odpočet · ještě 2 dny',
    recoveryStatus: 'info',
    recoveryDays: 3,
    hoursSinceCompletion: null,
  },
)

const favorite = defineModel<boolean>('favorite', { default: true })

defineEmits<{ open: [] }>()

const showRecovery = computed(
  () =>
    props.recovery !== '' &&
    (props.hoursSinceCompletion == null || props.hoursSinceCompletion < props.recoveryDays * 24),
)
</script>

<template>
  <article class="workout-card">
    <div class="workout-card__header">
      <button type="button" class="workout-card__open" @click="$emit('open')">
        <span class="workout-card__title text-body-md-semibold">{{ title }}</span>
        <span class="workout-card__meta text-body-xs">{{ meta }}</span>
      </button>
      <button
        type="button"
        class="workout-card__favorite"
        :class="{ 'workout-card__favorite--on': favorite }"
        aria-label="Oblíbený trénink"
        :aria-pressed="favorite"
        @click="favorite = !favorite"
      >
        <AppIcon :name="favorite ? 'star' : 'star-inactive'" />
      </button>
    </div>
    <p
      v-if="showRecovery"
      class="workout-card__recovery text-body-xs-semibold"
      :class="`workout-card__recovery--${recoveryStatus}`"
    >
      {{ recovery }}
    </p>
  </article>
</template>

<style scoped>
.workout-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.workout-card__header {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.workout-card__open {
  display: flex;
  flex: 1 1 0;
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

.workout-card__title {
  color: var(--color-black-800);
}

.workout-card__meta {
  color: var(--color-neutral-muted);
}

.workout-card__favorite {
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
  color: var(--color-black-900);
  cursor: pointer;
}

.workout-card__favorite--on {
  color: var(--color-nutrient-proteins);
}

.workout-card__open:focus-visible,
.workout-card__favorite:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.workout-card__recovery {
  padding: var(--space-md);
  border-radius: var(--radius-md);
  background: var(--color-primary-100);
  color: var(--color-primary-800);
}

/* Status colours come from the Figma prototype variables; they have no design token yet. */
.workout-card__recovery--resting {
  background: #fce3e3;
  color: #8b3039;
}

.workout-card__recovery--almost {
  background: #fff0bc;
  color: #694c04;
}

.workout-card__recovery--ready {
  background: #dff3e6;
  color: #17643b;
}
</style>
