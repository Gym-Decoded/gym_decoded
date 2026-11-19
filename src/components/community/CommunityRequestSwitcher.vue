<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import CommunityNotificationBadge from './CommunityNotificationBadge.vue'
import CommunityRequestOption from './CommunityRequestOption.vue'
import { REQUEST_TYPE_LABELS, REQUEST_TYPES, type CommunityRequestType } from './community'

const props = withDefaults(
  defineProps<{
    label?: string
    receivedCount?: number
    sentCount?: number
  }>(),
  { label: 'Typ žádostí', receivedCount: 2, sentCount: 1 },
)

const selected = defineModel<CommunityRequestType>({ default: 'received' })
/** Whether the option list is expanded. */
const open = defineModel<boolean>('open', { default: false })

const listId = useId()
const trigger = ref<HTMLButtonElement>()
const list = ref<HTMLUListElement>()

const options = computed(() =>
  REQUEST_TYPES.map((value) => ({
    value,
    label: REQUEST_TYPE_LABELS[value],
    count: value === 'received' ? props.receivedCount : props.sentCount,
  })),
)
const current = computed(() => options.value.find((option) => option.value === selected.value)!)

function optionElements() {
  return Array.from(list.value?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])
}

async function focusOption(index: number) {
  await nextTick()
  optionElements()[index]?.focus()
}

function show() {
  open.value = true
  void focusOption(Math.max(0, REQUEST_TYPES.indexOf(selected.value)))
}

function close() {
  open.value = false
  trigger.value?.focus()
}

function choose(value: CommunityRequestType) {
  selected.value = value
  close()
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    show()
  }
}

function onListKeydown(event: KeyboardEvent) {
  const elements = optionElements()
  const index = elements.indexOf(document.activeElement as HTMLElement)
  let target: number
  switch (event.key) {
    case 'ArrowDown':
      target = (index + 1) % elements.length
      break
    case 'ArrowUp':
      target = (index - 1 + elements.length) % elements.length
      break
    case 'Home':
      target = 0
      break
    case 'End':
      target = elements.length - 1
      break
    case 'Escape':
    case 'Tab':
      if (event.key === 'Escape') event.preventDefault()
      close()
      return
    default:
      return
  }
  event.preventDefault()
  elements[target]?.focus()
}
</script>

<template>
  <div class="community-request-switcher">
    <button
      ref="trigger"
      type="button"
      class="community-request-switcher__trigger"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="listId"
      @click="open ? close() : show()"
      @keydown="onTriggerKeydown"
    >
      <span class="community-request-switcher__text">
        <span class="community-request-switcher__caption text-body-xs-semibold">{{ label }}</span>
        <span class="community-request-switcher__value text-body-sm-semibold">{{ current.label }}</span>
      </span>
      <CommunityNotificationBadge v-if="current.count > 0" :count="current.count" />
      <AppIcon class="community-request-switcher__arrow" name="arrow-sm" />
    </button>
    <ul
      v-show="open"
      :id="listId"
      ref="list"
      role="listbox"
      class="community-request-switcher__list"
      :aria-label="label"
      @keydown="onListKeydown"
    >
      <CommunityRequestOption
        v-for="option in options"
        :key="option.value"
        :label="option.label"
        :count="option.count"
        :selected="option.value === selected"
        @select="choose(option.value)"
      />
    </ul>
  </div>
</template>

<style scoped>
.community-request-switcher {
  display: flex;
  flex-direction: column;
  width: 100%;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--color-white);
}

.community-request-switcher__trigger {
  display: flex;
  align-items: center;
  width: 100%;
  height: 52px;
  padding: 0 var(--space-lg);
  border: 0;
  background: var(--color-white);
  text-align: left;
  cursor: pointer;
}

.community-request-switcher__trigger:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}

.community-request-switcher__text {
  display: flex;
  flex: 1 0 0;
  flex-direction: column;
  align-self: stretch;
  gap: var(--space-sm);
  min-width: 0;
  padding-top: 7px;
  white-space: nowrap;
}

.community-request-switcher__caption {
  color: var(--color-primary-800);
}

.community-request-switcher__value {
  overflow: hidden;
  color: var(--color-black-800);
  text-overflow: ellipsis;
}

.community-request-switcher__arrow {
  margin-left: 13px;
  color: var(--color-black-800);
}

.community-request-switcher__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
}
</style>
