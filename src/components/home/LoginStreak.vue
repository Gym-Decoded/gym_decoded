<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../base/AppIcon.vue'

const props = withDefaults(
  defineProps<{
    /** Consecutive calendar days with a login (multiple logins per day count once). */
    days?: number
    /** Overrides the generated text (e.g. "7 dní"). */
    label?: string
    /** `pill` is the standalone chip, `stacked` is the icon-over-text form used in the home header. */
    variant?: 'pill' | 'stacked'
  }>(),
  { days: 7, label: undefined, variant: 'pill' },
)

function czechDays(count: number): string {
  if (count === 1) return `${count} den`
  if (count >= 2 && count <= 4) return `${count} dny`
  return `${count} dní`
}

const text = computed(() => props.label ?? czechDays(props.days))
</script>

<template>
  <div class="login-streak" :class="`login-streak--${variant}`">
    <AppIcon class="login-streak__icon" name="fire" :width="variant === 'stacked' ? 24 : 18" />
    <p class="login-streak__label text-body-xs-semibold">
      <span class="visually-hidden">Série přihlášení: </span>{{ text }}
    </p>
  </div>
</template>

<style scoped>
.login-streak {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.login-streak--pill {
  gap: 6px;
  min-width: 84px;
  height: 36px;
  padding: 0 10px;
  border-radius: 18px;
  background: var(--color-neutral-100);
}

.login-streak--stacked {
  flex-direction: column;
  gap: var(--space-sm);
}

.login-streak__icon {
  color: var(--color-nutrient-proteins);
}

.login-streak__label {
  color: var(--color-primary-900);
  white-space: nowrap;
}
</style>
