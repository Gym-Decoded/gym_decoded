<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import WorkoutRoutineRow from './WorkoutRoutineRow.vue'
import WorkoutSelectionRow from './WorkoutSelectionRow.vue'
import { DEFAULT_SETS_OPTIONS, SAMPLE_EXERCISES, type WorkoutExerciseItem } from './workout'

const props = withDefaults(
  defineProps<{
    /** Figma `Režim`: Sestava = editable routine, Výběr = pick exercises, Přehled = read-only routine. */
    mode?: 'routine' | 'selection' | 'overview'
    label?: string
    setsOptions?: number[]
    reorderable?: boolean
  }>(),
  {
    mode: 'routine',
    label: 'Seznam cviků',
    setsOptions: () => DEFAULT_SETS_OPTIONS,
  },
)

const exercises = defineModel<WorkoutExerciseItem[]>('exercises', {
  default: () => SAMPLE_EXERCISES.map((exercise) => ({ ...exercise })),
})

const list = useTemplateRef('list')
const empty = useTemplateRef('empty')
const orderEnabled = computed(() => props.mode === 'routine' && props.reorderable)
const canReorder = computed(() => orderEnabled.value && exercises.value.length > 1)
const instructionsId = useId()
const move = ref<{ id: string; target: number } | null>(null)
const fromIndex = computed(() => exercises.value.findIndex((exercise) => exercise.id === move.value?.id))
let pointer: { id: number; exerciseId: string; startY: number; y: number } | null = null
let scrollFrame = 0
let dragged = false

function cancelMove() {
  pointer = null
  move.value = null
  cancelAnimationFrame(scrollFrame)
  scrollFrame = 0
}

onBeforeUnmount(cancelMove)
watch(() => exercises.value.length, cancelMove)

async function commitMove() {
  const from = fromIndex.value
  const target = move.value?.target
  cancelMove()
  if (target == null || from < 0 || target === from || target >= exercises.value.length) return
  const grip = document.activeElement
  const reordered = [...exercises.value]
  const [exercise] = reordered.splice(from, 1)
  reordered.splice(target, 0, exercise!)
  exercises.value = reordered
  await nextTick()
  if (grip instanceof HTMLElement && list.value?.contains(grip) && document.activeElement === document.body) {
    grip.focus({ preventScroll: true })
  }
}

function selectGrip(id: string, index: number, event: MouseEvent) {
  if (dragged && event.detail > 0) return
  if (!move.value) {
    move.value = { id, target: index }
    return
  }
  if (move.value.id !== id) move.value.target = index
  void commitMove()
}

function stepGrip(id: string, direction: -1 | 1) {
  if (move.value?.id !== id || pointer) return
  const index = move.value.target + direction
  if (index < 0 || index >= exercises.value.length) return
  move.value.target = index
  list.value?.children[index]?.scrollIntoView({ block: 'nearest' })
}

function startDrag(exerciseId: string, event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return
  dragged = false
  pointer = { id: event.pointerId, exerciseId, startY: event.clientY, y: event.clientY }
  const grip = event.currentTarget as HTMLButtonElement
  grip.setPointerCapture(event.pointerId)
}

function aimDrag(y: number) {
  if (!list.value || !move.value) return
  const rows = Array.from(list.value.children)
  const index = rows.findIndex((row) => y < row.getBoundingClientRect().bottom)
  move.value.target = index === -1 ? rows.length - 1 : index
}

function scrollWhileDragging() {
  scrollFrame = 0
  if (!pointer) return
  const edge = 72
  const change = (Math.min(0, pointer.y - edge) + Math.max(0, pointer.y - window.innerHeight + edge)) / 5
  if (!change) return
  const before = window.scrollY
  window.scrollBy(0, change)
  if (window.scrollY === before) return
  aimDrag(pointer.y)
  scrollFrame = requestAnimationFrame(scrollWhileDragging)
}

function moveDrag(event: PointerEvent) {
  if (pointer?.id !== event.pointerId) return
  pointer.y = event.clientY
  if (!dragged) {
    if (Math.abs(pointer.y - pointer.startY) < 6) return
    dragged = true
    move.value = { id: pointer.exerciseId, target: 0 }
  }
  aimDrag(pointer.y)
  if (!scrollFrame) scrollFrame = requestAnimationFrame(scrollWhileDragging)
}

function endDrag(event: PointerEvent) {
  if (pointer?.id !== event.pointerId) return
  pointer = null
  if (event.type !== 'pointerup') cancelMove()
  else if (dragged) void commitMove()
}

function update(id: string, patch: Partial<WorkoutExerciseItem>) {
  exercises.value = exercises.value.map((exercise) => (exercise.id === id ? { ...exercise, ...patch } : exercise))
}

async function remove(id: string, index: number) {
  exercises.value = exercises.value.filter((exercise) => exercise.id !== id)
  await nextTick()

  const rows = list.value?.children
  const nextButton = rows?.[Math.min(index, rows.length - 1)]?.querySelector('button')
  const focusTarget = nextButton ?? empty.value
  focusTarget?.focus()
}
</script>

<template>
  <section class="workout-exercise-list" :class="{ 'workout-exercise-list--ordered': orderEnabled }" :aria-label="label">
    <div v-if="mode !== 'selection'" class="workout-exercise-list__header text-body-xs-semibold" aria-hidden="true">
      <span v-if="canReorder" class="workout-exercise-list__grip-column"></span>
      <span class="workout-exercise-list__column workout-exercise-list__column--name">Cvik</span>
      <span class="workout-exercise-list__column workout-exercise-list__column--sets">Série</span>
      <span class="workout-exercise-list__column workout-exercise-list__column--rest">Pauza</span>
      <span v-if="mode === 'routine'" class="workout-exercise-list__column--remove"></span>
    </div>
    <p v-if="mode === 'routine' && exercises.length === 0" ref="empty" class="workout-exercise-list__empty text-body-sm" tabindex="-1">
      Zatím žádné cviky
    </p>
    <p v-if="canReorder" :id="instructionsId" class="visually-hidden">
      Podrž úchyt a přetáhni cvik. Při ovládání klávesnicí vyber úchyt, posuň cvik šipkami a potvrď klávesou Enter.
    </p>
    <ul v-if="mode !== 'routine' || exercises.length" ref="list" class="workout-exercise-list__items">
      <li
        v-for="(exercise, index) in exercises"
        :key="exercise.id"
        :class="{ 'workout-exercise-list__item--reorderable': canReorder }"
        :data-drop="move?.target === index && fromIndex !== index ? (index < fromIndex ? 'before' : 'after') : undefined"
      >
        <button
          v-if="canReorder"
          type="button"
          class="workout-exercise-list__grip"
          :aria-label="`Přesunout cvik ${exercise.name}`"
          :aria-describedby="instructionsId"
          :aria-pressed="move?.id === exercise.id"
          @click="selectGrip(exercise.id, index, $event)"
          @keydown.up.prevent="stepGrip(exercise.id, -1)"
          @keydown.down.prevent="stepGrip(exercise.id, 1)"
          @keydown.esc="cancelMove"
          @pointerdown="startDrag(exercise.id, $event)"
          @pointermove="moveDrag"
          @pointerup="endDrag"
          @pointercancel="endDrag"
          @lostpointercapture="endDrag"
          @contextmenu.prevent
        >
          <AppIcon name="drag" />
        </button>
        <slot v-if="exercise.kind === 'cardio' && $slots.cardio" name="cardio" :exercise="exercise" :index="index" />
        <WorkoutSelectionRow
          v-else-if="mode === 'selection'"
          :name="exercise.name"
          :description="exercise.description"
          :selected="exercise.selected ?? false"
          @update:selected="update(exercise.id, { selected: $event })"
        />
        <WorkoutRoutineRow
          v-else
          :name="exercise.name"
          :readonly="mode === 'overview'"
          :sets-options="setsOptions"
          :sets="exercise.sets"
          :rest-seconds="exercise.restSeconds"
          @update:sets="update(exercise.id, { sets: $event })"
          @update:rest-seconds="update(exercise.id, { restSeconds: $event })"
          @remove="remove(exercise.id, index)"
        />
      </li>
    </ul>
    <span v-if="canReorder" class="visually-hidden" aria-live="polite">
      {{ move ? `Pozice ${move.target + 1} z ${exercises.length}` : '' }}
    </span>
  </section>
</template>

<style scoped>
.workout-exercise-list {
  --workout-exercise-remove-size: 44px;
  --workout-exercise-remove-gap: 6px;
  display: flex;
  flex-direction: column;
  width: 100%;
  border-radius: var(--radius-md);
  background: var(--color-white);
  overflow: hidden;
}

/* Column offsets mirror WorkoutRoutineRow so headings align with the values below. */
.workout-exercise-list__header {
  display: flex;
  height: 42px;
  padding: 13px var(--space-lg) 0;
  border-bottom: 1px solid var(--color-neutral-main);
  color: var(--color-primary-800);
  white-space: nowrap;
}

.workout-exercise-list__column--name {
  flex: 1 1 0;
  min-width: 0;
}

.workout-exercise-list__column--sets {
  flex-shrink: 0;
  width: 72px;
  margin-left: var(--space-sm);
  padding-left: var(--space-md);
}

.workout-exercise-list__column--rest {
  flex-shrink: 0;
  width: 93px;
  margin-left: 6px;
  padding-left: var(--space-md);
}

.workout-exercise-list__column--remove {
  flex: 0 0 var(--workout-exercise-remove-size);
  margin-left: var(--workout-exercise-remove-gap);
}

.workout-exercise-list__empty {
  padding: var(--space-lg);
  color: var(--color-neutral-900);
}

.workout-exercise-list__empty:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}

.workout-exercise-list__items {
  margin: 0;
  padding: 0;
  list-style: none;
}

.workout-exercise-list--ordered {
  --workout-exercise-grip-size: 44px;
  container: workout-order / inline-size;
}

.workout-exercise-list__grip-column {
  flex: 0 0 var(--workout-exercise-grip-size);
}

.workout-exercise-list__item--reorderable {
  position: relative;
  display: grid;
  grid-template-columns: var(--workout-exercise-grip-size) minmax(0, 1fr);
}

.workout-exercise-list__item--reorderable[data-drop]::after {
  position: absolute;
  z-index: 1;
  inset-inline: var(--space-sm);
  height: 2px;
  border-radius: var(--radius-full);
  background: var(--color-primary-main);
  content: '';
  pointer-events: none;
}

.workout-exercise-list__item--reorderable[data-drop='before']::after { top: 1px; }
.workout-exercise-list__item--reorderable[data-drop='after']::after { bottom: 1px; }

.workout-exercise-list__grip {
  display: grid;
  place-items: center;
  align-self: start;
  width: var(--workout-exercise-grip-size);
  height: var(--workout-exercise-grip-size);
  margin-top: var(--space-md);
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-black-900);
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.workout-exercise-list__grip[aria-pressed='true'] {
  background: var(--color-primary-100);
  cursor: grabbing;
}

.workout-exercise-list__grip:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}

@container workout-order (width < 360px) {
  .workout-exercise-list__header {
    display: none;
  }
}
</style>
