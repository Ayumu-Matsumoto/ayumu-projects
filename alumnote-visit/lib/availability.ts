import type { Member, Visit, VisitLink, AvailableSlot } from '@/types'

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

// 訪問予定（VisitLink）の時間帯を枠に区切り、担当者が空いている枠を返す。
// オンライン版と違い Google カレンダーは見ず、主催者が決めた訪問日・時間帯だけで計算する。
export function getVisitSlots(
  link: VisitLink,
  members: Member[],
  existingVisits: Visit[]
): AvailableSlot[] {
  const targetMembers = members.filter((m) => link.memberIds.includes(m.id) && m.status === 'active')
  if (targetMembers.length === 0) return []

  const slotMs = link.slotMinutes * 60000
  // 訪問日の開始/終了（JST）を時刻に変換
  const dayStart = new Date(`${link.visitDate}T${pad(link.startHour)}:00:00+09:00`).getTime()
  const dayEnd = new Date(`${link.visitDate}T${pad(link.endHour)}:00:00+09:00`).getTime()
  const now = Date.now()

  const slots: AvailableSlot[] = []
  for (let t = dayStart; t + slotMs <= dayEnd; t += slotMs) {
    if (t < now) continue // 過去の枠は除外

    const slotStart = t
    const slotEnd = t + slotMs

    // この枠に既に確定予約が入っていない担当者を集める
    const available = targetMembers
      .filter(
        (m) =>
          !existingVisits.some(
            (v) =>
              v.status === 'confirmed' &&
              v.assignedMemberId === m.id &&
              new Date(v.selectedSlot.start).getTime() < slotEnd &&
              new Date(v.selectedSlot.end).getTime() > slotStart
          )
      )
      .map((m) => m.id)

    if (available.length > 0) {
      slots.push({
        start: new Date(slotStart).toISOString(),
        end: new Date(slotEnd).toISOString(),
        availableMemberIds: available,
      })
    }
  }

  return slots
}
