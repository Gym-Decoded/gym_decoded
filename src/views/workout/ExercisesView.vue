<script setup lang="ts">
import { reactive, ref, useTemplateRef } from 'vue'
import ellipsisUrl from '../../assets/icons/workout-card-ellipsis.svg'
import AppActionMenu, { type ActionMenuItem } from '../../components/app/AppActionMenu.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import ExerciseKindFields, { type CardioTypeValue, type ExerciseKindValue } from '../../components/workout/ExerciseKindFields.vue'
import WorkoutMuscleIcon from '../../components/workout/WorkoutMuscleIcon.vue'
import { useSession } from '../../lib/session'
import { useAction, useLoader, useTargetDialog } from '../../lib/mutation'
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

const formError = ref<string | null>(null)
const save = useAction(async () => {
  const input = {
    name: form.name.trim(),
    muscle_group: form.muscle,
    kind: form.kind,
    cardio_type: form.kind === 'cardio' ? form.cardioType : null,
  }
  if (form.id) await updateExercise(form.id, input)
  else await createExercise({ ...input, equipment: null, description: null })
  reset()
  await exercises.reload()
})

function submit() {
  formError.value = !form.name.trim() || form.name.length > 80 || !form.muscle
    ? form.kind === 'cardio' ? 'Zadej název (max. 80 znaků).' : 'Zadej název (max. 80 znaků) a partii.'
    : null
  if (!formError.value) void save.run()
}

const toggleArchive = useAction(async (e: Exercise) => {
  await updateExercise(e.id, { archived_at: e.archived_at ? null : new Date().toISOString() })
  await exercises.reload()
})

const groupName = (code: string) => groups.data.value?.find((g) => g.code === code)?.name_cs ?? code

// Ellipsis menu per exercise ---------------------------------------------------
type MenuAction = 'edit' | 'rename' | 'archive' | 'delete'
const menu = useTemplateRef('menu')
const menuFor = ref<Exercise | null>(null)
const menuItems = (e: Exercise): ActionMenuItem<MenuAction>[] => [
  { id: 'edit', label: 'Upravit' },
  { id: 'rename', label: 'Přejmenovat' },
  { id: 'archive', label: e.archived_at ? 'Obnovit' : 'Archivovat' },
  { id: 'delete', label: 'Smazat', danger: true },
]

function openMenu(e: Exercise, event: MouseEvent) {
  menuFor.value = e
  void menu.value?.show(event.currentTarget as HTMLElement)
}

function onMenuSelect(action: MenuAction) {
  const e = menuFor.value
  if (!e) return
  if (action === 'edit') edit(e)
  else if (action === 'rename') openRename(e)
  else if (action === 'archive') void toggleArchive.run(e)
  else remove.show(e)
}

// Rename and delete ---------------------------------------------------------------
const renameText = ref('')
const rename = useTargetDialog(async (e: Exercise, name: string) => {
  await updateExercise(e.id, { name })
  await exercises.reload()
})

function openRename(e: Exercise) {
  renameText.value = e.name
  rename.show(e)
}

function confirmRename() {
  const name = renameText.value.trim()
  if (name.length < 1 || name.length > 80) rename.error.value = 'Zadej název (max. 80 znaků).'
  else void rename.confirm(name)
}

const remove = useTargetDialog(async (e: Exercise) => {
  await deleteExercise(e.id)
  if (form.id === e.id) reset()
  await exercises.reload()
})
</script>

<template>
  <div class="stack">
    <PageHeader title="Moje cviky" back="/trenink" back-label="Tréninky" />
    <div class="exercise-layout">
      <form class="card exercise-form" novalidate @submit.prevent="submit">
        <h2 class="text-body-md-semibold">{{ form.id ? 'Upravit cvik' : 'Nový vlastní cvik' }}</h2>
        <AppField v-model="form.name" label="Název" :maxlength="80" />
        <ExerciseKindFields v-model:kind="form.kind" v-model:cardio-type="form.cardioType" v-model:muscle="form.muscle" :groups="groups.data.value ?? []" />
        <p v-if="formError || save.error.value || toggleArchive.error.value" class="danger-text text-body-sm" role="alert">{{ formError || save.error.value || toggleArchive.error.value }}</p>
        <div class="form-actions">
          <AppButton type="submit" :busy="save.busy.value">{{ form.id ? 'Uložit' : 'Přidat cvik' }}</AppButton>
          <AppButton v-if="form.id" variant="text" @click="reset">Zrušit úpravu</AppButton>
        </div>
        <p class="muted text-body-xs">Společný katalog cviků upravit nelze. Archivovaný cvik zmizí z výběru, historie zůstane.</p>
      </form>
      <PageState :loading="exercises.loading.value" :error="exercises.error.value" :empty="!exercises.data.value?.length" empty-title="Zatím žádné vlastní cviky" @retry="exercises.reload">
        <ul class="list-reset card exercise-list">
          <li v-for="e in exercises.data.value" :key="e.id" class="list-row">
            <WorkoutMuscleIcon :muscle-group="e.muscle_group" />
            <span class="exercise-list__name">
              <span class="text-body-sm-semibold">{{ e.name }}</span>
              <span class="muted text-body-xs">{{ e.kind === 'cardio' ? (e.cardio_type === 'walk_run' ? 'Kardio · chůze/běh' : 'Kardio') : groupName(e.muscle_group) }}<template v-if="e.archived_at"> · archivováno</template></span>
            </span>
            <button
              type="button"
              class="exercise-more"
              :aria-label="`Další možnosti cviku ${e.name}`"
              aria-haspopup="dialog"
              :aria-expanded="menuFor?.id === e.id"
              @click="openMenu(e, $event)"
            >
              <img class="theme-icon" :src="ellipsisUrl" width="14" alt="" />
            </button>
          </li>
        </ul>
      </PageState>
    </div>

    <AppActionMenu
      ref="menu"
      :label="`Možnosti cviku ${menuFor?.name ?? ''}`"
      :title="menuFor?.name ?? ''"
      :items="menuFor ? menuItems(menuFor) : []"
      @select="onMenuSelect"
      @close="menuFor = null"
    />

    <AppDialog v-model:open="rename.open.value" title="Přejmenovat cvik">
      <form class="stack-sm" novalidate @submit.prevent="confirmRename">
        <AppField v-model="renameText" label="Název cviku" :maxlength="80" :error="rename.error.value" />
      </form>
      <template #actions>
        <AppButton variant="secondary" :disabled="rename.busy.value" @click="rename.open.value = false">Zrušit</AppButton>
        <AppButton :busy="rename.busy.value" @click="confirmRename">Přejmenovat</AppButton>
      </template>
    </AppDialog>

    <AppDialog
      v-model:open="remove.open.value"
      title="Smazat cvik?"
      :description="`Cvik „${remove.target.value?.name ?? ''}“ zmizí z výběru i ze sestav a odpojí se jeho statistiky. Odehrané tréninky v historii zůstanou.`"
    >
      <p v-if="remove.error.value" class="danger-text text-body-sm" role="alert">{{ remove.error.value }}</p>
      <template #actions>
        <AppButton variant="secondary" :disabled="remove.busy.value" @click="remove.open.value = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="remove.busy.value" @click="remove.confirm()">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.exercise-layout {
  display: grid;
  align-items: start;
  gap: var(--space-lg);
}

.exercise-form {
  gap: var(--space-lg);
}

.exercise-list {
  gap: 0;
  padding-block: 0;
  padding-inline: var(--space-lg);
}

.exercise-list__name {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: var(--space-sm);
  overflow-wrap: anywhere;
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

.exercise-more:hover {
  background: var(--color-neutral-100);
}

@media (width >= 760px) {
  .exercise-layout {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
