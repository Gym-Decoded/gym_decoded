<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'

withDefaults(
  defineProps<{
    /** Short weekday name (Po, Út, St…). */
    label: string
    loggedIn: boolean
    /** Highlights the current day. */
    today?: boolean
    /** Marks the day currently shown in the diary. */
    selected?: boolean
  }>(),
  { today: false, selected: false },
)
</script>

<template>
  <span
    class="home-login-day"
    :class="{ 'home-login-day--today': today, 'home-login-day--missed': !loggedIn, 'home-login-day--selected': selected }"
    :aria-current="today ? 'date' : undefined"
  >
    <span class="home-login-day__label text-body-xs">{{ label }}</span>
    <span class="home-login-day__status">
      <AppIcon v-if="loggedIn" name="check-sm" />
      <span class="visually-hidden">{{ loggedIn ? 'přihlášeno' : 'bez přihlášení' }}</span>
    </span>
  </span>
</template>

<style scoped>
.home-login-day {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  width: 32px;
  height: 66px;
}

.home-login-day__label {
  color: var(--color-neutral-strong);
  white-space: nowrap;
}

/* MFP-style day circles: filled with a check when logged, an empty outline when missed. */
.home-login-day__status {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 12px;
  background: var(--color-primary-main);
  color: var(--color-on-primary);
}

.home-login-day--today .home-login-day__label {
  color: var(--color-black-800);
  font-weight: var(--font-weight-bold);
}

.home-login-day--missed .home-login-day__status {
  border: 1.5px solid var(--color-neutral-main);
  background: transparent;
}

.home-login-day--today.home-login-day--missed .home-login-day__status {
  border-color: var(--color-black-800);
}

/* The pill follows the 24 px circle at a constant 4 px offset, so both curves line up. */
.home-login-day--selected {
  position: relative;
  isolation: isolate;
}

.home-login-day--selected::before {
  position: absolute;
  inset: -8px 0 -4px;
  z-index: -1;
  border-radius: 16px;
  background: var(--color-pill);
  box-shadow: var(--shadow-card);
  content: '';
}

.home-login-day--selected .home-login-day__label {
  color: var(--color-pill-text);
  font-weight: var(--font-weight-bold);
}

@media (prefers-reduced-motion: no-preference) {
  .home-login-day--selected::before {
    animation: home-login-day-pill 180ms ease-out;
  }

  @keyframes home-login-day-pill {
    from {
      opacity: 0;
      scale: 0.85;
    }
  }
}
</style>
