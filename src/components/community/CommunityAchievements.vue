<script setup lang="ts">
import { computed, useId, watch } from 'vue'
import PageState from '../app/PageState.vue'
import AppIcon from '../base/AppIcon.vue'
import { getMyAchievements } from '../../lib/api/social'
import { useLoader } from '../../lib/mutation'
import { useSession } from '../../lib/session'
import { ACHIEVEMENTS, MEDAL_TIERS } from './achievements'
import CommunityMedal from './CommunityMedal.vue'

const titleId = useId()
const { userId } = useSession()
const progress = useLoader(async () => userId.value ? getMyAchievements() : [])
watch(userId, () => {
  progress.data.value = null
  void progress.reload()
}, { immediate: true })

const medals = computed(() => {
  const rows = new Map(progress.data.value?.map((row) => [row.achievement_id, row]))
  return ACHIEVEMENTS.flatMap((medal) => {
    const row = rows.get(medal.id)
    if (!row) return []
    return [{
      ...medal,
      progress: row.progress,
      milestones: row.milestones,
      tier: row.tier,
      earned: MEDAL_TIERS[row.tier - 1],
      next: MEDAL_TIERS[row.tier],
    }]
  })
})
const earnedMilestones = computed(() => medals.value.reduce((sum, medal) => sum + medal.tier, 0))
</script>

<template>
  <section class="stack" :aria-labelledby="titleId">
    <header class="achievements__summary">
      <div class="stack-sm">
        <h2 :id="titleId" class="text-body-lg-semibold">Moje medaile</h2>
        <p class="muted text-body-sm">Každá medaile může vyrůst od bronzu až po diamant.</p>
      </div>
      <span v-if="medals.length" class="achievements__total text-body-sm">
        <strong>{{ earnedMilestones }} / {{ medals.length * MEDAL_TIERS.length }}</strong> milníků
      </span>
    </header>
    <PageState :loading="progress.loading.value" :error="progress.error.value" loading-text="Načítám medaile…" @retry="progress.reload">
      <ul class="achievements__grid list-reset">
        <li
          v-for="medal in medals"
          :key="medal.id"
          class="achievement"
          :data-metal="medal.earned?.metal ?? 'locked'"
          :aria-labelledby="titleId + '-' + medal.id"
        >
          <div class="achievement__display">
            <CommunityMedal class="achievement__art" :motif="medal.id" :metal="medal.earned?.metal ?? 'locked'" />
            <div class="achievement__identity">
              <span class="achievement__rank text-body-xs">{{ medal.earned?.label ?? 'Zatím nezískaná' }}</span>
              <h3 :id="titleId + '-' + medal.id" class="text-body-md-semibold">{{ medal.name }}</h3>
              <p class="muted text-body-sm">{{ medal.description }}</p>
            </div>
          </div>

          <div class="achievement__progress">
            <template v-if="medal.next">
              <div class="achievement__progress-label text-body-xs">
                <span>Další stupeň · <strong>{{ medal.next.label }}</strong></span>
                <span>{{ medal.progress }} / {{ medal.milestones[medal.tier] }}</span>
              </div>
              <progress
                :value="medal.progress"
                :max="medal.milestones[medal.tier]"
                :aria-label="`${medal.name} – postup na stupeň ${medal.next.label}`"
              />
            </template>
            <p v-else class="achievement__complete text-body-xs">
              <AppIcon name="check-sm" :width="14" /> Nejvyšší stupeň dosažen ({{ medal.progress }})
            </p>
          </div>

          <ol class="achievement__steps list-reset" aria-label="Stupně medaile">
            <li
              v-for="(step, index) in MEDAL_TIERS"
              :key="step.metal"
              class="achievement__step text-body-xs"
              :class="{ 'achievement__step--earned': step.value <= medal.tier }"
              :data-step="step.metal"
              :aria-current="step.value === medal.tier ? 'step' : undefined"
            >
              <span class="achievement__dot">
                {{ medal.milestones[index] }}
                <span v-if="step.value <= medal.tier" class="achievement__check">
                  <AppIcon name="check-sm" :width="8" />
                  <span class="visually-hidden"> splněno</span>
                </span>
              </span>
              {{ step.label }}
            </li>
          </ol>
        </li>
      </ul>
    </PageState>
  </section>
</template>

<style scoped>
.achievements__summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-md);
}

.achievements__total {
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-full);
  background: var(--color-neutral-100);
  padding: 6px var(--space-md);
  white-space: nowrap;
}

.achievements__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 218px), 1fr));
  gap: var(--space-md);
}

.achievement {
  --metal-glow: #8998ad;
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  min-width: 0;
  padding: var(--space-md);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.achievement[data-metal='bronze'] { --metal-glow: #ce885b; }
.achievement[data-metal='silver'] { --metal-glow: #7d9bb8; }
.achievement[data-metal='gold'] { --metal-glow: #d7a232; }
.achievement[data-metal='diamond'] { --metal-glow: #57aeca; }

.achievement__display {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: var(--space-sm);
  border-radius: var(--radius-md);
  padding: var(--space-md) var(--space-sm);
  background:
    radial-gradient(ellipse at 50% 30%, color-mix(in srgb, var(--metal-glow) 24%, transparent), transparent 70%),
    color-mix(in srgb, var(--metal-glow) 6%, var(--color-surface));
  text-align: center;
}

.achievement__art {
  width: 96px;
  filter: drop-shadow(0 6px 6px rgb(22 28 40 / 22%));
}

.achievement__identity {
  display: grid;
  justify-items: center;
  gap: var(--space-xs);
}

.achievement__rank {
  display: inline-flex;
  padding: 2px var(--space-sm);
  border-radius: var(--radius-full);
  border: 1px solid color-mix(in srgb, var(--metal-glow) 38%, var(--color-divider));
  background: color-mix(in srgb, var(--metal-glow) 13%, var(--color-surface));
  color: var(--color-black-800);
  font-weight: 600;
}

.achievement__progress {
  display: grid;
  align-content: center;
  gap: var(--space-sm);
  min-height: 34px;
  margin-block-start: auto;
  font-variant-numeric: tabular-nums;
}

.achievement__progress-label {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 2px var(--space-sm);
}

.achievement__progress progress {
  appearance: none;
  width: 100%;
  height: 6px;
  overflow: hidden;
  border: 0;
  border-radius: var(--radius-full);
  background: var(--color-neutral-200);
}

.achievement__progress progress::-webkit-progress-bar { background: var(--color-neutral-200); }
.achievement__progress progress::-webkit-progress-value { background: var(--color-primary-main); }
.achievement__progress progress::-moz-progress-bar { background: var(--color-primary-main); }

.achievement__complete {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  font-weight: 600;
}

.achievement__steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-top: 1px solid var(--color-divider);
  padding-block-start: var(--space-md);
}

.achievement__step {
  display: grid;
  justify-items: center;
  gap: var(--space-xs);
  text-align: center;
}

.achievement__step[data-step='bronze'] { --step-metal: #ce885b; }
.achievement__step[data-step='silver'] { --step-metal: #8ba9c0; }
.achievement__step[data-step='gold'] { --step-metal: #ddad3a; }
.achievement__step[data-step='diamond'] { --step-metal: #67b9d1; }

.achievement__dot {
  position: relative;
  display: grid;
  place-items: center;
  width: 28px;
  aspect-ratio: 1;
  border: 1px solid var(--color-divider);
  border-radius: 50%;
  background: var(--color-neutral-100);
  line-height: 1;
}

.achievement__step--earned .achievement__dot {
  border-color: var(--step-metal);
  background: color-mix(in srgb, var(--step-metal) 30%, var(--color-surface));
}

.achievement__check {
  position: absolute;
  inset: -5px -5px auto auto;
  display: grid;
  place-items: center;
  width: 13px;
  height: 13px;
  border: 1px solid var(--step-metal);
  border-radius: 50%;
  background: var(--color-surface);
}

@media (width < 480px) {
  .achievement__display {
    grid-template-columns: 72px minmax(0, 1fr);
    align-items: center;
    justify-items: start;
    gap: var(--space-md);
    padding: var(--space-md);
    text-align: start;
  }

  .achievement__art { width: 72px; }
  .achievement__identity { justify-items: start; }
}

@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .achievement__art { transition: transform 160ms ease-out; }
  .achievement:hover .achievement__art { transform: translateY(-3px); }
}
</style>
