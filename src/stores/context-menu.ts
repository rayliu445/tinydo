/**
 * 全局右键快捷菜单状态（模块级响应式，各视图共享）
 */
import { reactive } from 'vue'

export interface ContextMenuItem {
  label: string
  icon: string
  danger?: boolean
  handler: () => void
}

export const contextMenu = reactive({
  visible: false,
  x: 0,
  y: 0,
  items: [] as ContextMenuItem[],
  /** 弹出时间戳：触屏长按松手时浏览器会补一次 click，落在遮罩上会把刚弹出的菜单立刻关掉 */
  openedAt: 0,
})

export function showContextMenu(e: MouseEvent, items: ContextMenuItem[]) {
  showContextMenuAt(e.clientX, e.clientY, items)
}

/** 按坐标弹菜单（触屏长按没有 MouseEvent，用记下来的触点坐标） */
export function showContextMenuAt(x: number, y: number, items: ContextMenuItem[]) {
  contextMenu.x = x
  contextMenu.y = y
  contextMenu.items = items
  contextMenu.visible = true
  contextMenu.openedAt = Date.now()
}

/**
 * 关闭菜单。
 * @param force 菜单项点击 / 主动关闭时传 true；遮罩点击默认带 350ms 防抖，
 *              避免长按松手那一下立刻把菜单关掉。
 */
export function hideContextMenu(force = false) {
  if (!force && Date.now() - contextMenu.openedAt < 350) return
  contextMenu.visible = false
}
