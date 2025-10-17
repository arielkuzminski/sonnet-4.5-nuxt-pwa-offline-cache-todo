<template>
  <div class="min-h-screen bg-gray-100 py-8 px-4">
    <div class="max-w-2xl mx-auto">
      <!-- Header -->
      <div class="bg-white rounded-lg shadow-md p-6 mb-6">
        <h1 class="text-3xl font-bold text-gray-800 mb-2">Offline Todo App</h1>

        <!-- Status indicator -->
        <div class="flex items-center gap-2 text-sm">
          <div
            :class="[
              'w-3 h-3 rounded-full',
              isOnline ? 'bg-green-500' : 'bg-red-500',
            ]"
          ></div>
          <span :class="isOnline ? 'text-green-600' : 'text-red-600'">
            {{ isOnline ? "Online" : "Offline" }}
          </span>

          <span v-if="isSyncing" class="ml-4 text-blue-600"> Syncing... </span>

          <span v-if="lastSyncTime" class="ml-auto text-gray-500">
            Last sync: {{ formatTime(lastSyncTime) }}
          </span>
        </div>
      </div>

      <!-- Add todo form -->
      <div class="bg-white rounded-lg shadow-md p-6 mb-6">
        <form @submit.prevent="handleAddTodo" class="flex gap-2">
          <input
            v-model="newTodoTitle"
            type="text"
            placeholder="What needs to be done?"
            class="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
          <button
            type="submit"
            class="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition"
          >
            Add
          </button>
        </form>
      </div>

      <!-- Todos list -->
      <div class="bg-white rounded-lg shadow-md">
        <div v-if="todos.length === 0" class="p-8 text-center text-gray-500">
          No todos yet. Add one above!
        </div>

        <div v-else class="divide-y divide-gray-200">
          <div
            v-for="todo in todos"
            :key="todo.id"
            class="p-4 flex items-center gap-3 hover:bg-gray-50 transition"
          >
            <!-- Checkbox -->
            <input
              type="checkbox"
              :checked="todo.completed"
              @change="toggleTodo(todo.id)"
              class="w-5 h-5 text-blue-500 rounded focus:ring-2 focus:ring-blue-500"
            />

            <!-- Title -->
            <span
              :class="[
                'flex-1 text-lg',
                todo.completed ? 'line-through text-gray-400' : 'text-gray-800',
              ]"
            >
              {{ todo.title }}
            </span>

            <!-- Temp indicator -->
            <span
              v-if="todo.temp"
              class="text-xs px-2 py-1 bg-yellow-100 text-yellow-700 rounded"
            >
              Pending sync
            </span>

            <!-- Delete button -->
            <button
              @click="deleteTodo(todo.id)"
              class="px-3 py-1 text-red-500 hover:bg-red-50 rounded transition"
            >
              Delete
            </button>
          </div>
        </div>
      </div>

      <!-- Manual sync button (useful for testing) -->
      <div class="mt-6 text-center">
        <button
          @click="syncPending"
          :disabled="!isOnline || isSyncing"
          class="px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {{ isSyncing ? "Syncing..." : "Manual Sync" }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const {
  todos,
  isOnline,
  isSyncing,
  lastSyncTime,
  init,
  addTodo,
  toggleTodo,
  deleteTodo,
  syncPending,
} = useTodos();

const newTodoTitle = ref("");

const handleAddTodo = async () => {
  if (newTodoTitle.value.trim()) {
    await addTodo(newTodoTitle.value.trim());
    newTodoTitle.value = "";
  }
};

const formatTime = (date: Date) => {
  return date.toLocaleTimeString();
};

// Initialize on mount
onMounted(() => {
  init();
});
</script>
