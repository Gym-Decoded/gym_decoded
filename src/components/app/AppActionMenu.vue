<script setup lang="ts" generic="T extends string">
import { nextTick, ref, useId, useTemplateRef } from 'vue'
import AppSecondaryButton from './AppSecondaryButton.vue'
import AppTextLink from './AppTextLink.vue'
import { anchoredPopupStyle } from '../../lib/popup'

export interface ActionMenuItem<Id extends string = string> {
  id: Id
  label: string
  danger?: boolean
}

defineProps<{
  /** Accessible name of the menu dialog. */
  label: string
  title: string
  items: readonly ActionMenuItem<T>[]
}>()

const emit = defineEmits<{ select: [id: T]; close: [] }>()

const dialog = useTemplateRef('dialog')
const titleId = useId()
const open = ref(false)
const popup = ref<Record<string, string>>({})

/** Opens the menu anchored at its trigger: right-aligned below it, above it when the viewport runs out. */
async function show(anchor: HTMLElement) {
  open.value = true
  await nextTick()
  dialog.value?.showModal()
  const rect = dialog.value?.getBoundingClientRect()
  if (rect) popup.value = anchoredPopupStyle(anchor.getBoundingClientRect(), rect)
}

function close() {
  if (!open.value) return
  dialog.value?.close()
  open.value = false
  popup.value = {}
  emit('close')
}

function select(id: T) {
  emit('select', id)
  close()
}

defineExpose({ show, close })
</script>

<template>
  <dialog
    ref="dialog"
    :aria-label="label"
    class="app-action-menu"
    :style="popup"
    @cancel.prevent="close()"
    @click="$event.target === dialog && close()"
  >
    <section v-if="open" class="app-action-menu__body" :aria-labelledby="titleId" @keydown.esc.prevent.stop="close()">
      <h2 :id="titleId" class="text-body-md-semibold">{{ title }}</h2>
      <template v-for="item in items" :key="item.id">
        <button v-if="item.danger" type="button" class="app-action-menu__danger text-body-md-semibold" @click="select(item.id)">{{ item.label }}</button>
        <AppSecondaryButton v-else :label="item.label" compact @click="select(item.id)" />
      </template>
      <AppTextLink label="Zavřít" touch-target @click="close()" />
    </section>
  </dialog>
</template>

<style scoped>
.app-action-menu {
  width: min(310px, calc(100% - 32px));
  max-width: none;
  padding: 0;
  overflow: visible;
  border: 0;
  border-radius: var(--radius-lg);
  background: transparent;
}

.app-action-menu::backdrop {
  background: rgb(0 0 0 / 12%);
}

.app-action-menu__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-xl);
  border: 1px solid var(--color-neutral-200);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
  box-shadow: 0 8px 12px rgb(20 36 59 / 16%);
}

.app-action-menu__danger {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: var(--color-state-danger-strong);
  color: var(--color-on-primary);
  cursor: pointer;
}
</style>
