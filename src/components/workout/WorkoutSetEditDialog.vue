<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import AppButton from '../app/AppButton.vue'
import AppDialog from '../app/AppDialog.vue'
import AppField from '../app/AppField.vue'
import { deleteSet, updateSet, type SessionSet } from '../../lib/api/workouts'
import { errorMessage } from '../../lib/errors'
import { parseDecimal } from '../../lib/format'

defineProps<{ allowDelete?: boolean }>()

const editing = defineModel<SessionSet | null>({ required: true })
const busy = defineModel<boolean>('busy', { required: true })
const emit = defineEmits<{ changed: [set: SessionSet | null] }>()

const formId = useId()
const load = ref('')
const reps = ref('')
const error = ref<string | null>(null)
const open = computed({
  get: () => editing.value !== null,
  set: (value) => { if (!value) editing.value = null },
})

watch(editing, (set) => {
  if (!set) return
  load.value = String(set.load_kg).replace('.', ',')
  reps.value = String(set.reps)
  error.value = null
}, { immediate: true })

async function changeSet(action: () => Promise<SessionSet | null>) {
  busy.value = true
  error.value = null
  try {
    const set = await action()
    editing.value = null
    emit('changed', set)
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function save() {
  const set = editing.value
  if (!set || busy.value) return
  const loadKg = parseDecimal(load.value)
  const repetitions = parseDecimal(reps.value)
  if (loadKg == null || loadKg < 0 || loadKg > 1000) {
    error.value = 'Zátěž musí být 0–1000 kg.'
    return
  }
  if (repetitions == null || !Number.isInteger(repetitions) || repetitions < 0 || repetitions > 200) {
    error.value = 'Zadej počet opakování (celé číslo 0–200).'
    return
  }
  await changeSet(() => updateSet(set.id, loadKg, repetitions))
}

async function remove() {
  const set = editing.value
  if (!set || busy.value) return
  await changeSet(async () => {
    await deleteSet(set.id)
    return null
  })
}
</script>

<template>
  <AppDialog v-model:open="open" title="Opravit sérii">
    <form :id="formId" class="stack-sm" @submit.prevent="save">
      <AppField v-model="load" label="Zátěž" inputmode="decimal" suffix="kg" :disabled="busy" />
      <AppField v-model="reps" label="Opakování" inputmode="numeric" :disabled="busy" />
      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
    </form>
    <template #actions>
      <AppButton v-if="allowDelete" variant="secondary" :disabled="busy" @click="remove">Smazat sérii</AppButton>
      <AppButton v-else variant="secondary" :disabled="busy" @click="open = false">Zrušit</AppButton>
      <AppButton type="submit" :form="formId" :busy="busy">Uložit</AppButton>
    </template>
  </AppDialog>
</template>
