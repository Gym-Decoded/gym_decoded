<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
import UserAvatar from '../app/UserAvatar.vue'
import HomeLoginDay from './HomeLoginDay.vue'
import LoginStreak from './LoginStreak.vue'

export interface LoginDayData {
  label: string
  loggedIn: boolean
  /** Highlights the current day. */
  today?: boolean
  /** Day currently shown in the diary. */
  selected?: boolean
  /** ISO date; when set the day is a button that emits `selectDay`. */
  date?: string
  /** Accessible name of a selectable day. */
  ariaLabel?: string
}

withDefaults(
  defineProps<{
    /** Selected day shown as the page title. */
    title?: string
    /** Monday–Sunday login overview. */
    week?: LoginDayData[]
    streakDays?: number
    accountLabel?: string
    avatarUrl?: string | null
    accountName?: string
    /** Whether the calendar opened by the title is currently shown. */
    dayPickerExpanded?: boolean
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
    dayPickerExpanded: false,
  },
)

const emit = defineEmits<{
  /** Day picker next to the title was activated. */
  pickDay: [event: MouseEvent]
  /** A selectable day of the week overview was activated. */
  selectDay: [date: string]
  openAccount: [event: MouseEvent]
}>()
</script>

<template>
  <header class="home-header">
    <div class="home-header__top">
      <h1 class="home-header__title text-heading-md-m">
        <button
          type="button"
          class="home-header__day-picker"
          :class="{ 'home-header__day-picker--expanded': dayPickerExpanded }"
          :aria-expanded="dayPickerExpanded"
          @click="emit('pickDay', $event)"
        >
          <span class="home-header__title-text">{{ title }}</span>
          <AppIcon class="home-header__chevron" name="arrow-sm" />
        </button>
      </h1>
      <button type="button" class="home-header__account" :aria-label="accountLabel" @click="emit('openAccount', $event)">
        <UserAvatar v-if="avatarUrl" :src="avatarUrl" :name="accountName" :size="44" />
        <AppIcon v-else name="user-inactive" />
      </button>
    </div>

    <div class="home-header__week">
      <ol class="home-header__days" aria-label="Přihlášení v týdnu">
        <li v-for="day in week" :key="day.date ?? day.label">
          <button
            v-if="day.date"
            type="button"
            class="home-header__day"
            :aria-label="day.ariaLabel ?? day.label"
            :aria-pressed="!!day.selected"
            @click="emit('selectDay', day.date)"
          >
            <HomeLoginDay :label="day.label" :logged-in="day.loggedIn" :today="day.today" :selected="day.selected" aria-hidden="true" />
          </button>
          <HomeLoginDay v-else :label="day.label" :logged-in="day.loggedIn" :today="day.today" :selected="day.selected" />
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
  gap: var(--space-sm);
  height: 44px;
}

.home-header__day-picker {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 125px;
  max-width: 100%;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}

.home-header__title {
  min-width: 0;
  color: var(--color-primary-900);
}

.home-header__title-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.home-header__chevron {
  flex-shrink: 0;
  color: var(--color-black-900);
  transition: transform 0.15s ease;
}

.home-header__day-picker--expanded .home-header__chevron {
  transform: rotate(180deg);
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

.home-header__day {
  display: flex;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}

.home-header__day-picker:focus-visible,
.home-header__day:focus-visible,
.home-header__account:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.home-header__week {
  display: flex;
  align-items: center;
  gap: 12px;
  /* The padding keeps the selected-day pill (8 px above, 4 px below a day) inside the header. */
  padding: 8px 0 4px;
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
