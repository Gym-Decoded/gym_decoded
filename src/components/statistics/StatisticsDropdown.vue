<script setup lang="ts" generic="Value extends string">
import { computed, nextTick, onBeforeUnmount, onMounted, useId, useTemplateRef, watch } from 'vue'
import chevronDownUrl from '../../assets/statistics/chevron-down.svg'
import AppIcon from '../base/AppIcon.vue'

const props = defineProps<{
  label: string
  options: readonly { value: Value; label: string }[]
  embedded?: boolean
}>()

const selected = defineModel<Value>({ required: true })
const open = defineModel<boolean>('open', { default: false })

const root = useTemplateRef('root')
const trigger = useTemplateRef('trigger')
const menu = useTemplateRef('menu')
const menuId = useId()
const isMenuOpen = computed(() => open.value && props.options.length > 0)
const selectedLabel = computed(() => props.options.find((option) => option.value === selected.value)?.label ?? selected.value)

function items() {
  return Array.from(menu.value?.querySelectorAll<HTMLButtonElement>('button') ?? [])
}

function focusItem(index: number) {
  const options = items()
  if (options.length) options[(index + options.length) % options.length]?.focus()
}

function close(returnFocus = true) {
  if (returnFocus) trigger.value?.focus()
  open.value = false
}

function choose(value: Value) {
  selected.value = value
  close()
}

function onOutsidePointer(event: PointerEvent) {
  if (event.target instanceof Node && !root.value?.contains(event.target)) close(false)
}

function onMenuKeydown(event: KeyboardEvent) {
  const current = items().indexOf(document.activeElement as HTMLButtonElement)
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
      close()
      return
    default:
      return
  }
  event.preventDefault()
}

function syncMenu(isOpen: boolean) {
  document.removeEventListener('pointerdown', onOutsidePointer)
  if (!isOpen) return
  document.addEventListener('pointerdown', onOutsidePointer)
  // v-show must make the menu visible before an item can receive focus.
  void nextTick(() => {
    if (isMenuOpen.value) focusItem(Math.max(0, props.options.findIndex((option) => option.value === selected.value)))
  })
}

onMounted(() => syncMenu(isMenuOpen.value))
watch(isMenuOpen, syncMenu, { flush: 'post' })
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutsidePointer))
</script>

<template>
  <div ref="root" class="statistics-dropdown" :class="{ 'statistics-dropdown--embedded': embedded }">
    <button
      ref="trigger"
      type="button"
      class="statistics-dropdown__trigger text-body-sm-semibold"
      :aria-label="embedded ? undefined : `${label}: ${selectedLabel}`"
      :aria-controls="isMenuOpen ? menuId : undefined"
      :aria-expanded="isMenuOpen"
      :disabled="options.length === 0"
      aria-haspopup="menu"
      @click="open = !open"
      @keydown.down.prevent="open = true"
      @keydown.up.prevent="open = true"
    >
      <span class="statistics-dropdown__label">{{ selectedLabel }}</span>
      <img class="statistics-dropdown__chevron theme-icon" :src="chevronDownUrl" width="20" height="20" alt="" />
    </button>

    <Transition name="statistics-menu">
      <ul
        v-if="options.length"
        v-show="isMenuOpen"
        :id="menuId"
        ref="menu"
        class="statistics-dropdown__menu"
        role="menu"
        :aria-label="label"
        :aria-hidden="isMenuOpen ? undefined : true"
        :inert="!isMenuOpen"
        @keydown="onMenuKeydown"
      >
        <li v-for="option in options" :key="option.value" role="none">
          <button
            type="button"
            role="menuitemradio"
            class="statistics-dropdown__option text-body-sm"
            :aria-checked="option.value === selected"
            tabindex="-1"
            @click="choose(option.value)"
          >
            <span>{{ option.label }}</span>
            <AppIcon v-if="!embedded && option.value === selected" name="check-sm" />
          </button>
        </li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.statistics-dropdown {
  position: relative;
  width: 100%;
}

.statistics-dropdown__trigger,
.statistics-dropdown__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  width: 100%;
  min-height: 44px;
  padding: 0 var(--space-lg);
  border: 0;
  border-radius: var(--radius-md);
  color: var(--color-black-800);
  text-align: left;
  cursor: pointer;
}

.statistics-dropdown__trigger {
  background: var(--color-white);
}

.statistics-dropdown--embedded .statistics-dropdown__trigger {
  min-height: 32px;
  padding: 0;
  background: transparent;
}

.statistics-dropdown__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.statistics-dropdown__chevron {
  display: block;
  flex-shrink: 0;
}

.statistics-dropdown__trigger[aria-expanded='true'] .statistics-dropdown__chevron {
  transform: rotate(180deg);
}

.statistics-dropdown__menu {
  position: absolute;
  z-index: 10;
  top: calc(100% + var(--space-sm));
  right: 0;
  left: 0;
  margin: 0;
  padding: var(--space-md);
  list-style: none;
  border-radius: var(--radius-md);
  background: var(--color-white);
  box-shadow: 0 4px 12px rgb(26 63 109 / 14%);
}

.statistics-dropdown__option {
  background: transparent;
}

.statistics-dropdown--embedded .statistics-dropdown__option {
  padding-inline: 12px;
}

.statistics-dropdown:not(.statistics-dropdown--embedded) .statistics-dropdown__option[aria-checked='true'] {
  background: var(--color-neutral-300);
}

.statistics-dropdown__option:hover {
  background: var(--color-neutral-200);
}

.statistics-dropdown__trigger:focus-visible,
.statistics-dropdown__option:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}

.statistics-dropdown__option :deep([data-icon]) {
  color: var(--color-black-900);
}

@media (prefers-reduced-motion: no-preference) {
  .statistics-dropdown__chevron {
    transition: transform 170ms ease-out;
  }

  .statistics-menu-enter-active,
  .statistics-menu-leave-active {
    transform-origin: top;
    transition: opacity 170ms ease-out, transform 170ms cubic-bezier(0.2, 0.75, 0.3, 1);
  }

  .statistics-menu-leave-active {
    transition-duration: 120ms;
  }

  .statistics-menu-enter-from,
  .statistics-menu-leave-to {
    opacity: 0;
    transform: translateY(-4px) scale(0.99);
  }
}
</style>
