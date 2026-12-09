<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import ellipsisUrl from '../../assets/icons/workout-card-ellipsis.svg'
import AppIcon from '../base/AppIcon.vue'
import AppActionMenu, { type ActionMenuItem } from '../app/AppActionMenu.vue'
import WorkoutOverviewMetadata from './WorkoutOverviewMetadata.vue'

const props = withDefaults(
  defineProps<{
    title: string
    meta: string
    workoutType: string
    durationEstimate: string
    calorieEstimate: string
    showEstimates?: boolean
    favoritePending?: boolean
    /** Recovery countdown copy; an empty string hides the badge. */
    recovery?: string
    /**
     * Badge colouring: `info` (Figma default), `resting` ("Zbývají 2 dny"), `almost` ("Zbývá 1 den")
     * or `ready` ("Připraveno").
     */
    recoveryStatus?: 'info' | 'resting' | 'almost' | 'ready'
    /** Recovery countdown length ("Délka odpočtu"); the badge hides once it has elapsed. */
    recoveryDays: number
    /** Hours since the workout was last completed – the badge hides after `recoveryDays` × 24 h. */
    hoursSinceCompletion?: number | null
  }>(),
  {
    showEstimates: true,
    recovery: '',
    recoveryStatus: 'info',
    hoursSinceCompletion: null,
  },
)

const favorite = defineModel<boolean>('favorite', { required: true })
const favoriteButton = useTemplateRef('favoriteButton')

watch(favorite, async () => {
  const button = favoriteButton.value
  if (!button || document.activeElement !== button) return
  await nextTick()
  if (button.isConnected && document.activeElement === document.body) button.focus()
})

const emit = defineEmits<{ open: []; overview: []; edit: []; rename: []; delete: [] }>()

type CardAction = 'overview' | 'edit' | 'rename' | 'delete'
const ACTIONS: ActionMenuItem<CardAction>[] = [
  { id: 'overview', label: 'Otevřít přehled' },
  { id: 'edit', label: 'Upravit sestavu' },
  { id: 'rename', label: 'Přejmenovat' },
  { id: 'delete', label: 'Smazat', danger: true },
]

const actions = useTemplateRef('actions')
const more = useTemplateRef('more')
const actionsId = useId()
const actionsOpen = ref(false)
const summary = computed(() => {
  const values = props.showEstimates ? [props.workoutType, props.durationEstimate, props.calorieEstimate] : [props.workoutType]
  return values.filter(Boolean).join('  ·  ')
})

function showActions() {
  if (!more.value) return
  actionsOpen.value = true
  void actions.value?.show(more.value)
}

function selectAction(action: CardAction) {
  if (action === 'overview') emit('overview')
  else if (action === 'edit') emit('edit')
  else if (action === 'rename') emit('rename')
  else emit('delete')
}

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
        <span class="workout-card__title text-body-lg-semibold">{{ title }}</span>
        <span class="workout-card__meta text-body-sm">{{ meta }}</span>
      </button>
      <button
        ref="favoriteButton"
        type="button"
        class="workout-card__favorite"
        :class="{ 'workout-card__favorite--on': favorite }"
        aria-label="Oblíbený trénink"
        :aria-pressed="favorite"
        :aria-disabled="favoritePending || undefined"
        @click="!favoritePending && (favorite = !favorite)"
      >
        <AppIcon :name="favorite ? 'star' : 'star-inactive'" />
      </button>
      <button
        ref="more"
        type="button"
        class="workout-card__more"
        :aria-label="`Další možnosti tréninku ${title}`"
        :aria-controls="actionsId"
        :aria-expanded="actionsOpen"
        aria-haspopup="dialog"
        @click="showActions"
      >
        <img class="theme-icon" :src="ellipsisUrl" width="14" alt="" />
      </button>
    </div>
    <WorkoutOverviewMetadata :summary="summary" />
    <p
      v-if="showRecovery"
      class="workout-card__recovery text-body-xs-semibold"
      :class="`workout-card__recovery--${recoveryStatus}`"
    >
      {{ recovery }}
    </p>
    <AppActionMenu
      :id="actionsId"
      ref="actions"
      :label="`Možnosti tréninku ${title}`"
      :title="title"
      :items="ACTIONS"
      @select="selectAction"
      @close="actionsOpen = false"
    />
  </article>
</template>

<style scoped>
.workout-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-lg);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-white);
  box-shadow: var(--shadow-card);
}

.workout-card:hover {
  border-color: var(--color-neutral-main);
}

@media (min-width: 1024px) {
  .workout-card {
    background: var(--color-neutral-100);
  }
}

.workout-card__header {
  display: flex;
  align-items: flex-start;
}

.workout-card__more {
  position: relative;
  display: grid;
  flex: 0 0 44px;
  place-items: center;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}

.workout-card__open {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: var(--space-sm);
  min-width: 0;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.workout-card__open::after {
  position: absolute;
  inset: 0;
  border-radius: var(--radius-lg);
  content: '';
}

.workout-card__title {
  color: var(--color-black-800);
  overflow-wrap: anywhere;
}

.workout-card__meta {
  color: var(--color-neutral-strong);
}

.workout-card__favorite {
  position: relative;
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

.workout-card__more:hover,
.workout-card__favorite:hover {
  background: var(--color-neutral-200);
}

.workout-card__favorite--on {
  color: var(--color-nutrient-proteins);
}

.workout-card__recovery {
  align-self: flex-start;
  padding: var(--space-sm) var(--space-md);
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

/* Muted dark variants of the recovery badges. */
:root[data-theme='dark'] .workout-card__recovery--resting {
  background: #3b2227;
  color: #eda6ad;
}

:root[data-theme='dark'] .workout-card__recovery--almost {
  background: #39301a;
  color: #e3c678;
}

:root[data-theme='dark'] .workout-card__recovery--ready {
  background: #1d3328;
  color: #8ed6ab;
}
</style>
