import { NextRequest, NextResponse } from 'next/server'
import { readVisits, writeVisits, readMembers, readVisitLinks } from '@/lib/data'
import { getVisitSlots } from '@/lib/availability'
import { createVisitEvent } from '@/lib/google-calendar'
import { sendGuestVisitMail, sendInternalVisitMail } from '@/lib/mailer'
import { v4 as uuidv4 } from 'uuid'
import { requireAdmin } from '@/lib/auth'
import type { Visit } from '@/types'

// 訪問予約一覧の取得は管理者のみ（個人情報を含むため）
export async function GET(req: NextRequest) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const visits = await readVisits()
  return NextResponse.json(visits)
}

// ゲストの申し込み＝即確定。選択枠で空いている担当者にランダムアサインする。
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { token, guestName, guestEmail, guestOrg, guestUniversity, guestNote, selectedSlot, location } = body

  if (!token || !guestName || !guestEmail || !selectedSlot?.start || !selectedSlot?.end) {
    return NextResponse.json({ error: '必須項目が不足しています' }, { status: 400 })
  }

  const links = await readVisitLinks()
  const link = links.find((l) => l.token === token)
  if (!link || link.status !== 'active') {
    return NextResponse.json({ error: 'リンクが見つからないか無効です' }, { status: 404 })
  }

  // 場所の確定：主催者指定ならその場所、相手入力なら入力値（必須）
  let finalLocation: string
  if (link.locationMode === 'fixed') {
    finalLocation = link.location || ''
  } else {
    if (!location) {
      return NextResponse.json({ error: '場所を入力してください' }, { status: 400 })
    }
    finalLocation = location
  }

  const allMembers = await readMembers()
  const visits = await readVisits()

  // 選択枠で対応可能な担当者を再計算
  const slots = getVisitSlots(link, allMembers, visits)
  const matching = slots.find((s) => s.start === selectedSlot.start)
  if (!matching || matching.availableMemberIds.length === 0) {
    return NextResponse.json({ error: 'この枠はすでに埋まりました。別の枠を選んでください。' }, { status: 409 })
  }

  // 空いている担当者からランダムに1人アサイン
  const candidates = matching.availableMemberIds
  const assignedMemberId = candidates[Math.floor(Math.random() * candidates.length)]
  const assignedMember = allMembers.find((m) => m.id === assignedMemberId)
  if (!assignedMember) {
    return NextResponse.json({ error: 'アサイン対象の担当者が見つかりません' }, { status: 500 })
  }

  // 書き込み直前の最終二重予約チェック
  const latest = await readVisits()
  const sStart = new Date(selectedSlot.start).getTime()
  const sEnd = new Date(selectedSlot.end).getTime()
  const conflict = latest.some(
    (v) =>
      v.status === 'confirmed' &&
      v.assignedMemberId === assignedMemberId &&
      new Date(v.selectedSlot.start).getTime() < sEnd &&
      new Date(v.selectedSlot.end).getTime() > sStart
  )
  if (conflict) {
    return NextResponse.json({ error: 'この枠はすでに埋まりました。別の枠を選んでください。' }, { status: 409 })
  }

  // カレンダー登録（場所付き・Meetなし）
  const description = [
    `ゲスト: ${guestName}`,
    guestOrg ? `団体: ${guestOrg}` : '',
    guestUniversity ? `大学: ${guestUniversity}` : '',
    `メール: ${guestEmail}`,
    guestNote ? `備考: ${guestNote}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  let googleEventId: string | null = null
  try {
    const ev = await createVisitEvent({
      summary: `【訪問】${link.university} - ${guestOrg || guestName}`,
      description,
      location: finalLocation,
      start: selectedSlot.start,
      end: selectedSlot.end,
      attendeeEmails: [assignedMember.email, guestEmail],
      organizerEmail: assignedMember.email,
    })
    googleEventId = ev.eventId || null
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('Failed to create visit event:', msg)
    return NextResponse.json({ error: '予約の確定に失敗しました', detail: msg }, { status: 500 })
  }

  const now = new Date().toISOString()
  const visit: Visit = {
    id: `visit_${uuidv4()}`,
    linkId: link.id,
    status: 'confirmed',
    guestName,
    guestEmail,
    guestOrg: guestOrg ?? '',
    guestUniversity: guestUniversity ?? link.university,
    guestNote: guestNote ?? '',
    selectedSlot: { start: selectedSlot.start, end: selectedSlot.end },
    assignedMemberId,
    location: finalLocation,
    googleEventId,
    createdAt: now,
    updatedAt: now,
  }
  await writeVisits([...latest, visit])

  // メール送信（失敗しても予約確定は維持）
  await Promise.allSettled([
    sendGuestVisitMail({
      guestName,
      guestEmail,
      guestOrg,
      guestUniversity,
      memberEmails: [assignedMember.email],
      slotStart: selectedSlot.start,
      slotEnd: selectedSlot.end,
      location: finalLocation,
    }),
    sendInternalVisitMail({
      guestName,
      guestEmail,
      guestOrg,
      guestUniversity,
      memberEmails: [assignedMember.email],
      slotStart: selectedSlot.start,
      slotEnd: selectedSlot.end,
      location: finalLocation,
    }),
  ]).then((results) => {
    results.forEach((r) => {
      if (r.status === 'rejected') console.error('Mail send failed:', r.reason)
    })
  })

  return NextResponse.json(visit, { status: 201 })
}
