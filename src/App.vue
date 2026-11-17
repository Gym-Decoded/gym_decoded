<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { supabase } from './utils/supabase'

interface Todo {
  id: number
  name: string
}

const todos = ref<Todo[]>([])

async function getTodos() {
  const { data } = await supabase.from('todos').select()
  todos.value = data ?? []
}

onMounted(() => {
  getTodos()
})
</script>

<template>
  <main>
    <ul>
      <li v-for="todo in todos" :key="todo.id">{{ todo.name }}</li>
    </ul>
  </main>
</template>
