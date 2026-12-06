<template>
  <div>
    <!-- 周视图：宽屏 7 列；手机竖排成 7 天议程（7 列在 390px 下每列只有 ~45px，读不了） -->
    <div class="grid grid-cols-1 sm:grid-cols-7 gap-1">
      <div
        v-for="day in weekDays"
        :key="day.dateStr"
        class="border border-base-300 rounded-lg min-h-0 sm:min-h-[300px] transition-colors"
        :class="{
          'bg-primary/5': day.isToday,
          'ring-2 ring-inset ring-primary bg-primary/10': dragOverDate === day.dateStr,
        }"
        @dragover.prevent="dragOverDate = day.dateStr"
        @dragleave="clearDragOver(day.dateStr)"
        @drop.prevent="onDrop(day.dateStr)"
      >
        <!-- 日期头：手机上横排一行（周X + 日期 + 条数），宽屏仍居中竖排 -->
        <div
          class="flex sm:flex-col items-center sm:justify-center gap-2 sm:gap-0 px-3 sm:px-0 py-2 border-b border-base-300 cursor-pointer hover:bg-base-200"
          :class="{ 'bg-primary/10': day.isToday }"
          @click="$emit('add-todo', day.dateStr)"
        >
          <div class="text-xs text-base-content/60 whitespace-nowrap">周{{ day.weekName }}</div>
          <div
            class="text-base sm:text-lg font-bold w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center sm:mx-auto rounded-full shrink-0"
            :class="{ 'bg-primary text-primary-content': day.isToday }"
          >
            {{ day.dayNum }}
          </div>
          <div class="ml-auto sm:hidden text-xs text-base-content/40 whitespace-nowrap">{{ day.todos.length }} 项</div>
        </div>

        <!-- 任务列表 -->
        <div class="p-1 flex flex-col gap-1">
          <div
            v-for="todo in day.todos"
            :key="todo.id"
            class="calendar-chip text-xs px-1.5 py-1 rounded cursor-grab active:cursor-grabbing hover:opacity-80 flex items-center gap-1"
            :class="[getPriorityClass(todo.priority), { 'opacity-40': draggingId === todo.id }]"
            draggable="true"
            @dragstart="onDragStart($event, todo.id)"
            @dragend="onDragEnd"
            @click.stop="onTodoClick(todo)"
            @contextmenu.prevent.stop="onTodoContextMenu($event, todo)"
            @touchstart="longPress.start($event, todo)"
            @touchmove="longPress.move($event)"
            @touchend="longPress.end()"
            @touchcancel="longPress.end()"
          >
            <span :class="{ 'line-through': todo.completed }" class="truncate">
              {{ todo.title }}
            </span>
          </div>
          <div
            v-if="day.todos.length === 0"
            class="text-xs text-base-content/30 text-center py-3 sm:py-4"
          >
            点击添加
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Todo } from '../../stores/todo'
import { useLongPress } from '../../composables/useLongPress'

const props = defineProps<{
  currentDate: Date
  todos: Todo[]
}>()

const emit = defineEmits<{
  (e: 'select-date', dateStr: string): void
  (e: 'add-todo', dateStr: string): void
  (e: 'toggle-todo', id: string): void
  (e: 'move-todo', todoId: string, dateStr: string): void
  (e: 'todo-menu', payload: { todo: Todo; x: number; y: number }): void
}>()

// 触屏长按 = 右键：Safari 长按不派发 contextmenu，只能自己数秒
const longPress = useLongPress<Todo>((todo, point) => {
  emit('todo-menu', { todo, x: point.x, y: point.y })
})

function onTodoClick(todo: Todo) {
  if (longPress.shouldIgnoreClick()) return
  emit('toggle-todo', todo.id)
}

function onTodoContextMenu(e: MouseEvent, todo: Todo) {
  emit('todo-menu', { todo, x: e.clientX, y: e.clientY })
}

// 拖拽改期：任务条目可拖动，日列（含日期头与空白区）为放置目标（桌面端 HTML5 DnD）
const draggingId = ref<string | null>(null)
const dragOverDate = ref('')

function onDragStart(e: DragEvent, todoId: string) {
  draggingId.value = todoId
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', todoId)
  }
}

function onDragEnd() {
  draggingId.value = null
  dragOverDate.value = ''
}

function clearDragOver(dateStr: string) {
  if (dragOverDate.value === dateStr) dragOverDate.value = ''
}

function onDrop(dateStr: string) {
  const todoId = draggingId.value
  onDragEnd()
  if (todoId) emit('move-todo', todoId, dateStr)
}

const weekNames = ['日', '一', '二', '三', '四', '五', '六']

function getPriorityClass(priority?: number) {
  if (!priority || priority === 0) return 'bg-base-300 text-base-content'
  switch (priority) {
    case 5: return 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
    case 3: return 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300'
    case 1: return 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
    default: return 'bg-base-300 text-base-content'
  }
}

function formatDateStr(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getWeekStart(date: Date) {
  const d = new Date(date)
  d.setDate(d.getDate() - d.getDay())
  return d
}

const weekDays = computed(() => {
  const today = new Date()
  const todayStr = formatDateStr(today)
  const start = getWeekStart(props.currentDate)
  const days = []

  // 构建日期->任务映射
  const todoMap = new Map<string, Todo[]>()
  for (const todo of props.todos) {
    if (todo.dueDate) {
      const dateKey = todo.dueDate.slice(0, 10)
      if (!todoMap.has(dateKey)) {
        todoMap.set(dateKey, [])
      }
      todoMap.get(dateKey)!.push(todo)
    }
  }

  for (let i = 0; i < 7; i++) {
    const d = new Date(start)
    d.setDate(d.getDate() + i)
    const dateStr = formatDateStr(d)
    days.push({
      dateStr,
      weekName: weekNames[i],
      dayNum: d.getDate(),
      isToday: dateStr === todayStr,
      todos: todoMap.get(dateStr) || [],
    })
  }

  return days
})
</script>

<style scoped>
/* 长按出菜单：关掉 iOS 的文字选择 / 系统长按菜单，避免和我们的菜单打架 */
.calendar-chip {
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}
</style>
