<script setup lang="ts">
import { computed } from 'vue'
import foodUrl from '../../assets/onboarding/photo-food.jpg'
import gymUrl from '../../assets/onboarding/photo-gym.jpg'
import runnerUrl from '../../assets/onboarding/photo-runner.jpg'

export type OnboardingPhotoName = 'gym' | 'food' | 'runner'

const props = withDefaults(
  defineProps<{
    photo?: OnboardingPhotoName
    /** Overrides the default alternative text. Pass an empty string for purely decorative usage. */
    alt?: string
  }>(),
  { photo: 'gym', alt: undefined },
)

const PHOTOS: Record<OnboardingPhotoName, { src: string; alt: string }> = {
  gym: { src: gymUrl, alt: 'Sportovkyně odpočívá na pneumatice v posilovně' },
  food: { src: foodUrl, alt: 'Miska s vydatným jídlem plným zeleniny a bílkovin' },
  runner: { src: runnerUrl, alt: 'Běžec probíhá cílem závodu' },
}

const current = computed(() => PHOTOS[props.photo])
</script>

<template>
  <img
    class="onboarding-photo"
    :src="current.src"
    :alt="alt ?? current.alt"
    :data-photo="photo"
    decoding="async"
  />
</template>

<style scoped>
.onboarding-photo {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
