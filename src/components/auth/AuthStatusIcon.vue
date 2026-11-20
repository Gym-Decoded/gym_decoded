<script setup lang="ts">
import checkUrl from '../../assets/auth/check-48.svg'
import keyUrl from '../../assets/auth/key-48.svg'
import mailUrl from '../../assets/auth/mail-48.svg'

defineProps<{ icon: 'mail' | 'key' | 'check' }>()

const ICONS = { mail: mailUrl, key: keyUrl, check: checkUrl }
</script>

<template>
  <div class="auth-status" :data-icon="icon">
    <span class="auth-status__badge">
      <img :src="ICONS[icon]" width="48" height="48" alt="" />
    </span>
  </div>
</template>

<style scoped>
.auth-status {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100px;
}

.auth-status__badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 88px;
  height: 88px;
  border-radius: 44px;
  background: var(--color-primary-100);
}
</style>
