import localforage from "localforage";
import { useOnline } from "@vueuse/core";

interface Todo {
  id: string;
  title: string;
  completed: boolean;
  created_at?: string;
  temp?: boolean;
}

interface PendingOperation {
  type: "CREATE" | "UPDATE" | "DELETE";
  data: any;
  timestamp: number;
}

const TODOS_KEY = "todos";
const PENDING_KEY = "pending_operations";

export const useTodos = () => {
  const todos = ref<Todo[]>([]);
  const isOnline = useOnline();
  const isSyncing = ref(false);
  const lastSyncTime = ref<Date | null>(null);

  // Initialize localforage
  const storage = localforage.createInstance({
    name: "TodoApp",
  });

  // Load todos from local storage
  const loadFromLocal = async () => {
    try {
      const localTodos = await storage.getItem<Todo[]>(TODOS_KEY);
      if (localTodos && Array.isArray(localTodos)) {
        todos.value = localTodos;
      }
    } catch (error) {
      console.error("Failed to load from local:", error);
      todos.value = [];
    }
  };

  // Save todos to local storage
  const saveToLocal = async () => {
    try {
      // Create a clean copy without any non-cloneable properties
      const cleanTodos = JSON.parse(JSON.stringify(todos.value));
      await storage.setItem(TODOS_KEY, cleanTodos);
    } catch (error) {
      console.error("Failed to save to local:", error);
    }
  };

  // Add to pending queue
  const addToPending = async (operation: PendingOperation) => {
    try {
      const pending =
        (await storage.getItem<PendingOperation[]>(PENDING_KEY)) || [];
      pending.push(operation);
      await storage.setItem(PENDING_KEY, pending);
    } catch (error) {
      console.error("Failed to add to pending:", error);
    }
  };

  // Fetch todos from server
  const fetchFromServer = async () => {
    try {
      const data = await $fetch<Todo[]>("/api/todos");
      todos.value = data || [];
      await saveToLocal();
      lastSyncTime.value = new Date();
    } catch (error) {
      console.error("Failed to fetch from server:", error);
    }
  };

  // Sync pending operations
  const syncPending = async () => {
    if (!isOnline.value || isSyncing.value) return;

    isSyncing.value = true;

    try {
      const pending =
        (await storage.getItem<PendingOperation[]>(PENDING_KEY)) || [];

      for (const operation of pending) {
        try {
          if (operation.type === "CREATE") {
            await $fetch("/api/todos", {
              method: "POST",
              body: {
                title: operation.data.title,
                completed: operation.data.completed,
              },
            });
          } else if (operation.type === "UPDATE") {
            await $fetch(`/api/todos/${operation.data.id}`, {
              method: "PUT",
              body: {
                title: operation.data.title,
                completed: operation.data.completed,
              },
            });
          } else if (operation.type === "DELETE") {
            await $fetch(`/api/todos/${operation.data.id}`, {
              method: "DELETE",
            });
          }
        } catch (error) {
          console.error("Sync failed for operation:", operation, error);
          isSyncing.value = false;
          return; // Stop syncing on first error
        }
      }

      // Clear pending queue and fetch fresh data
      await storage.setItem(PENDING_KEY, []);
      await fetchFromServer();
    } catch (error) {
      console.error("Failed to sync pending:", error);
    } finally {
      isSyncing.value = false;
    }
  };

  // Add todo
  const addTodo = async (title: string) => {
    const newTodo: Todo = {
      id: `temp_${Date.now()}`,
      title,
      completed: false,
      temp: true,
    };

    todos.value.unshift(newTodo);
    await saveToLocal();

    if (isOnline.value) {
      try {
        const serverTodo = await $fetch<Todo>("/api/todos", {
          method: "POST",
          body: { title, completed: false },
        });
        // Replace temp todo with server todo
        const index = todos.value.findIndex((t) => t.id === newTodo.id);
        if (index !== -1) {
          todos.value[index] = { ...serverTodo, temp: false };
          await saveToLocal();
        }
      } catch (error) {
        console.error("Failed to add todo to server:", error);
        // Add to pending queue
        await addToPending({
          type: "CREATE",
          data: { title, completed: false },
          timestamp: Date.now(),
        });
      }
    } else {
      await addToPending({
        type: "CREATE",
        data: { title, completed: false },
        timestamp: Date.now(),
      });
    }
  };

  // Update todo
  const updateTodo = async (id: string, updates: Partial<Todo>) => {
    const index = todos.value.findIndex((t) => t.id === id);
    if (index === -1) return;

    if (!todos.value[index]) return;

    todos.value[index] = { ...todos.value[index], ...updates };
    await saveToLocal();

    // Don't try to update temp items on server
    if (id.startsWith("temp_")) {
      await addToPending({
        type: "UPDATE",
        data: { id, ...updates },
        timestamp: Date.now(),
      });
      return;
    }

    if (isOnline.value) {
      try {
        await $fetch(`/api/todos/${id}`, {
          method: "PUT",
          body: {
            title: todos.value[index].title,
            completed: todos.value[index].completed,
          },
        });
      } catch (error) {
        console.error("Failed to update todo on server:", error);
        await addToPending({
          type: "UPDATE",
          data: {
            id,
            title: todos.value[index].title,
            completed: todos.value[index].completed,
          },
          timestamp: Date.now(),
        });
      }
    } else {
      await addToPending({
        type: "UPDATE",
        data: {
          id,
          title: todos.value[index].title,
          completed: todos.value[index].completed,
        },
        timestamp: Date.now(),
      });
    }
  };

  // Delete todo
  const deleteTodo = async (id: string) => {
    todos.value = todos.value.filter((t) => t.id !== id);
    await saveToLocal();

    // Don't try to delete temp items from server
    if (id.startsWith("temp_")) {
      // Remove from pending queue if it exists
      const pending =
        (await storage.getItem<PendingOperation[]>(PENDING_KEY)) || [];
      const filtered = pending.filter((op) => op.data.id !== id);
      await storage.setItem(PENDING_KEY, filtered);
      return;
    }

    if (isOnline.value) {
      try {
        await $fetch(`/api/todos/${id}`, {
          method: "DELETE",
        });
      } catch (error) {
        console.error("Failed to delete todo on server:", error);
        await addToPending({
          type: "DELETE",
          data: { id },
          timestamp: Date.now(),
        });
      }
    } else {
      await addToPending({
        type: "DELETE",
        data: { id },
        timestamp: Date.now(),
      });
    }
  };

  // Toggle todo completion
  const toggleTodo = async (id: string) => {
    const todo = todos.value.find((t) => t.id === id);
    if (todo) {
      await updateTodo(id, { completed: !todo.completed });
    }
  };

  // Initialize
  const init = async () => {
    await loadFromLocal();

    if (isOnline.value) {
      await syncPending();
      await fetchFromServer();
    }
  };

  // Watch for online status changes
  watch(isOnline, async (online) => {
    if (online) {
      await syncPending();
    }
  });

  return {
    todos: readonly(todos),
    isOnline: readonly(isOnline),
    isSyncing: readonly(isSyncing),
    lastSyncTime: readonly(lastSyncTime),
    init,
    addTodo,
    updateTodo,
    deleteTodo,
    toggleTodo,
    syncPending,
  };
};
