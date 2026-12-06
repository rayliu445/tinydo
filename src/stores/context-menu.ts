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
}

export function hideContextMenu() {
  contextMenu.visible = false
}
