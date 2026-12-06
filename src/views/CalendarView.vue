<template>
  <div class="flex flex-col h-full overflow-hidden" :style="{ backgroundColor: 'var(--bg-app)' }">
    <!-- 页面头部 -->
    <div
      class="flex items-center justify-between gap-2 px-3 sm:px-6 h-14 border-b flex-shrink-0"
      :style="{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-card)' }"
    >
      <div class="flex items-center gap-1 sm:gap-2 min-w-0">
        <button
          class="shrink-0 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm rounded-lg transition-all duration-150 whitespace-nowrap"
          :style="{
            backgroundColor: 'var(--bg-hover)',
            color: 'var(--text-primary)',
          }"
          @click="goToday"
        >今天</button>
        <button
          class="icon-btn shrink-0 w-7 h-7 flex items-center justify-center rounded-lg"
          :style="{ color: 'var(--text-secondary)' }"
          @click="prevPeriod"
        >
          <AppIcon name="chevronLeft" :size="16" />
        </button>
        <button
          class="icon-btn shrink-0 w-7 h-7 flex items-center justify-center rounded-lg"
          :style="{ color: 'var(--text-secondary)' }"
          @click="nextPeriod"
        >
          <AppIcon name="chevronRight" :size="16" />
        </button>
        <h2
          class="text-sm sm:text-lg font-semibold ml-1 sm:ml-2 truncate whitespace-nowrap"
          :style="{ color: 'var(--text-primary)' }"
        >{{ headerTitle }}</h2>
      </div>
      <div class="flex shrink-0 bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
        <button
          class="px-2 sm:px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150"
          :style="getViewBtnStyle('month')"
          @click="viewMode = 'month'"
        >月</button>
        <button
          class="px-2 sm:px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150"
          :style="getViewBtnStyle('week')"
          @click="viewMode = 'week'"
        >周</button>
        <button
          class="px-2 sm:px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150"
          :style="getViewBtnStyle('day')"
          @click="viewMode = 'day'"
        >日</button>
      </div>
    </div>

    <!-- 日历内容区域（移动端左右滑动切换上一/下一周期） -->
    <div
      class="flex-1 min-h-0 flex flex-col overflow-y-auto p-2 sm:p-4"
      @touchstart.passive="onSwipeStart"
      @touchend.passive="onSwipeEnd"
      @touchcancel.passive="onSwipeCancel"
      @click.capture="onContentClickCapture"
    >

    <!-- 视图切换 -->
    <CalendarMonth
      v-if="viewMode === 'month'"
      :current-date="currentDate"
      :todos="taskTodos"
      @select-date="selectDate"
      @add-todo="handleQuickAdd"
      @toggle-todo="handleToggleTodo"
      @move-todo="handleMoveTodo"
      @todo-menu="handleTodoMenu"
    />
    <CalendarWeek
      v-else-if="viewMode === 'week'"
      :current-date="currentDate"
      :todos="taskTodos"
      @select-date="selectDate"
      @add-todo="handleQuickAdd"
      @toggle-todo="handleToggleTodo"
      @move-todo="handleMoveTodo"
      @todo-menu="handleTodoMenu"
    />
    <CalendarDay
      v-else
      :current-date="currentDate"
      :todos="taskTodos"
      @add-todo="handleQuickAdd"
      @toggle-todo="handleToggleTodo"
      @todo-menu="handleTodoMenu"
    />

    <!-- 快速添加任务弹窗 -->
    <transition name="scale">
      <div
        v-if="showAddDialog"
        class="fixed inset-0 z-50 flex items-center justify-center"
        :style="{ backgroundColor: 'rgba(0,0,0,0.4)' }"
        @click.self="closeAddDialog"
      >
        <div
          class="w-full max-w-sm rounded-xl shadow-lg p-6"
          :style="{ backgroundColor: 'var(--bg-card)' }"
        >
          <h3 class="text-base font-semibold mb-4" :style="{ color: 'var(--text-primary)' }">添加任务</h3>
          <div class="space-y-3">
            <input
              v-model="quickAddTitle"
              type="text"
              placeholder="任务标题"
              class="w-full px-3 py-2 text-sm rounded-lg border outline-none transition-all duration-150"
              :style="{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }"
              @keyup.enter="confirmQuickAdd"
            />
            <div>
              <label class="block text-xs font-medium mb-1" :style="{ color: 'var(--text-secondary)' }">优先级</label>
              <div class="flex gap-2">
                <button
                  v-for="p in priorityOptions"
                  :key="p.value"
                  class="flex-1 py-1.5 text-sm rounded-lg transition-all duration-150 font-medium"
                  :style="getPriorityBtnStyle(p.value, quickAddPriority === p.value)"
                  @click="quickAddPriority = p.value"
                >
                  {{ p.label }}
                </button>
              </div>
            </div>
            <p class="text-sm" :style="{ color: 'var(--text-secondary)' }">
              日期：{{ quickAddDateStr }}
            </p>
          </div>
          <div class="flex justify-end gap-2 mt-6">
            <button
              class="px-4 py-2 text-sm rounded-lg transition-all duration-150"
              :style="{
                backgroundColor: 'var(--bg-hover)',
                color: 'var(--text-secondary)',
              }"
              @click="closeAddDialog"
            >
              取消
            </button>
            <button
              class="px-4 py-2 text-sm rounded-lg transition-all duration-150"
              :style="{
                backgroundColor: 'var(--bg-hover)',
                color: 'var(--text-primary)',
                fontWeight: 500,
              }"
              @click="confirmQuickAdd"
            >
              添加
            </button>
          </div>
        </div>
      </div>
    </transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useTodoStore, type Todo } from '../stores/todo'
import { storeToRefs } from 'pinia'
import CalendarMonth from '../components/calendar/CalendarMonth.vue'
import CalendarWeek from '../components/calendar/CalendarWeek.vue'
import CalendarDay from '../components/calendar/CalendarDay.vue'
import AppIcon from '../components/icons/AppIcon.vue'
import { showContextMenuAt, type ContextMenuItem } from '../stores/context-menu'

const todoStore = useTodoStore()
const { todos } = storeToRefs(todoStore)
const { fetchTodos, addTodo, toggleTodo, removeTodo, openDetail } = todoStore

// 日历只展示任务，笔记（kind=NOTE）不参与
const taskTodos = computed(() => todos.value.filter(t => t.kind !== 'NOTE'))

// 当前视图日期
const currentDate = ref(new Date())
const viewMode = ref<'month' | 'week' | 'day'>('month')

// 快速添加任务
const showAddDialog = ref(false)
const quickAddTitle = ref('')
const quickAddDate = ref('')
const quickAddPriority = ref<0 | 1 | 3 | 5>(3) // 默认中
const quickAddDateStr = computed(() => {
  if (!quickAddDate.value) return ''
  return quickAddDate.value
})

const priorityOptions = [
  { value: 0, label: '无' },
  { value: 1, label: '低' },
  { value: 3, label: '中' },
  { value: 5, label: '高' },
]

function getPriorityBtnStyle(value: number, isSelected: boolean) {
  return {
    backgroundColor: isSelected ? 'var(--color-accent-light)' : 'var(--bg-hover)',
    color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
    fontWeight: isSelected ? '600' : '400',
    border: isSelected ? '1px solid var(--border-color)' : '1px solid transparent',
  }
}

function getViewBtnStyle(mode: string) {
  const isActive = viewMode.value === mode
  return {
    backgroundColor: isActive ? 'var(--bg-card)' : 'transparent',
    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
    boxShadow: isActive ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
  }
}

// 标题
const headerTitle = computed(() => {
  const year = currentDate.value.getFullYear()
  const month = currentDate.value.getMonth() + 1
  const day = currentDate.value.getDate()
  const weekdays = ['日', '一', '二', '三', '四', '五', '六']

  switch (viewMode.value) {
    case 'month':
      return `${year}年${month}月`
    case 'week': {
      const weekStart = getWeekStart(currentDate.value)
      const weekEnd = new Date(weekStart)
      weekEnd.setDate(weekEnd.getDate() + 6)
      return `${weekStart.getMonth() + 1}/${weekStart.getDate()} - ${weekEnd.getMonth() + 1}/${weekEnd.getDate()}`
    }
    case 'day':
      return `${year}年${month}月${day}日 周${weekdays[currentDate.value.getDay()]}`
    default:
      return ''
  }
})

function getWeekStart(date: Date) {
  const d = new Date(date)
  const day = d.getDay()
  d.setDate(d.getDate() - day)
  return d
}

function prevPeriod() {
  const d = new Date(currentDate.value)
  switch (viewMode.value) {
    case 'month':
      d.setMonth(d.getMonth() - 1)
      break
    case 'week':
      d.setDate(d.getDate() - 7)
      break
    case 'day':
      d.setDate(d.getDate() - 1)
      break
  }
  currentDate.value = d
}

function nextPeriod() {
  const d = new Date(currentDate.value)
  switch (viewMode.value) {
    case 'month':
      d.setMonth(d.getMonth() + 1)
      break
    case 'week':
      d.setDate(d.getDate() + 7)
      break
    case 'day':
      d.setDate(d.getDate() + 1)
      break
  }
  currentDate.value = d
}

function goToday() {
  currentDate.value = new Date()
}

// ============ 移动端左右滑动切换周期 ============
// 判定：横向位移 > 60px 且明显大于纵向位移（避免和上下滚动抢）
// 滑完补一次 click 抑制：防止松手时落在日期格上把「添加任务」弹出来
let swipeStartX = 0
let swipeStartY = 0
let swipeActive = false
let suppressClickUntil = 0

function onSwipeStart(e: TouchEvent) {
  if (e.touches.length !== 1) {
    swipeActive = false
    return
  }
  swipeStartX = e.touches[0].clientX
  swipeStartY = e.touches[0].clientY
  swipeActive = true
}

function onSwipeEnd(e: TouchEvent) {
  if (!swipeActive) return
  swipeActive = false
  const t = e.changedTouches[0]
  if (!t) return
  const dx = t.clientX - swipeStartX
  const dy = t.clientY - swipeStartY
  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
  suppressClickUntil = Date.now() + 500
  if (dx < 0) nextPeriod()
  else prevPeriod()
}

function onSwipeCancel() {
  swipeActive = false
}

function onContentClickCapture(e: MouseEvent) {
  if (Date.now() >= suppressClickUntil) return
  e.preventDefault()
  e.stopPropagation()
}

function selectDate(dateStr: string) {
  quickAddDate.value = dateStr
  quickAddTitle.value = ''
  quickAddPriority.value = 3
  showAddDialog.value = true
}

function closeAddDialog() {
  showAddDialog.value = false
}

async function confirmQuickAdd() {
  if (!quickAddTitle.value.trim()) return
  await addTodo({
    title: quickAddTitle.value,
    priority: quickAddPriority.value,
    dueDate: quickAddDate.value,
  })
  quickAddTitle.value = ''
  closeAddDialog()
}

function handleQuickAdd(dateStr: string) {
  selectDate(dateStr)
}

function handleToggleTodo(id: string) {
  toggleTodo(id)
}

// 日历条目右键 / 长按：和列表页同一套操作（编辑打开右侧详情面板）
function handleTodoMenu(payload: { todo: Todo; x: number; y: number }) {
  const todo = payload.todo
  const items: ContextMenuItem[] = [
    {
      label: '编辑',
      icon: 'edit',
      handler: () => openDetail(todo.id),
    },
    {
      label: todo.completed ? '标记未完成' : '标记完成',
      icon: 'star',
      handler: () => toggleTodo(todo.id),
    },
    {
      label: '删除',
      icon: 'delete',
      danger: true,
      handler: () => deleteTodo(todo.id),
    },
  ]
  showContextMenuAt(payload.x, payload.y, items)
}

async function deleteTodo(id: string) {
  if (confirm('确定要删除这个任务吗？')) {
    await removeTodo(id)
  }
}

// 拖拽改期：只替换日期部分，保留原时间/时区（带时间的任务跨天拖动不丢时刻）
function handleMoveTodo(todoId: string, dateStr: string) {
  const t = todos.value.find(x => x.id === todoId)
  if (!t) return
  const old = t.dueDate ?? ''
  const dueDate = old.length > 10 && old.charAt(10) === 'T' ? dateStr + old.slice(10) : dateStr
  if (dueDate === old) return
  void todoStore.updateTodo(todoId, { dueDate })
}

onMounted(() => {
  fetchTodos()
})
</script>
