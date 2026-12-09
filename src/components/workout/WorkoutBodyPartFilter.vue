<script setup lang="ts">
import { nextTick, useId, useTemplateRef } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import WorkoutBodyPartOption from './WorkoutBodyPartOption.vue'
import { BODY_PARTS } from './workout'

withDefaults(
  defineProps<{
    label?: string
    options?: string[]
  }>(),
  {
    label: 'Partie',
    options: () => BODY_PARTS,
  },
)

/** Selected body part. */
const model = defineModel<string>({ default: 'Všechny partie' })
const open = defineModel<boolean>('open', { default: false })

const id = useId()
const triggerEl = useTemplateRef<HTMLButtonElement>('trigger')
const menuEl = useTemplateRef<HTMLElement>('menu')

const optionEls = () => Array.from(menuEl.value?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])

async function openMenu() {
  open.value = true
  await nextTick()
  const items = optionEls()
  ;(items.find((el) => el.getAttribute('aria-selected') === 'true') ?? items[0])?.focus()
}

function close() {
  open.value = false
  triggerEl.value?.focus()
}

function choose(option: string) {
  model.value = option
  close()
}

function move(delta: 1 | -1) {
  const items = optionEls()
  if (!items.length) return
  const index = (items.indexOf(document.activeElement as HTMLElement) + delta + items.length) % items.length
  items[index]?.focus()
}
</script>

<template>
  <div class="workout-body-part-filter" @keydown.esc="open && close()">
    <button
      ref="trigger"
      type="button"
      class="workout-body-part-filter__trigger"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="open ? `${id}-menu` : undefined"
      :aria-labelledby="`${id}-label ${id}-value`"
      @click="open = !open"
      @keydown.down.prevent="openMenu"
    >
      <span class="workout-body-part-filter__text">
        <span :id="`${id}-label`" class="workout-body-part-filter__label text-body-xs-semibold">{{ label }}</span>
        <span :id="`${id}-value`" class="workout-body-part-filter__value text-body-sm-semibold">{{ model }}</span>
      </span>
      <AppIcon name="arrow-sm" class="workout-body-part-filter__arrow" />
    </button>
    <div
      v-if="open"
      :id="`${id}-menu`"
      ref="menu"
      class="workout-body-part-filter__menu"
      role="listbox"
      :aria-labelledby="`${id}-label`"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
    >
      <WorkoutBodyPartOption
        v-for="option in options"
        :key="option"
        :label="option"
        :selected="option === model"
        @select="choose(option)"
      />
    </div>
  </div>
</template>

<style scoped>
.workout-body-part-filter {
  display: flex;
  flex-direction: column;
  width: 100%;
  border-radius: var(--radius-md);
  background: var(--color-white);
  overflow: hidden;
}

.workout-body-part-filter__trigger {
  display: flex;
  align-items: flex-start;
  gap: var(--space-md);
  width: 100%;
  min-height: 57px;
  padding: var(--space-md) var(--space-lg);
  border: 0;
  background: var(--color-white);
  text-align: left;
  cursor: pointer;
}

.workout-body-part-filter__trigger:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}

.workout-body-part-filter__text {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.workout-body-part-filter__label {
  color: var(--color-primary-800);
}

.workout-body-part-filter__value {
  color: var(--color-black-800);
  overflow-wrap: anywhere;
}

.workout-body-part-filter__arrow {
  margin-top: 15px;
  color: var(--color-black-800);
}

.workout-body-part-filter__menu {
  display: flex;
  flex-direction: column;
}
</style>
