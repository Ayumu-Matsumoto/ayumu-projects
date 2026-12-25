import { getWorkingEvents, getAllEvents } from './google-calendar'
import type { Member, Booking, AvailableSlot, DurationMinutes } from '@/types'

const DAY_START_HOUR = 9
const DAY_END_HOUR = 20

function toMinutes(iso: string): number {
  return new Date(iso).getTime() / 60000
}

interface Interval {
  start: number
  end: number
}

// 1メンバーの稼働帯から、busyと重ならない slotMinutes 刻みのスロット開始時刻(分)を列挙
function memberSlotStarts(
  working: Interval[],
  busy: Interval[],
  slotMinutes: number,
  nowMinutes: number
): Set<number> {
  const result = new Set<number>()
  for (const interval of working) {
    let cursor = Math.max(
      Math.ceil(interval.start / slotMinutes) * slotMinutes,
      Math.ceil(nowMinutes / slotMinutes) * slotMinutes
    )
    while (cursor + slotMinutes <= interval.end) {
      const slotStart = cursor
      const slotEnd = cursor + slotMinutes

      // JST で 9:00〜20:00 の範囲か確認（UTC基準 +9h で算出）
      const d = new Date(slotStart * 60000)
      const jstTotalMinutes = (d.getUTCHours() * 60 + d.getUTCMinutes() + 9 * 60) % (24 * 60)
      const jstHour = Math.floor(jstTotalMinutes / 60)

      if (jstHour >= DAY_START_HOUR && jstHour < DAY_END_HOUR) {
        const overlaps = busy.some((b) => b.start < slotEnd && b.end > slotStart)
        if (!overlaps) result.add(slotStart)
      }
      cursor += slotMinutes
    }
  }
  return result
}

// OR（和集合）型の空き枠を算出する。
// 対象メンバーのうち「誰か1人でも対応可能」な枠を返し、各枠に対応可能メンバー一覧を付与する。
export async function getAvailableSlots(
  members: Member[],
  from: string,
  to: string,
  slotMinutes: DurationMinutes,
  existingBookings: Booking[] = []
): Promise<AvailableSlot[]> {
  const activeMembers = members.filter((m) => m.status === 'active')
  if (activeMembers.length === 0) return []

  const nowMinutes = toMinutes(from)

  // メンバーごとに「稼働帯」と「埋まっている時間」を計算
  const perMember = await Promise.all(
    activeMembers.map(async (m) => {
      try {
        const [working, others] = await Promise.all([
          getWorkingEvents(m.email, from, to),
          getAllEvents(m.email, from, to),
        ])

        const workingIntervals: Interval[] = working.map((e) => ({
          start: toMinutes(e.start),
          end: toMinutes(e.end),
        }))

        // 辞退(declined)している予定は busy 扱いしない（＝空き扱い）
        const busyIntervals: Interval[] = others
          .filter((e) => e.selfResponse !== 'declined')
          .map((e) => ({ start: toMinutes(e.start), end: toMinutes(e.end) }))

        // このメンバーが既にアサイン済みの確定予約も busy に追加（メンバー単位の二重予約防止）
        for (const b of existingBookings) {
          if (b.status === 'confirmed' && b.assignedMemberId === m.id) {
            busyIntervals.push({
              start: toMinutes(b.selectedSlot.start),
              end: toMinutes(b.selectedSlot.end),
            })
          }
        }

        return {
          memberId: m.id,
          starts: memberSlotStarts(workingIntervals, busyIntervals, slotMinutes, nowMinutes),
        }
      } catch (err) {
        // カレンダー未共有・権限なし等で取得に失敗したメンバーはスキップ。
        // OR型なので、他のメンバーが空いていれば枠は出る。
        console.warn(
          `[availability] ${m.email} のカレンダー取得に失敗したためスキップ:`,
          err instanceof Error ? err.message : err
        )
        return { memberId: m.id, starts: new Set<number>() }
      }
    })
  )

  // 全メンバーのスロットを和集合でマージし、各枠に対応可能メンバーを集約
  const slotMap = new Map<number, string[]>()
  for (const { memberId, starts } of perMember) {
    for (const start of starts) {
      const arr = slotMap.get(start) ?? []
      arr.push(memberId)
      slotMap.set(start, arr)
    }
  }

  return [...slotMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([start, availableMemberIds]) => ({
      start: new Date(start * 60000).toISOString(),
      end: new Date((start + slotMinutes) * 60000).toISOString(),
      availableMemberIds,
    }))
}
