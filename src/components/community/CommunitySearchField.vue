<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import CommunityClearButton from './CommunityClearButton.vue'

withDefaults(
  defineProps<{
    placeholder?: string
    /** Accessible name of the input. */
    label?: string
  }>(),
  { placeholder: 'Jméno nebo @uživatelské_jméno', label: 'Hledat přítele' },
)

const query = defineModel<string>({ default: '' })

const emit = defineEmits<{
  search: [query: string]
  clear: []
}>()

const input = ref<HTMLInputElement>()

function clear() {
  query.value = ''
  emit('clear')
  input.value?.focus()
}
</script>

<template>
  <div class="community-search-field" :class="{ 'community-search-field--filled': query }">
    <AppIcon class="community-search-field__icon" name="search-20" />
    <input
      ref="input"
      v-model="query"
      type="search"
      class="community-search-field__input text-body-sm"
      :placeholder="placeholder"
      :aria-label="label"
      autocomplete="off"
      enterkeyhint="search"
      @keydown.enter.prevent="emit('search', query)"
    />
    <CommunityClearButton v-if="query" @click="clear" />
  </div>
</template>

<style scoped>
.community-search-field {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 48px;
  padding: 0 14px;
  border: 1px solid var(--color-neutral-300);
  border-radius: var(--radius-lg);
  background: var(--color-white);
  color: var(--color-primary-900);
}

.community-search-field--filled {
  padding-right: 2px;
}

.community-search-field:focus-within {
  border-color: var(--color-primary-400);
}

.community-search-field__input {
  flex: 1 0 0;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--color-primary-900);
  text-overflow: ellipsis;
  appearance: none;
}

/* Figma shows the placeholder in the value color. */
.community-search-field__input::placeholder {
  color: var(--color-primary-900);
  opacity: 1;
}

.community-search-field__input::-webkit-search-cancel-button {
  display: none;
}
</style>
