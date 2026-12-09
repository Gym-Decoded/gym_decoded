<script setup lang="ts">
import AppButton from '../app/AppButton.vue'
import AppDialog from '../app/AppDialog.vue'
import { plural } from '../../lib/format'
import type { WorkoutStep } from './order'

defineProps<{
  steps: WorkoutStep[]
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ move: [step: WorkoutStep, direction: -1 | 1]; split: [step: WorkoutStep] }>()

function label({ exercise, slot }: WorkoutStep) {
  return slot.setNumber == null ? exercise.name : `${exercise.name}, série ${slot.setNumber}`
}
</script>

<template>
  <AppDialog v-model:open="open" title="Pořadí zbývajících cviků" size="md">
    <ol class="list-reset order-list" aria-label="Zbývající cviky">
      <li v-for="(step, index) in steps" :key="step.key" class="order-row">
        <span class="order-row__position text-body-xs-semibold" aria-hidden="true">{{ index + 1 }}</span>
        <div class="order-row__exercise">
          <strong class="text-body-sm-semibold">{{ label(step) }}</strong>
          <p v-if="step.slot.setNumber == null" class="muted text-body-xs">
            {{ step.exercise.planned_sets }} {{ plural(step.exercise.planned_sets, 'série', 'série', 'sérií') }}
            <template v-if="step.exercise.sets.length"> · zapsáno {{ step.exercise.sets.length }}</template>
          </p>
        </div>
        <div class="order-row__actions">
          <AppButton
            v-if="step.canSplit"
            variant="text"
            :aria-label="`Rozdělit na série: ${step.exercise.name}`"
            @click="emit('split', step)"
          >
            Rozdělit na série
          </AppButton>
          <div class="order-row__arrows">
            <AppButton
              class="order-row__move"
              variant="secondary"
              :aria-label="`Posunout nahoru: ${label(step)}`"
              :disabled="index === 0"
              @click="emit('move', step, -1)"
            >↑</AppButton>
            <AppButton
              class="order-row__move"
              variant="secondary"
              :aria-label="`Posunout dolů: ${label(step)}`"
              :disabled="index === steps.length - 1"
              @click="emit('move', step, 1)"
            >↓</AppButton>
          </div>
        </div>
      </li>
    </ol>
    <template #actions>
      <AppButton @click="open = false">Hotovo</AppButton>
    </template>
  </AppDialog>
</template>

<style scoped>
.order-list {
  display: grid;
  gap: var(--space-md);
}

.order-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-sm) var(--space-md);
  padding: var(--space-md);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-md);
  overflow-wrap: anywhere;
}

.order-row__position {
  display: grid;
  place-items: center;
  width: var(--space-xl);
  height: var(--space-xl);
  border-radius: var(--radius-md);
  background: var(--color-neutral-200);
}

.order-row__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-sm);
  margin-inline-start: auto;
}

.order-row__actions :deep(.app-button--text) {
  color: var(--color-pill-text);
}

.order-row__move {
  min-width: 44px;
  padding-inline: var(--space-sm);
}

.order-row__arrows {
  display: flex;
  gap: var(--space-sm);
}

@media (width < 640px) {
  .order-row__exercise {
    grid-column: span 2;
  }

  .order-row__actions {
    grid-column: 2 / -1;
    justify-content: flex-end;
  }
}
</style>
