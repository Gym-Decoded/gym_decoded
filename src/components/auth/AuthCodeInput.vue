<script setup lang="ts">
import { ref, watch } from 'vue'

const model = defineModel<string>({ default: '' })

const props = withDefaults(defineProps<{ length?: number; invalid?: boolean; disabled?: boolean }>(), {
  length: 6,
  invalid: false,
  disabled: false,
})

const inputs = ref<HTMLInputElement[]>([])
// Boxes keep their position, so clearing one digit does not shift the rest of the code.
const slots = ref<string[]>(Array.from({ length: props.length }, () => ''))

watch(
  model,
  (value) => {
    if (value === slots.value.join('')) return
    slots.value = Array.from({ length: props.length }, (_, i) => value[i] ?? '')
  },
  { immediate: true },
)

function commit(next: string[]) {
  slots.value = next
  model.value = next.join('')
}

function focusAt(index: number) {
  inputs.value[Math.max(0, Math.min(props.length - 1, index))]?.focus()
}

function fill(index: number, text: string) {
  const next = [...slots.value]
  for (let i = 0; i < text.length && index + i < props.length; i++) next[index + i] = text[i]!
  commit(next)
  focusAt(index + text.length)
}

function onInput(index: number, event: Event) {
  const target = event.target as HTMLInputElement
  const typed = target.value.replace(/\D/g, '')
  target.value = slots.value[index] ?? ''
  // A whole code can arrive at once from autofill or from typing over a filled box.
  if (typed) fill(index, typed.length === 2 && slots.value[index] && typed.startsWith(slots.value[index]!) ? typed.slice(1) : typed)
}

function onKeydown(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace') {
    event.preventDefault()
    const next = [...slots.value]
    if (next[index]) next[index] = ''
    else if (index > 0) {
      next[index - 1] = ''
      focusAt(index - 1)
    }
    commit(next)
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    focusAt(index - 1)
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    focusAt(index + 1)
  }
}

function onPaste(index: number, event: ClipboardEvent) {
  const pasted = event.clipboardData?.getData('text').replace(/\D/g, '') ?? ''
  if (!pasted) return
  event.preventDefault()
  fill(index, pasted)
}
</script>

<template>
  <div class="auth-code" role="group" aria-label="Ověřovací kód">
    <input
      v-for="(digit, i) in slots"
      :key="i"
      :ref="(el) => { if (el) inputs[i] = el as HTMLInputElement }"
      class="auth-code__digit"
      :value="digit"
      type="text"
      inputmode="numeric"
      pattern="[0-9]*"
      :autocomplete="i === 0 ? 'one-time-code' : 'off'"
      :aria-label="`Číslice ${i + 1} z ${length}`"
      :aria-invalid="invalid ? 'true' : undefined"
      :disabled="disabled"
      placeholder="—"
      @input="onInput(i, $event)"
      @keydown="onKeydown(i, $event)"
      @paste="onPaste(i, $event)"
      @focus="($event.target as HTMLInputElement).select()"
    />
  </div>
</template>

<style scoped>
.auth-code {
  display: flex;
  gap: var(--space-md);
  width: 100%;
}

.auth-code__digit {
  flex: 1 0 0;
  min-width: 0;
  height: 56px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 12px;
  background: var(--color-neutral-100);
  color: var(--color-primary-900);
  font: var(--font-weight-medium) var(--font-size-body-lg) / var(--line-height-base) var(--font-family-base);
  text-align: center;
}

.auth-code__digit::placeholder {
  color: var(--color-primary-900);
  opacity: 1;
}

.auth-code__digit:focus::placeholder {
  color: transparent;
}

.auth-code__digit:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 1px;
}

.auth-code__digit[aria-invalid='true'] {
  border-color: var(--color-state-danger-strong);
}
</style>
