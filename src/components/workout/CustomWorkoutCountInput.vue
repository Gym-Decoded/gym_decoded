<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    label?: string
    placeholder?: string
    applyLabel?: string
    maxDigits?: number
  }>(),
  {
    label: 'Vlastní hodnota',
    placeholder: 'Zadej vlastní počet',
    applyLabel: 'Použít vlastní hodnotu',
    maxDigits: 3,
  },
)

/** Entered count; `null` while the field is empty. */
const model = defineModel<number | null>({ default: null })
const keypadOpen = defineModel<boolean>('keypadOpen', { default: false })

const emit = defineEmits<{ apply: [value: number] }>()

const id = useId()
const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

const toText = (value: number | null) => (value == null ? '' : String(value))
const parse = (text: string) => (text === '' ? null : Number(text))

const draft = ref(toText(model.value))

watch(model, (value) => {
  if (parse(draft.value) !== value) draft.value = toText(value)
})

const isValid = computed(() => model.value != null && Number.isInteger(model.value) && model.value > 0)

function setDraft(text: string) {
  draft.value = text.replace(/\D/g, '').slice(0, props.maxDigits)
  model.value = parse(draft.value)
}

function onInput(event: Event) {
  const el = event.target as HTMLInputElement
  setDraft(el.value)
  el.value = draft.value
}

function press(digit: string) {
  if (draft.value.length < props.maxDigits) setDraft(draft.value + digit)
}

function apply() {
  if (!isValid.value) return
  keypadOpen.value = false
  emit('apply', model.value!)
}
</script>

<template>
  <div class="custom-workout-count-input">
    <label :for="`${id}-input`" class="custom-workout-count-input__label text-body-sm-semibold">{{ label }}</label>
    <input
      :id="`${id}-input`"
      class="custom-workout-count-input__field text-body-lg-semibold"
      type="text"
      :inputmode="keypadOpen ? 'none' : 'numeric'"
      pattern="[0-9]*"
      autocomplete="off"
      :maxlength="maxDigits"
      :placeholder="placeholder"
      :value="draft"
      :aria-controls="keypadOpen ? `${id}-keypad` : undefined"
      @input="onInput"
      @keydown.enter.prevent="apply"
      @focus="keypadOpen = true"
      @click="keypadOpen = true"
    />
    <div
      v-if="keypadOpen"
      :id="`${id}-keypad`"
      class="custom-workout-count-input__keypad"
      role="group"
      aria-label="Číselná klávesnice"
    >
      <button
        v-for="digit in KEYPAD_DIGITS"
        :key="digit"
        type="button"
        class="custom-workout-count-input__key text-body-md-semibold"
        @click="press(digit)"
      >
        {{ digit }}
      </button>
      <button type="button" class="custom-workout-count-input__key text-body-md-semibold" @click="setDraft('')">
        Smazat
      </button>
      <button type="button" class="custom-workout-count-input__key text-body-md-semibold" @click="press('0')">0</button>
      <button
        type="button"
        class="custom-workout-count-input__key text-body-md-semibold"
        aria-label="Skrýt klávesnici"
        @click="keypadOpen = false"
      >
        Skrýt
      </button>
    </div>
    <button type="button" class="custom-workout-count-input__apply text-body-sm-semibold" :disabled="!isValid" @click="apply">
      {{ applyLabel }}
    </button>
  </div>
</template>

<style scoped>
.custom-workout-count-input {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.custom-workout-count-input__label {
  color: var(--color-black-800);
}

.custom-workout-count-input__field {
  width: 100%;
  padding: 14px 12px;
  border: 1px solid var(--color-primary-main);
  border-radius: var(--radius-md);
  background: var(--color-white);
  color: var(--color-black-800);
}

.custom-workout-count-input__field::placeholder {
  color: var(--color-neutral-muted);
  font: var(--font-weight-regular) var(--font-size-body-md) / var(--line-height-base) var(--font-family-base);
  opacity: 1;
}

.custom-workout-count-input__field:focus {
  outline: none;
}

.custom-workout-count-input__field:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.custom-workout-count-input__keypad {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-md);
}

.custom-workout-count-input__key {
  padding: 10px 0;
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-white);
  color: var(--color-black-800);
  cursor: pointer;
}

.custom-workout-count-input__apply {
  width: 100%;
  padding: 12px 0;
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-primary-main);
  color: var(--color-white);
  cursor: pointer;
}

.custom-workout-count-input__apply:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.custom-workout-count-input__key:focus-visible,
.custom-workout-count-input__apply:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
