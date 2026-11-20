<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'

const open = defineModel<boolean>('open', { default: false })

withDefaults(defineProps<{ title: string; description?: string; size?: 'sm' | 'md' }>(), { size: 'sm' })

const emit = defineEmits<{ close: [] }>()

const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()
let opener: HTMLElement | null = null

// The native modal <dialog> traps focus, closes on Escape and makes the page inert; focus goes back
// to the element that opened it.
watch(
  open,
  async (value) => {
    await nextTick()
    const el = dialog.value
    if (!el) return
    if (value && !el.open) {
      opener = document.activeElement as HTMLElement | null
      el.showModal()
    } else if (!value && el.open) {
      el.close()
    }
  },
  { immediate: true },
)

function onClose() {
  if (open.value) open.value = false
  emit('close')
  opener?.focus?.()
  opener = null
}

onBeforeUnmount(() => {
  if (dialog.value?.open) dialog.value.close()
})
</script>

<template>
  <dialog ref="dialog" class="app-dialog" :class="`app-dialog--${size}`" :aria-labelledby="titleId" @close="onClose">
    <div class="app-dialog__header">
      <h2 :id="titleId" class="text-body-lg-semibold">{{ title }}</h2>
      <button type="button" class="app-dialog__close" aria-label="Zavřít" @click="open = false">×</button>
    </div>
    <p v-if="description" class="app-dialog__description text-body-sm">{{ description }}</p>
    <div class="app-dialog__body">
      <slot />
    </div>
    <div v-if="$slots.actions" class="app-dialog__actions">
      <slot name="actions" />
    </div>
  </dialog>
</template>

<style scoped>
.app-dialog {
  width: min(100vw - 32px, 420px);
  max-height: calc(100dvh - 32px);
  padding: var(--space-xl);
  border: 0;
  border-radius: var(--radius-lg);
  background: var(--color-white);
  color: var(--color-black-800);
  box-shadow: 0 16px 48px rgb(0 0 0 / 20%);
}

.app-dialog--md {
  width: min(100vw - 32px, 640px);
}

.app-dialog::backdrop {
  background: rgb(10 20 40 / 45%);
}

.app-dialog__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-lg);
}

.app-dialog__close {
  width: 44px;
  height: 44px;
  margin: -10px -10px 0 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  font-size: 24px;
  cursor: pointer;
}

.app-dialog__close:focus-visible {
  outline: 2px solid var(--color-primary-400);
}

.app-dialog__description {
  margin-top: var(--space-md);
  color: var(--color-neutral-strong);
}

.app-dialog__body {
  margin-top: var(--space-lg);
}

.app-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-md);
  margin-top: var(--space-xl);
}
</style>
