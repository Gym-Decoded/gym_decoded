<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import ellipsisUrl from '../../assets/icons/workout-card-ellipsis.svg'
import AppIcon from '../base/AppIcon.vue'
import WorkoutCardActions from './WorkoutCardActions.vue'
import WorkoutOverviewMetadata from './WorkoutOverviewMetadata.vue'
import { anchoredPopupStyle } from '../../lib/popup'

const props = withDefaults(
  defineProps<{
    title?: string
    meta?: string
    workoutType?: string
    durationEstimate?: string
    calorieEstimate?: string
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
    recoveryDays?: number
    /** Hours since the workout was last completed – the badge hides after `recoveryDays` × 24 h. */
    hoursSinceCompletion?: number | null
  }>(),
  {
    title: 'Celé tělo A',
    meta: '3 cviky · pauzy podle nastavení',
    workoutType: 'Síla',
    durationEstimate: '65 min',
    calorieEstimate: '~460 kcal',
    showEstimates: true,
    recovery: 'Třídenní odpočet · ještě 2 dny',
    recoveryStatus: 'info',
    recoveryDays: 3,
    hoursSinceCompletion: null,
  },
)

const favorite = defineModel<boolean>('favorite', { default: true })
const favoriteButton = useTemplateRef('favoriteButton')

watch(favorite, async () => {
  const button = favoriteButton.value
  if (!button || document.activeElement !== button) return
  await nextTick()
  if (button.isConnected && document.activeElement === document.body) button.focus()
})

const emit = defineEmits<{ open: []; overview: []; edit: []; rename: []; delete: [] }>()

const actions = useTemplateRef('actions')
const more = useTemplateRef('more')
const actionsId = useId()
const actionsOpen = ref(false)
const popup = ref<Record<string, string>>({})
const summary = computed(() => {
  const values = props.showEstimates ? [props.workoutType, props.durationEstimate, props.calorieEstimate] : [props.workoutType]
  return values.filter(Boolean).join('  ·  ')
})

async function showActions() {
  actionsOpen.value = true
  await nextTick()
  actions.value?.showModal()
  // The popup opens at the ellipsis.
  const anchor = more.value?.getBoundingClientRect()
  const dialog = actions.value?.getBoundingClientRect()
  if (anchor && dialog) popup.value = anchoredPopupStyle(anchor, dialog)
}

function closeActions(event?: MouseEvent) {
  if (event && event.target !== actions.value) return
  actions.value?.close()
  actionsOpen.value = false
  popup.value = {}
}

function selectAction(action: 'overview' | 'edit' | 'rename' | 'delete') {
  closeActions()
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
    <div class="workout-card__parameters">
      <WorkoutOverviewMetadata :summary="summary" />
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
        <img :src="ellipsisUrl" width="14" alt="" />
      </button>
    </div>
    <div class="workout-card__header">
      <button type="button" class="workout-card__open" @click="$emit('open')">
        <span class="workout-card__title text-body-md-semibold">{{ title }}</span>
        <span class="workout-card__meta text-body-xs">{{ meta }}</span>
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
    </div>
    <p
      v-if="showRecovery"
      class="workout-card__recovery text-body-xs-semibold"
      :class="`workout-card__recovery--${recoveryStatus}`"
    >
      {{ recovery }}
    </p>
    <dialog
      :id="actionsId"
      ref="actions"
      :aria-label="`Možnosti tréninku ${title}`"
      class="workout-card__actions"
      :style="popup"
      @cancel.prevent="closeActions()"
      @click="closeActions"
    >
      <WorkoutCardActions
        v-if="actionsOpen"
        :title="title"
        @overview="selectAction('overview')"
        @edit="selectAction('edit')"
        @rename="selectAction('rename')"
        @delete="selectAction('delete')"
        @close="closeActions()"
      />
    </dialog>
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
  background: var(--color-white);
}

@media (min-width: 1024px) {
  .workout-card {
    background: var(--color-neutral-100);
  }
}

.workout-card__header,
.workout-card__parameters {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.workout-card__parameters {
  justify-content: space-between;
}

.workout-card__more {
  display: grid;
  flex: 0 0 44px;
  place-items: center;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}

.workout-card__actions {
  width: min(310px, calc(100% - 32px));
  max-width: none;
  padding: 0;
  overflow: visible;
  border: 0;
  border-radius: var(--radius-lg);
  background: transparent;
}

.workout-card__actions::backdrop {
  background: rgb(0 0 0 / 12%);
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
.workout-card__more:focus-visible,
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
