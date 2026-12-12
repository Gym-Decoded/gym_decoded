<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppButton from '../app/AppButton.vue'
import AppDialog from '../app/AppDialog.vue'
import AppField from '../app/AppField.vue'
import WorkoutPhotoCamera from './WorkoutPhotoCamera.vue'
import { getWorkoutPostStatus, publishWorkoutPost } from '../../lib/api/workout-posts'
import type { SessionPayload } from '../../lib/api/workouts'
import { formatDate } from '../../lib/dates'
import { useAction, useLoader } from '../../lib/mutation'
import { showNotification } from '../../lib/notifications'
import { useSession } from '../../lib/session'
import { createWorkoutShareCard, prepareWorkoutPhoto, workoutShareMetrics, workoutShareStats } from '../../lib/workout-share'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ session: SessionPayload; variant?: 'primary' | 'secondary'; compact?: boolean }>()
const router = useRouter()
const { userId } = useSession()
const open = ref(false)
const cameraOpen = ref(false)
const caption = ref('')
const photo = ref<Blob | null>(null)
const photoUrl = ref<string | null>(null)
const photoBusy = ref(false)
const photoError = ref('')
const card = ref<File | null>(null)
const cardUrl = ref<string | null>(null)
const cardError = ref('')
const shareError = ref('')
const publishId = ref<number | null>(null)
const picker = useTemplateRef('picker')
const cameraButton = useTemplateRef('cameraButton')

const date = computed(() => formatDate(props.session.performed_on))
const metrics = computed(() => workoutShareMetrics(workoutShareStats(props.session)))
const summary = computed(() => [
  props.session.name,
  ...metrics.value.map(({ label, value }) => `${label}  ${value}`),
  'Gym Decoded',
].join('\n'))
const supportsNativeShare = computed(() => !!card.value && !!navigator.share
  && (navigator.canShare?.({ files: [card.value] }) ?? false))

const status = useLoader(() => getWorkoutPostStatus(props.session.id))
const published = computed(() => publishId.value ?? status.data.value?.post_id)
const remaining = computed(() => status.data.value?.remaining)
const publish = useAction(async () => {
  const sessionId = props.session.id
  const origin = router.currentRoute.value
  const id = await publishWorkoutPost(sessionId, caption.value, photo.value)
  if (props.session.id !== sessionId || router.currentRoute.value !== origin) return
  publishId.value = id
  open.value = false
  await nextTick()
  await router.push({ name: 'community' })
  showNotification({ tone: 'success', title: 'Trénink je ve feedu' })
}, 'Trénink se nepodařilo zveřejnit. Zkus to znovu.')

watch(() => props.session.id, () => {
  open.value = false
  status.data.value = null
  publishId.value = null
  caption.value = ''
  photo.value = null
  photoError.value = ''
})

watch(open, (value) => {
  if (!value) {
    cameraOpen.value = false
    return
  }
  publishId.value = null
  shareError.value = ''
  publish.error.value = null
  void status.reload()
})

watch(photo, (value, _, onCleanup) => {
  const url = value ? URL.createObjectURL(value) : null
  photoUrl.value = url
  if (url) onCleanup(() => URL.revokeObjectURL(url))
})

watch([open, photoUrl, metrics, date, () => props.session.name], async ([visible, image, stats, day, name], _, onCleanup) => {
  let current = true
  card.value = null
  cardUrl.value = null
  cardError.value = ''
  onCleanup(() => { current = false })
  if (!visible) return
  try {
    const generated = await createWorkoutShareCard(name, day, stats, image)
    if (!current) return
    const url = URL.createObjectURL(generated)
    card.value = generated
    cardUrl.value = url
    onCleanup(() => URL.revokeObjectURL(url))
  } catch {
    if (current) cardError.value = 'Obrázek se nepodařilo vytvořit. Zkus sdílení otevřít znovu.'
  }
})

async function selectPhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const source = input.files?.[0]
  input.value = ''
  if (!source) return
  const sessionId = props.session.id
  photoBusy.value = true
  photoError.value = ''
  try {
    const prepared = await prepareWorkoutPhoto(source)
    if (props.session.id === sessionId) photo.value = prepared
  } catch {
    if (props.session.id === sessionId) photoError.value = 'Fotku se nepodařilo zpracovat. Zkus vybrat jinou.'
  } finally {
    photoBusy.value = false
  }
}

async function closeCamera(captured?: Blob) {
  if (!open.value) return
  if (captured) {
    photo.value = captured
    photoError.value = ''
  }
  cameraOpen.value = false
  await nextTick()
  cameraButton.value?.$el.focus()
}

async function share() {
  if (!card.value) return
  shareError.value = ''
  try {
    await navigator.share({ files: [card.value] })
  } catch (error) {
    if (!(error instanceof Error && error.name === 'AbortError')) {
      shareError.value = 'Sdílení se nepodařilo. Obrázek můžeš stáhnout.'
    }
  }
}
</script>

<template>
  <AppButton v-bind="$attrs" :variant="variant" :aria-label="compact ? 'Sdílet trénink' : undefined" @click="open = true">{{ compact ? 'Sdílet' : 'Sdílet trénink' }}</AppButton>
  <AppDialog v-model:open="open" :title="cameraOpen ? 'Vyfotit trénink' : 'Sdílet trénink'" :size="cameraOpen ? 'md' : 'sm'">
    <WorkoutPhotoCamera v-if="open && cameraOpen" @capture="closeCamera" @cancel="closeCamera()" />
    <div v-else class="stack">
      <div class="workout-share__preview">
        <img v-if="cardUrl" :src="cardUrl" :alt="summary" width="1080" height="1350" />
        <div v-else class="workout-share__placeholder stack-sm">
          <strong>{{ session.name }}</strong>
          <p v-for="metric in metrics" :key="metric.label" class="text-body-xs">{{ metric.label }} · {{ metric.value }}</p>
        </div>
      </div>
      <section class="stack-sm" aria-label="Fotka z tréninku">
        <input ref="picker" type="file" accept="image/*" hidden @change="selectPhoto" />
        <AppButton ref="cameraButton" variant="secondary" block :disabled="publish.busy.value || photoBusy" @click="cameraOpen = true">Vyfotit</AppButton>
        <AppButton variant="secondary" block :busy="photoBusy" :disabled="publish.busy.value" @click="picker?.click()">{{ photo ? 'Změnit fotku' : 'Vybrat fotku' }}</AppButton>
        <AppButton v-if="photo" variant="text" block :disabled="publish.busy.value || photoBusy" @click="photo = null; photoError = ''">Odebrat fotku</AppButton>
        <p v-if="photoError" class="danger-text text-body-xs" role="alert">{{ photoError }}</p>
      </section>

      <section class="stack-sm" aria-label="Sdílení na sociální sítě">
        <AppButton v-if="supportsNativeShare" variant="secondary" block :disabled="photoBusy" @click="share">Sdílet do aplikací</AppButton>
        <a v-if="cardUrl" :href="cardUrl" :download="card?.name" class="workout-share__link text-body-sm-semibold">Stáhnout obrázek</a>
        <template v-if="!supportsNativeShare">
          <a class="workout-share__link text-body-sm-semibold" :href="`https://wa.me/?text=${encodeURIComponent(summary)}`" target="_blank" rel="noopener noreferrer">WhatsApp · text</a>
          <a class="workout-share__link text-body-sm-semibold" :href="`https://x.com/intent/tweet?text=${encodeURIComponent(summary)}`" target="_blank" rel="noopener noreferrer">X · text</a>
        </template>
        <p v-if="cardError || shareError" class="danger-text text-body-xs" role="alert">{{ cardError || shareError }}</p>
      </section>

      <section class="workout-share__community stack-sm" aria-label="Zveřejnění v komunitě">
        <template v-if="published">
          <p class="text-body-sm" role="status">Trénink je zveřejněný na tvém profilu a ve feedu přátel.</p>
          <AppButton v-if="userId" variant="secondary" block :to="{ name: 'community-profile', params: { id: userId } }">Můj profil</AppButton>
        </template>
        <template v-else>
          <AppField v-model="caption" label="Popisek pro přátele" placeholder="Jak se ti trénovalo?" :maxlength="500" :disabled="publish.busy.value" multiline />
          <p class="muted text-body-xs">
            Příspěvek uvidí přátelé na tvém profilu a ve feedu. Můžeš zveřejnit dva tréninky denně.
          </p>
          <p v-if="remaining === 0" class="muted text-body-sm">Dnešní limit už je vyčerpaný.</p>
          <p v-if="publish.error.value" class="danger-text text-body-xs" role="alert">{{ publish.error.value }}</p>
          <AppButton block :busy="publish.busy.value" :disabled="photoBusy || status.loading.value || remaining === 0" @click="publish.run()">Zveřejnit pro přátele</AppButton>
        </template>
      </section>
    </div>
  </AppDialog>
</template>

<style scoped>
.workout-share__preview {
  width: 100%;
  max-width: 200px;
  align-self: center;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: #1c3f6d;
  color: #fff;
}

.workout-share__preview img {
  display: block;
  width: 100%;
  height: auto;
}

.workout-share__placeholder {
  aspect-ratio: 4 / 5;
  justify-content: center;
  padding: var(--space-lg);
  overflow-wrap: anywhere;
}

.workout-share__link {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 8px var(--space-md);
  border: 1px solid var(--color-neutral-main);
  border-radius: var(--radius-md);
  background: var(--color-white);
  color: var(--color-black-800);
  text-decoration: none;
}

.workout-share__link:hover {
  background: var(--color-neutral-100);
}

.workout-share__community {
  padding-top: var(--space-md);
  border-top: 1px solid var(--color-divider);
}
</style>
