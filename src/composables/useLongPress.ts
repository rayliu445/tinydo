/**
 * 长按触发器（触屏用）。
 *
 * 桌面端右键由 `contextmenu` 事件处理，iOS/iPadOS 的 Safari 长按不会触发 contextmenu
 * （它弹的是系统原生的文本选择/链接菜单），所以日历条目在触屏上靠这个补一份「长按出菜单」。
 *
 * 约定：
 * - 手指移动超过 tolerance 视为滚动，取消（不然滑日历会误弹菜单）
 * - 触发之后吞掉紧随其后的一次 click，避免松手时把任务误标完成
 */

import { onUnmounted } from 'vue'

export interface LongPressPoint {
  x: number
  y: number
}

interface LongPressOptions {
  /** 触发阈值，默认 450ms */
  delay?: number
  /** 允许的手指抖动像素，默认 10px */
  tolerance?: number
}

export function useLongPress<T>(
  onFire: (item: T, point: LongPressPoint) => void,
  options: LongPressOptions = {},
) {
  const delay = options.delay ?? 450
  const tolerance = options.tolerance ?? 10

  let timer: ReturnType<typeof setTimeout> | null = null
  let startX = 0
  let startY = 0
  let pending: T | null = null
  let suppressClick = false

  function clearTimer() {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  }

  function start(e: TouchEvent, item: T) {
    // 多指（缩放）不参与长按
    if (e.touches.length !== 1) return
    const t = e.touches[0]
    startX = t.clientX
    startY = t.clientY
    pending = item
    clearTimer()
    timer = setTimeout(() => {
      timer = null
      const current = pending
      pending = null
      if (current === null || current === undefined) return
      suppressClick = true
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(12)
      onFire(current, { x: startX, y: startY })
    }, delay)
  }

  function move(e: TouchEvent) {
    if (!timer) return
    const t = e.touches[0]
    if (!t) return
    if (Math.hypot(t.clientX - startX, t.clientY - startY) > tolerance) {
      clearTimer()
      pending = null
    }
  }

  function end() {
    clearTimer()
    pending = null
  }

  /** click 处理里先调一次：长按刚触发过则为 true，这次点击应被忽略 */
  function shouldIgnoreClick(): boolean {
    if (!suppressClick) return false
    suppressClick = false
    return true
  }

  onUnmounted(clearTimer)

  return { start, move, end, shouldIgnoreClick }
}
