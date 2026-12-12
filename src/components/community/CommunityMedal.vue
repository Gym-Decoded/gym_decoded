<script setup lang="ts">
import { useId } from 'vue'
import type { AchievementId, MedalMetal } from './achievements'

withDefaults(defineProps<{ motif: AchievementId; metal: MedalMetal | 'locked'; showRibbon?: boolean }>(), {
  showRibbon: true,
})
const id = useId()
</script>

<template>
  <svg class="medal" :data-metal="metal" :data-motif="motif" :viewBox="showRibbon ? '0 0 96 104' : '8 28 80 80'" aria-hidden="true">
    <defs>
      <linearGradient :id="id + '-rim'" x2=".76" y2="1">
        <stop stop-color="var(--medal-light)" />
        <stop offset=".46" stop-color="var(--medal-metal)" />
        <stop offset=".72" stop-color="var(--medal-shade)" />
        <stop offset="1" stop-color="var(--medal-metal)" />
      </linearGradient>
      <linearGradient :id="id + '-face'" x2=".6" y2="1">
        <stop stop-color="var(--medal-face)" />
        <stop offset="1" stop-color="var(--medal-shade)" />
      </linearGradient>
      <linearGradient v-if="showRibbon" :id="id + '-ribbon'" x2=".3" y2="1">
        <stop stop-color="var(--ribbon-light)" />
        <stop offset="1" stop-color="var(--ribbon-dark)" />
      </linearGradient>
    </defs>
    <template v-if="showRibbon">
      <g :fill="'url(#' + id + '-ribbon)'">
        <path d="M22 4h15l14 28-14 9z" />
        <path d="M59 4h15L59 41l-15-9z" />
      </g>
      <path d="m27 6 13 29m28-29L55 35" fill="none" stroke="var(--ribbon-light)" stroke-width="1.5" />
      <rect x="41" y="30" width="14" height="10" rx="3" fill="var(--medal-shade)" stroke="var(--medal-metal)" stroke-width="2" />
    </template>

    <g :fill="'url(#' + id + '-rim)'" stroke="var(--medal-shade)" stroke-width="1.2">
      <path v-if="metal === 'diamond'" d="m48 35 23 5 12 18v21L67 95l-19 6-19-6-16-16V58l12-18z" />
      <path v-else-if="motif === 'workout'" d="M48 36c21 0 35 8 35 25v10c0 12-15 24-35 29-20-5-35-17-35-29V61c0-17 14-25 35-25Z" />
      <path v-else-if="motif === 'diary'" d="M48 36q5 0 9 2l19 11q6 4 6 10v17q0 7-6 10L57 97q-9 5-18 0L20 86q-6-3-6-10V59q0-6 6-10l19-11q4-2 9-2Z" />
      <circle v-else cx="48" cy="68" r="33" />
    </g>
    <circle cx="48" cy="68" r="25" :fill="'url(#' + id + '-face)'" stroke="var(--medal-light)" stroke-opacity=".72" />
    <circle cx="48" cy="68" r="22.5" fill="none" stroke="var(--medal-light)" stroke-opacity=".36" stroke-dasharray="1 3" />

    <g v-if="motif === 'workout'" fill="var(--medal-light)" stroke="var(--medal-shade)" stroke-width="1.1" stroke-linejoin="round">
      <path d="M40 65h16v6H40zM33 59h9v18h-9zM54 59h9v18h-9zM29 63h5v10h-5zM62 63h5v10h-5z" />
      <path d="m42 78 6 4 6-4" fill="none" stroke="var(--medal-light)" stroke-width="1.6" />
      <path d="m48 53 2 3-2 3-2-3z" />
    </g>
    <g v-else-if="motif === 'diary'" stroke="var(--medal-light)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M35 64h26c-1.6 8.3-7 12.5-13 12.5S36.6 72.3 35 64Zm8 15h10m-3-17c0-5.8 4.1-9 9.5-9-.9 5.2-4.1 8.5-9.5 9Zm-3-1c0-4.4-3-6.3-7.5-6 1.3 4 3.8 6 7.5 6Z" />
      <path d="M39 68.5h8" stroke-opacity=".7" />
    </g>
    <g v-else>
      <path d="M49 51c2.4 7.2 10.9 11.1 10.9 19.5a11.9 11.9 0 1 1-23.8 0c0-4.9 2.8-8.3 6-11 .2 3 .9 4.5 2.4 5.7 3.9-4.3 4.7-8.5 4.5-14.2Z" fill="var(--medal-light)" />
      <path d="M51 67c.9 3.2 3.3 4.4 3.3 7.1a5.9 5.9 0 0 1-11.7.1c0-2 1.2-3.8 3-5-.1 2.1 1 2.8 1.3 3.1 2-1.2 3.6-3.3 4.1-5.3Z" fill="var(--medal-shade)" />
    </g>

    <g v-if="metal === 'silver' || metal === 'gold' || metal === 'diamond'" fill="none" stroke="var(--medal-light)" stroke-width="1.3" stroke-linecap="round">
      <path d="m21 67 2 2-2 2m54-4-2 2 2 2M42 96l6-2 6 2" />
      <path v-if="metal !== 'silver'" d="m22 75 4 1-1 4m49-5-4 1 1 4M24 61l2-4m46 4-2-4" />
    </g>
    <path v-if="metal === 'diamond'" d="m48 35 5 5-5 5-5-5zm29 42 6 2-4 5-2-3zm-62-23 4 5-4 4-4-4z" fill="var(--medal-light)" />
  </svg>
</template>

<style scoped>
.medal {
  --medal-light: #edf0f5;
  --medal-metal: #b6becc;
  --medal-face: #adb6c6;
  --medal-shade: #626c7c;
  --ribbon-light: #878fa0;
  --ribbon-dark: #4a5260;
  display: block;
  overflow: visible;
}

.medal[data-metal='locked'] { opacity: .76; }

.medal[data-metal='bronze'] {
  --medal-light: #ffe2b7;
  --medal-metal: #c7834d;
  --medal-face: #bd7548;
  --medal-shade: #713e29;
  --ribbon-light: #da8a68;
  --ribbon-dark: #803727;
}

.medal[data-metal='silver'] {
  --medal-light: #f3fbff;
  --medal-metal: #aabecb;
  --medal-face: #8cabc3;
  --medal-shade: #475b74;
  --ribbon-light: #8ab3cf;
  --ribbon-dark: #395c8b;
}

.medal[data-metal='gold'] {
  --medal-light: #fff3bb;
  --medal-metal: #e6b948;
  --medal-face: #cf9224;
  --medal-shade: #81540c;
  --ribbon-light: #e9b65b;
  --ribbon-dark: #986223;
}

.medal[data-metal='diamond'] {
  --medal-light: #e8ffff;
  --medal-metal: #81d8ed;
  --medal-face: #4faac6;
  --medal-shade: #344c83;
  --ribbon-light: #75c4e3;
  --ribbon-dark: #485797;
}
</style>
