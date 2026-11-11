<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import chevronDownUrl from '../../assets/statistics/chevron-down.svg'

const props = withDefaults(
  defineProps<{
    /** Chart metrics offered in the menu. */
    options?: string[]
  }>(),
  {
    options: () => ['Energie z makroživin', 'Kalorie', 'Protein', 'Sacharidy', 'Tuky'],
  },
)

/** Selected chart metric (shown as the label). */
const selected = defineModel<string>({ default: 'Energie z makroživin' })
/** Whether the metric menu is open. */
const open = defineModel<boolean>('open', { default: false })

const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const menuId = useId()

const items = () => Array.from(root.value?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])

function focusItem(index: number) {
  const list = items()
  if (!list.length) return
  list[(index + list.length) % list.length]?.focus()
}

function close(returnFocus = true) {
  open.value = false
  if (returnFocus) trigger.value?.focus()
}

function choose(option: string) {
  selected.value = option
  close()
}

function onOutsidePointer(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) close(false)
}

function onMenuKeydown(event: KeyboardEvent) {
  const current = items().indexOf(document.activeElement as HTMLElement)
  switch (event.key) {
    case 'ArrowDown':
      focusItem(current + 1)
      break
    case 'ArrowUp':
      focusItem(current - 1)
      break
    case 'Home':
      focusItem(0)
      break
    case 'End':
      focusItem(-1)
      break
    case 'Escape':
      close()
      break
    case 'Tab':
      close(false)
      return
    default:
      return
  }
  event.preventDefault()
}

watch(
  open,
  async (isOpen) => {
    document.removeEventListener('pointerdown', onOutsidePointer)
    if (!isOpen) return
    document.addEventListener('pointerdown', onOutsidePointer)
    await nextTick()
    focusItem(Math.max(0, props.options.indexOf(selected.value)))
  },
  { immediate: true },
)

onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutsidePointer))
</script>

<template>
  <div ref="root" class="nutrition-chart-selector">
    <button
      ref="trigger"
      type="button"
      class="nutrition-chart-selector__trigger"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      @click="open = !open"
      @keydown.down.prevent="open = true"
    >
      <span class="nutrition-chart-selector__label text-body-sm-semibold">{{ selected }}</span>
      <img
        class="nutrition-chart-selector__chevron"
        :class="{ 'nutrition-chart-selector__chevron--open': open }"
        :src="chevronDownUrl"
        width="20"
        height="20"
        alt=""
      />
    </button>

    <ul v-if="open" :id="menuId" class="nutrition-chart-selector__menu" role="menu" aria-label="Metrika grafu" @keydown="onMenuKeydown">
      <li v-for="option in options" :key="option" role="none">
        <button
          type="button"
          role="menuitemradio"
          class="nutrition-chart-selector__option text-body-sm"
          :aria-checked="option === selected"
          tabindex="-1"
          @click="choose(option)"
        >
          {{ option }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.nutrition-chart-selector {
  position: relative;
  width: 100%;
}

.nutrition-chart-selector__trigger {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-black-800);
  text-align: left;
  cursor: pointer;
}

.nutrition-chart-selector__label {
  flex: 1 0 0;
  min-width: 0;
}

.nutrition-chart-selector__chevron {
  display: block;
  flex-shrink: 0;
  transition: transform 0.15s ease;
}

.nutrition-chart-selector__chevron--open {
  transform: rotate(180deg);
}

.nutrition-chart-selector__menu {
  position: absolute;
  z-index: 10;
  top: calc(100% + var(--space-sm));
  right: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  margin: 0;
  padding: var(--space-md);
  list-style: none;
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
  box-shadow: 0 8px 24px rgb(26 26 26 / 12%);
}

.nutrition-chart-selector__option {
  display: flex;
  align-items: center;
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-black-800);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.nutrition-chart-selector__option:hover,
.nutrition-chart-selector__option:focus-visible {
  background: var(--color-neutral-200);
}

.nutrition-chart-selector__trigger:focus-visible,
.nutrition-chart-selector__option:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
