<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../base/AppIcon.vue'

const props = withDefaults(
  defineProps<{
    /** Total number of history pages (5 days per page). */
    pageCount?: number
    /** Maximum number of page buttons shown at once. */
    maxVisible?: number
  }>(),
  {
    pageCount: 2,
    maxVisible: 4,
  },
)

/** Current 1-based page. */
const page = defineModel<number>({ default: 1 })

const emit = defineEmits<{
  prev: []
  next: []
  page: [page: number]
}>()

const visiblePages = computed(() => {
  const count = Math.max(1, props.pageCount)
  const size = Math.min(count, Math.max(1, props.maxVisible))
  const start = Math.min(Math.max(1, page.value - Math.floor(size / 2)), count - size + 1)
  return Array.from({ length: size }, (_, i) => start + i)
})

const isFirst = computed(() => page.value <= 1)
const isLast = computed(() => page.value >= props.pageCount)

function goTo(target: number) {
  emit('page', target)
  page.value = target
}

function prev() {
  if (isFirst.value) return
  emit('prev')
  page.value -= 1
}

function next() {
  if (isLast.value) return
  emit('next')
  page.value += 1
}
</script>

<template>
  <nav class="statistics-pagination" aria-label="Stránkování historie">
    <button
      type="button"
      class="statistics-pagination__button statistics-pagination__arrow"
      aria-label="Předchozí stránka"
      :disabled="isFirst"
      @click="prev"
    >
      <AppIcon name="arrow-sm" class="statistics-pagination__icon statistics-pagination__icon--prev" />
    </button>

    <div class="statistics-pagination__numbers">
      <button
        v-for="n in visiblePages"
        :key="n"
        type="button"
        class="statistics-pagination__button statistics-pagination__page text-body-sm-semibold"
        :aria-label="`Stránka ${n}`"
        :aria-current="n === page ? 'page' : undefined"
        @click="goTo(n)"
      >
        {{ n }}
      </button>
    </div>

    <button
      type="button"
      class="statistics-pagination__button statistics-pagination__arrow"
      aria-label="Další stránka"
      :disabled="isLast"
      @click="next"
    >
      <AppIcon name="arrow-sm" class="statistics-pagination__icon statistics-pagination__icon--next" />
    </button>
  </nav>
</template>

<style scoped>
.statistics-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.statistics-pagination__numbers {
  display: flex;
  flex: 1 0 0;
  align-items: center;
  gap: var(--space-lg);
  min-width: 0;
  padding: 0 var(--space-lg);
}

.statistics-pagination__button {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
  color: var(--color-primary-800);
  cursor: pointer;
}

.statistics-pagination__button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.statistics-pagination__button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.statistics-pagination__icon--prev {
  transform: rotate(90deg);
}

.statistics-pagination__icon--next {
  transform: rotate(-90deg);
}
</style>
