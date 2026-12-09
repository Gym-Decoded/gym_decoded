<script setup lang="ts">
withDefaults(
  defineProps<{
    paused: boolean
    canPrevious?: boolean
    canNext?: boolean
    busy?: boolean
  }>(),
  { canPrevious: true, canNext: true, busy: false },
)

const emit = defineEmits<{ previous: []; toggle: []; next: [] }>()
</script>

<template>
  <div class="player" role="group" aria-label="Ovládání tréninku">
    <button type="button" class="player__button" :disabled="busy || !canPrevious" aria-label="Předchozí cvik" @click="emit('previous')">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M6 5h2v14H6zM19 5v14L9.5 12z" fill="currentColor" />
      </svg>
      <span class="player__label text-body-xs-semibold" aria-hidden="true">Zpět</span>
    </button>
    <button
      type="button"
      class="player__button player__button--main"
      :class="{ 'player__button--resume': paused }"
      :disabled="busy"
      :aria-label="paused ? 'Pokračovat v tréninku' : 'Pozastavit trénink'"
      @click="emit('toggle')"
    >
      <svg v-if="paused" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M8 5v14l11-7z" fill="currentColor" />
      </svg>
      <svg v-else viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
      </svg>
      <span class="player__label text-body-xs-semibold" aria-hidden="true">{{ paused ? 'Pokračovat' : 'Pauza' }}</span>
    </button>
    <button type="button" class="player__button" :disabled="busy || !canNext" aria-label="Další cvik" @click="emit('next')">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M16 5h2v14h-2zM5 5v14l9.5-7z" fill="currentColor" />
      </svg>
      <span class="player__label text-body-xs-semibold" aria-hidden="true">Další</span>
    </button>
  </div>
</template>

<style scoped>
.player {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-md);
}

.player__button {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 100%;
  min-height: 56px;
  padding: var(--space-sm) 0;
  border: 1px solid var(--color-neutral-main);
  border-radius: var(--radius-md);
  background: var(--color-white);
  color: var(--color-black-800);
  cursor: pointer;
}

.player__label {
  line-height: 1;
}

.player__button--main {
  background: var(--color-neutral-100);
}

.player__button:hover:not(:disabled) {
  background: var(--color-neutral-200);
}

.player__button--resume {
  border-color: transparent;
  background: var(--color-primary-main);
  color: var(--color-on-primary);
}

.player__button--resume:hover:not(:disabled) {
  background: var(--color-brand-700);
}

.player__button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
