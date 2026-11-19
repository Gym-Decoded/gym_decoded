<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
import DiaryQuickLog from '../nutrition/DiaryQuickLog.vue'
import HomeLoginDay from './HomeLoginDay.vue'
import LoginStreak from './LoginStreak.vue'

export interface LoginDayData {
  label: string
  loggedIn: boolean
  today?: boolean
}

withDefaults(
  defineProps<{
    /** Selected day shown as the page title. */
    title?: string
    /** Monday–Sunday login overview. */
    week?: LoginDayData[]
    streakDays?: number
    accountLabel?: string
    /** Text of the quick log button (rendered after a decorative "+"). */
    quickLogLabel?: string
  }>(),
  {
    title: 'Dnes',
    week: () => [
      { label: 'Po', loggedIn: true },
      { label: 'Út', loggedIn: true },
      { label: 'St', loggedIn: true },
      { label: 'Čt', loggedIn: true },
      { label: 'Pá', loggedIn: true },
      { label: 'So', loggedIn: true },
      { label: 'Ne', loggedIn: true, today: true },
    ],
    streakDays: 7,
    accountLabel: 'Účet',
    quickLogLabel: 'Zapsat',
  },
)

const emit = defineEmits<{
  /** Day picker next to the title was activated. */
  pickDay: [event: MouseEvent]
  /** "+ Zapsat" quick log button was activated. */
  quickLog: [event: MouseEvent]
  openAccount: [event: MouseEvent]
}>()
</script>

<template>
  <header class="home-header">
    <div class="home-header__top">
      <h1 class="home-header__title text-heading-md-m">
        <button type="button" class="home-header__day-picker" aria-haspopup="dialog" @click="emit('pickDay', $event)">
          {{ title }}
          <AppIcon class="home-header__chevron" name="arrow-sm" />
        </button>
      </h1>
      <DiaryQuickLog :label="quickLogLabel" @log="emit('quickLog', $event)" />
      <button type="button" class="home-header__account" :aria-label="accountLabel" @click="emit('openAccount', $event)">
        <AppIcon name="user-inactive" />
      </button>
    </div>

    <div class="home-header__week">
      <ol class="home-header__days" aria-label="Přihlášení v tomto týdnu">
        <li v-for="day in week" :key="day.label">
          <HomeLoginDay :label="day.label" :logged-in="day.loggedIn" :today="day.today" />
        </li>
      </ol>
      <span class="home-header__divider" aria-hidden="true" />
      <LoginStreak class="home-header__streak" variant="stacked" :days="streakDays" />
    </div>
  </header>
</template>

<style scoped>
.home-header {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
  width: 100%;
  padding: 0 var(--space-lg);
}

.home-header__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
}

.home-header__day-picker {
  display: flex;
  align-items: center;
  gap: 12px;
  /* Figma reserves a 125 px slot so the quick log button keeps its position for longer titles. */
  min-width: 125px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}

.home-header__title {
  color: var(--color-primary-900);
  white-space: nowrap;
}

.home-header__chevron {
  color: var(--color-black-900);
}

.home-header__account {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 22px;
  background: var(--color-white);
  color: var(--color-primary-900);
  cursor: pointer;
}

.home-header__day-picker:focus-visible,
.home-header__account:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.home-header__week {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 66px;
}

.home-header__days {
  display: flex;
  flex: 1 0 0;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.home-header__divider {
  flex-shrink: 0;
  width: 1px;
  height: 32px;
  background: var(--color-neutral-200);
}

.home-header__streak {
  width: 49px;
  height: 66px;
}
</style>
