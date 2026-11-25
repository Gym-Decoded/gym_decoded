<script setup lang="ts">
import { computed, nextTick, reactive, ref, useTemplateRef } from 'vue'
import ellipsisUrl from '../../assets/icons/workout-card-ellipsis.svg'
import ShopSecondaryButton from '../../components/shop/ShopSecondaryButton.vue'
import ShopTextLink from '../../components/shop/ShopTextLink.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import ExerciseKindFields, { type CardioTypeValue, type ExerciseKindValue } from '../../components/workout/ExerciseKindFields.vue'
import { useSession } from '../../lib/session'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { anchoredPopupStyle } from '../../lib/popup'
import { createExercise, deleteExercise, getMuscleGroups, listMyExercises, updateExercise, type Exercise } from '../../lib/api/workouts'

const { userId } = useSession()
const exercises = useLoader(() => listMyExercises(userId.value!))
const groups = useLoader(getMuscleGroups)
void exercises.reload()
void groups.reload()

const form = reactive({
  id: null as number | null,
  name: '',
  muscle: '',
  kind: 'strength' as ExerciseKindValue,
  cardioType: 'other' as CardioTypeValue,
})
const error = ref<string | null>(null)
const busy = ref(false)

function edit(e: Exercise) {
  form.id = e.id
  form.name = e.name
  form.kind = e.kind === 'cardio' ? 'cardio' : 'strength'
  form.cardioType = e.cardio_type === 'walk_run' ? 'walk_run' : 'other'
  form.muscle = e.muscle_group
}

function reset() {
  form.id = null
  form.name = ''
  form.muscle = ''
  form.kind = 'strength'
  form.cardioType = 'other'
}

async function save() {
  error.value = null
  if (!form.name.trim() || form.name.length > 80 || !form.muscle) {
    error.value = form.kind === 'cardio' ? 'Zadej název (max. 80 znaků).' : 'Zadej název (max. 80 znaků) a partii.'
    return
  }
  busy.value = true
  const input = {
    name: form.name.trim(),
    muscle_group: form.muscle,
    kind: form.kind,
    cardio_type: form.kind === 'cardio' ? form.cardioType : null,
  }
  try {
    if (form.id) await updateExercise(form.id, input)
    else await createExercise({ ...input, equipment: null, description: null })
    reset()
    await exercises.reload()
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function toggleArchive(e: Exercise) {
  error.value = null
  try {
    await updateExercise(e.id, { archived_at: e.archived_at ? null : new Date().toISOString() })
    await exercises.reload()
  } catch (err) {
    error.value = errorMessage(err)
  }
}

const groupName = (code: string) => groups.data.value?.find((g) => g.code === code)?.name_cs ?? code

// Ellipsis menu per exercise ---------------------------------------------------
const menuFor = ref<Exercise | null>(null)
const menu = useTemplateRef<HTMLDialogElement>('menu')
const menuPopup = ref<Record<string, string>>({})

async function openMenu(e: Exercise, event: MouseEvent) {
  const trigger = event.currentTarget as HTMLElement
  menuFor.value = e
  await nextTick()
  menu.value?.showModal()
  const dialog = menu.value?.getBoundingClientRect()
  if (dialog) menuPopup.value = anchoredPopupStyle(trigger.getBoundingClientRect(), dialog)
}

function closeMenu(event?: MouseEvent) {
  if (event && event.target !== menu.value) return
  menu.value?.close()
  menuFor.value = null
  menuPopup.value = {}
}

function menuEdit() {
  const e = menuFor.value
  closeMenu()
  if (e) edit(e)
}

async function menuArchive() {
  const e = menuFor.value
  closeMenu()
  if (e) await toggleArchive(e)
}

// Rename ------------------------------------------------------------------------
const renaming = ref<Exercise | null>(null)
const renameOpen = computed({ get: () => renaming.value !== null, set: (v) => { if (!v) renaming.value = null } })
const renameText = ref('')
const renameBusy = ref(false)
const renameError = ref<string | null>(null)

function openRename() {
  const e = menuFor.value
  closeMenu()
  if (!e) return
  renameText.value = e.name
  renameError.value = null
  renaming.value = e
}

async function confirmRename() {
  const e = renaming.value
  const name = renameText.value.trim()
  if (!e) return
  if (name.length < 1 || name.length > 80) {
    renameError.value = 'Zadej název (max. 80 znaků).'
    return
  }
  renameBusy.value = true
  renameError.value = null
  try {
    await updateExercise(e.id, { name })
    renaming.value = null
    await exercises.reload()
  } catch (err) {
    renameError.value = errorMessage(err)
  } finally {
    renameBusy.value = false
  }
}

// Delete ------------------------------------------------------------------------
const deleting = ref<Exercise | null>(null)
const deleteOpen = computed({ get: () => deleting.value !== null, set: (v) => { if (!v) deleting.value = null } })
const deleteBusy = ref(false)
const deleteError = ref<string | null>(null)

function openDelete() {
  const e = menuFor.value
  closeMenu()
  if (!e) return
  deleteError.value = null
  deleting.value = e
}

async function confirmDelete() {
  const e = deleting.value
  if (!e) return
  deleteBusy.value = true
  deleteError.value = null
  try {
    await deleteExercise(e.id)
    if (form.id === e.id) reset()
    deleting.value = null
    await exercises.reload()
  } catch (err) {
    deleteError.value = errorMessage(err)
  } finally {
    deleteBusy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Moje cviky" back="/trenink" back-label="Tréninky" />
    <form class="card" novalidate @submit.prevent="save">
      <h2 class="text-body-md-semibold">{{ form.id ? 'Upravit cvik' : 'Nový vlastní cvik' }}</h2>
      <AppField v-model="form.name" label="Název" :maxlength="80" />
      <ExerciseKindFields v-model:kind="form.kind" v-model:cardio-type="form.cardioType" v-model:muscle="form.muscle" :groups="groups.data.value ?? []" />
      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      <div class="form-actions">
        <AppButton type="submit" :busy="busy">{{ form.id ? 'Uložit' : 'Přidat cvik' }}</AppButton>
        <AppButton v-if="form.id" variant="text" @click="reset">Zrušit úpravu</AppButton>
      </div>
      <p class="muted text-body-xs">Společný katalog cviků upravit nelze. Archivovaný cvik zmizí z výběru, historie zůstane.</p>
    </form>
    <PageState :loading="exercises.loading.value" :error="exercises.error.value" :empty="!exercises.data.value?.length" empty-title="Zatím žádné vlastní cviky" @retry="exercises.reload">
      <ul class="list-reset card exercise-list">
        <li v-for="e in exercises.data.value" :key="e.id" class="list-row">
          <span>
            <span class="text-body-sm-semibold">{{ e.name }}</span>
            <span class="muted text-body-xs"> · {{ e.kind === 'cardio' ? (e.cardio_type === 'walk_run' ? 'Kardio · chůze/běh' : 'Kardio') : groupName(e.muscle_group) }}<template v-if="e.archived_at"> · archivováno</template></span>
          </span>
          <button
            type="button"
            class="exercise-more"
            :aria-label="`Další možnosti cviku ${e.name}`"
            aria-haspopup="dialog"
            :aria-expanded="menuFor?.id === e.id"
            @click="openMenu(e, $event)"
          >
            <img :src="ellipsisUrl" width="14" alt="" />
          </button>
        </li>
      </ul>
    </PageState>

    <dialog
      ref="menu"
      :aria-label="`Možnosti cviku ${menuFor?.name ?? ''}`"
      class="exercise-menu"
      :style="menuPopup"
      @cancel.prevent="closeMenu()"
      @click="closeMenu"
    >
      <section v-if="menuFor" class="exercise-menu__body" @keydown.esc.prevent.stop="closeMenu()">
        <h2 class="text-body-md-semibold">{{ menuFor.name }}</h2>
        <ShopSecondaryButton label="Upravit" compact @click="menuEdit" />
        <ShopSecondaryButton label="Přejmenovat" compact @click="openRename" />
        <ShopSecondaryButton :label="menuFor.archived_at ? 'Obnovit' : 'Archivovat'" compact @click="menuArchive" />
        <button type="button" class="exercise-menu__delete text-body-md-semibold" @click="openDelete">Smazat</button>
        <ShopTextLink label="Zavřít" touch-target @click="closeMenu()" />
      </section>
    </dialog>

    <AppDialog v-model:open="renameOpen" title="Přejmenovat cvik">
      <form class="stack-sm" novalidate @submit.prevent="confirmRename">
        <AppField v-model="renameText" label="Název cviku" :maxlength="80" :error="renameError" />
      </form>
      <template #actions>
        <AppButton variant="secondary" :disabled="renameBusy" @click="renaming = null">Zrušit</AppButton>
        <AppButton :busy="renameBusy" @click="confirmRename">Přejmenovat</AppButton>
      </template>
    </AppDialog>

    <AppDialog
      v-model:open="deleteOpen"
      title="Smazat cvik?"
      :description="`Cvik „${deleting?.name ?? ''}“ zmizí z výběru i ze sestav a odpojí se jeho statistiky. Odehrané tréninky v historii zůstanou.`"
    >
      <p v-if="deleteError" class="danger-text text-body-sm" role="alert">{{ deleteError }}</p>
      <template #actions>
        <AppButton variant="secondary" :disabled="deleteBusy" @click="deleting = null">Zrušit</AppButton>
        <AppButton variant="danger" :busy="deleteBusy" @click="confirmDelete">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.exercise-list {
  padding-inline: var(--space-lg);
}

.exercise-more {
  display: grid;
  flex: 0 0 44px;
  place-items: center;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}

.exercise-more:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.exercise-menu {
  width: min(310px, calc(100% - 32px));
  max-width: none;
  padding: 0;
  overflow: visible;
  border: 0;
  border-radius: var(--radius-lg);
  background: transparent;
}

.exercise-menu::backdrop {
  background: rgb(0 0 0 / 12%);
}

.exercise-menu__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-xl);
  border: 1px solid var(--color-neutral-200);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
  box-shadow: 0 8px 12px rgb(20 36 59 / 16%);
}

.exercise-menu__delete {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: var(--color-state-danger-strong);
  color: var(--color-white);
  cursor: pointer;
}

.exercise-menu__delete:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
