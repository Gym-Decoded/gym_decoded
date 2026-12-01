<script setup lang="ts">
import { computed } from 'vue'
import { iconUrl } from '../base/icons'

const amountMl = defineModel<number>('amountMl', { default: 1250 })

const props = withDefaults(
  defineProps<{
    goalMl?: number
    /** Volume represented by one drop and added by one button press. */
    glassMl?: number
    title?: string
    goalReachedLabel?: string
    /**
     * Shows the legacy "+ 250 ml" button. The current Figma counter is read-only
     * (water is logged from the logging menu), so it is off by default.
     */
    addable?: boolean
  }>(),
  {
    goalMl: 2000,
    glassMl: 250,
    title: 'Pitný režim',
    goalReachedLabel: 'Cíl splněn',
    addable: false,
  },
)

const emit = defineEmits<{ add: [ml: number] }>()

const totalDrops = computed(() => Math.max(1, Math.ceil(props.goalMl / props.glassMl)))
const filledDrops = computed(() => Math.min(totalDrops.value, Math.floor(amountMl.value / props.glassMl)))
const goalReached = computed(() => amountMl.value >= props.goalMl)

const dropMask = `url("${iconUrl('droplet')}") center / 100% 100% no-repeat`
const dropsStyle = computed(() => ({ '--drop-count': totalDrops.value, '--drop-mask': dropMask }))

const litersFormat = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 2 })
const liters = (ml: number) => litersFormat.format(ml / 1000)

function add() {
  emit('add', props.glassMl)
  amountMl.value = Math.min(props.goalMl, amountMl.value + props.glassMl)
}
</script>

<template>
  <section class="water-counter" :class="{ 'water-counter--done': goalReached }" :aria-label="title">
    <div class="water-counter__summary">
      <h3 class="water-counter__title text-body-md-semibold">{{ title }}</h3>
      <p class="water-counter__amount text-body-sm-semibold">{{ liters(amountMl) }} / {{ liters(goalMl) }} l</p>
    </div>
    <div class="water-counter__drops" role="img" :aria-label="`${filledDrops} z ${totalDrops} sklenic`" :style="dropsStyle">
      <span
        v-for="index in totalDrops"
        :key="index"
        class="water-counter__drop"
        :class="index <= filledDrops ? 'water-counter__drop--filled' : 'water-counter__drop--empty'"
      />
    </div>
    <div class="water-counter__actions">
      <p class="water-counter__hint text-body-xs">1 kapka = {{ glassMl }} ml</p>
      <p v-if="goalReached" class="water-counter__done text-body-sm-semibold" role="status">
        {{ goalReachedLabel }}
      </p>
      <button
        v-else-if="addable"
        type="button"
        class="water-counter__add text-body-sm-semibold"
        :aria-label="`Přidat ${glassMl} ml`"
        @click="add"
      >
        + {{ glassMl }} ml
      </button>
    </div>
  </section>
</template>

<style scoped>
.water-counter {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.water-counter__summary,
.water-counter__actions {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.water-counter__title {
  flex: 1 0 0;
  min-width: 0;
  margin: 0;
  color: var(--color-black-800);
}

.water-counter__amount {
  flex-shrink: 0;
  color: var(--color-primary-800);
  white-space: nowrap;
}

/* Drops are 16 px wide when they fit and shrink evenly for high goals, so they never overflow the card. */
.water-counter__drops {
  display: grid;
  grid-template-columns: repeat(var(--drop-count), minmax(0, 16px));
  justify-content: space-between;
  align-items: center;
  column-gap: var(--space-xs);
}

.water-counter__drop {
  width: 100%;
  aspect-ratio: 16 / 22;
  background-color: currentColor;
  color: var(--color-primary-main);
  mask: var(--drop-mask);
  -webkit-mask: var(--drop-mask);
}

.water-counter__drop--empty {
  opacity: 0.28;
}

@media (prefers-reduced-motion: no-preference) {
  .water-counter__drop {
    transition: opacity 220ms ease-out;
  }
}

.water-counter__hint {
  flex: 1 0 0;
  min-width: 0;
  color: var(--color-neutral-muted);
}

.water-counter__done {
  flex-shrink: 0;
  color: var(--color-primary-800);
  white-space: nowrap;
}

.water-counter__add {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 100px;
  padding: var(--space-md);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-primary-main);
  color: var(--color-white);
  white-space: nowrap;
  cursor: pointer;
}

.water-counter__add:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
