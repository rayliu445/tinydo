/**
 * 任务合并规则（本地 ↔ 云端）
 *
 * 基础是 updatedAt 晚者胜，但「完成」是不可逆的用户动作：
 * 如果一方的记录更晚却只是「未完成」，而另一方已经完成，
 * 只有当更晚方的 updatedAt 确实晚于完成时间时，才认为用户后来取消了完成。
 * 这样可以避免：手机上勾了完成 → 桌面端一条时间戳更晚的旧记录把它盖回未完成 → 云端被覆盖。
 */

export interface MergeableTodo {
  id: string
  updatedAt?: string
  completed?: boolean
  completedTime?: string
}

/**
 * 合并单条记录。
 *
 * 基础规则是 updatedAt 晚者胜，但「完成」是一个不可逆的用户动作，
 * 不能被时钟差 / 并发顺序悄悄抹掉：
 *   - A 已完成、B 未完成时，只有 B 的 updatedAt **确实晚于** A 的完成时间，
 *     才算「用户后来又取消了完成」；否则保留已完成状态。
 * 否则就会出现：手机上勾了完成，桌面端用一条时间戳更晚的旧记录把它盖回未完成，
 * 云端再被覆盖，勾选直接消失。
 */
export function mergeOneTodo<T extends MergeableTodo>(a: T, b: T): T {
  const aTs = a.updatedAt || ''
  const bTs = b.updatedAt || ''
  const newer = aTs >= bTs ? a : b
  const older = newer === a ? b : a

  if (!newer.completed && older.completed) {
    const completedAt = older.completedTime || older.updatedAt || ''
    const uncompletedLater = completedAt !== '' && (newer.updatedAt || '') > completedAt
    if (!uncompletedLater) {
      return { ...newer, completed: true, completedTime: older.completedTime ?? newer.completedTime }
    }
  }
  return newer
}

export function mergeTodosByUpdatedAt<T extends MergeableTodo>(local: T[], cloud: T[]): T[] {
  const byId = new Map<string, T>()
  for (const t of local) byId.set(t.id, t)
  for (const t of cloud) {
    const existing = byId.get(t.id)
    if (!existing) byId.set(t.id, t)
    else byId.set(t.id, mergeOneTodo(existing, t))
  }
  return Array.from(byId.values())
}

