<script setup lang="ts">
import UserAvatar from '../app/UserAvatar.vue'
import type { CoachingPerson } from '../../lib/api/coaching'

defineProps<{ person: CoachingPerson }>()
</script>

<template>
  <div class="coaching-identity">
    <UserAvatar :src="person.avatar_url" :name="person.display_name || person.username" :size="44" />
    <div class="coaching-identity__text">
      <p class="text-body-md-semibold">{{ person.display_name || person.username }}</p>
      <p class="muted text-body-xs">@{{ person.username }}</p>
    </div>
  </div>
</template>

<style scoped>
.coaching-identity {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
}

.coaching-identity__text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.coaching-identity :deep(.user-avatar) {
  color: var(--color-nutrient-fats);
  background: color-mix(in srgb, var(--color-nutrient-fats) 11%, var(--color-surface));
}
</style>
