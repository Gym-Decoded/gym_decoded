<script setup lang="ts">
import { useId, useTemplateRef } from 'vue'

withDefaults(
  defineProps<{
    label?: string
    type?: 'text' | 'email' | 'tel'
    autocomplete?: string
    placeholder?: string
    required?: boolean
    readonly?: boolean
  }>(),
  {
    label: 'E-mail',
    type: 'email',
    autocomplete: 'email',
    placeholder: undefined,
    required: false,
    readonly: false,
  },
)

const value = defineModel<string>({ default: '' })

const inputId = useId()
const inputEl = useTemplateRef<HTMLInputElement>('input')
</script>

<template>
  <div class="shop-order-field" @click="inputEl?.focus()">
    <label :for="inputId" class="shop-order-field__label text-body-xs-semibold">{{ label }}</label>
    <input
      :id="inputId"
      ref="input"
      v-model="value"
      class="shop-order-field__input text-body-sm"
      :type="type"
      :autocomplete="autocomplete"
      :placeholder="placeholder"
      :required="required"
      :readonly="readonly"
    />
  </div>
</template>

<style scoped>
.shop-order-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  height: 54px;
  padding: 6px 12px 0;
  background: var(--color-white);
  cursor: text;
}

.shop-order-field:focus-within {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.shop-order-field__label {
  color: var(--color-neutral-900);
  cursor: text;
}

.shop-order-field__input {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--color-black-800);
}

.shop-order-field__input::placeholder {
  color: var(--color-neutral-muted);
}
</style>
