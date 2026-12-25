import { NextRequest, NextResponse } from 'next/server'
import { readBookings, writeBookings, readMembers, readBookingLinks } from '@/lib/data'
import { getAvailableSlots } from '@/lib/availability'
import { createEventWithMeet } from '@/lib/google-calendar'
import { sendGuestConfirmationMail, sendInternalConfirmationMail } from '@/lib/mailer'
import { v4 as uuidv4 } from 'uuid'
import { requireAdmin } from '@/lib/auth'
import type { Booking } from '@/types'

// 予約一覧の取得は管理者のみ（個人情報を含むため）
export async function GET(req: NextRequest) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const bookings = await readBookings()
  return NextResponse.json(bookings)
}

// ゲストの申し込み＝即確定。リンクの対象メンバーから、選択枠で空いている人にランダムアサインする。
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { token, guestName, guestEmail, guestCompany, guestUniversity, guestNote, selectedSlot } = body

  if (!token || !guestName || !guestEmail || !selectedSlot?.start || !selectedSlot?.end) {
    return NextResponse.json({ error: '必須項目が不足しています' }, { status: 400 })
  }

  const links = await readBookingLinks()
  const link = links.find((l) => l.token === token)
  if (!link || link.status !== 'active') {
    return NextResponse.json({ error: 'リンクが見つからないか無効です' }, { status: 404 })
  }

  const allMembers = await readMembers()
  const targetMembers = allMembers.filter((m) => link.memberIds.includes(m.id))
  const bookings = await readBookings()

  // 選択枠で対応可能なメンバーを再計算（OR）
  const slots = await getAvailableSlots(
    targetMembers,
    selectedSlot.start,
    selectedSlot.end,
    link.durationMinutes,
    bookings
  )
  const matching = slots.find((s) => s.start === selectedSlot.start)
  if (!matching || matching.availableMemberIds.length === 0) {
    return NextResponse.json(
      { error: 'この枠はすでに埋まりました。別の枠を選んでください。' },
      { status: 409 }
    )
  }

  // 対応可能な人からランダムに1人アサイン
  const candidates = matching.availableMemberIds
  const assignedMemberId = candidates[Math.floor(Math.random() * candidates.length)]
  const assignedMember = allMembers.find((m) => m.id === assignedMemberId)
  if (!assignedMember) {
    return NextResponse.json({ error: 'アサイン対象メンバーが見つかりません' }, { status: 500 })
  }

  // 書き込み直前の最終二重予約チェック（同時申込の競合対策）
  const latest = await readBookings()
  const slotStartMs = new Date(selectedSlot.start).getTime()
  const slotEndMs = new Date(selectedSlot.end).getTime()
  const conflict = latest.some(
    (b) =>
      b.status === 'confirmed' &&
      b.assignedMemberId === assignedMemberId &&
      new Date(b.selectedSlot.start).getTime() < slotEndMs &&
      new Date(b.selectedSlot.end).getTime() > slotStartMs
  )
  if (conflict) {
    return NextResponse.json(
      { error: 'この枠はすでに埋まりました。別の枠を選んでください。' },
      { status: 409 }
    )
  }

  // 予定のタイトルと詳細を組み立てる
  const orgName = (guestCompany && guestCompany.trim()) || guestName
  const description = [
    `ゲスト: ${guestName}`,
    guestCompany ? `会社・団体: ${guestCompany}` : '',
    guestUniversity ? `大学: ${guestUniversity}` : '',
    `メール: ${guestEmail}`,
    guestNote ? `備考: ${guestNote}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  // Googleカレンダー＆Meet作成（アサイン担当者で）
  let googleMeetLink: string | null = null
  let googleEventId: string | null = null
  try {
    const ev = await createEventWithMeet({
      summary: `${orgName}様_mtg`,
      description,
      start: selectedSlot.start,
      end: selectedSlot.end,
      attendeeEmails: [assignedMember.email, guestEmail],
      organizerEmail: assignedMember.email,
    })
    googleMeetLink = ev.meetLink || null
    googleEventId = ev.eventId || null
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('Failed to create calendar event:', msg)
    return NextResponse.json({ error: '予約の確定に失敗しました', detail: msg }, { status: 500 })
  }

  const now = new Date().toISOString()
  const booking: Booking = {
    id: `bkg_${uuidv4()}`,
    linkId: link.id,
    status: 'confirmed',
    guestName,
    guestEmail,
    guestCompany: guestCompany ?? '',
    guestUniversity: guestUniversity ?? '',
    guestNote: guestNote ?? '',
    selectedSlot: { start: selectedSlot.start, end: selectedSlot.end },
    assignedMemberId,
    googleMeetLink,
    googleEventId,
    createdAt: now,
    updatedAt: now,
  }
  await writeBookings([...latest, booking])

  // メール送信（失敗しても予約確定は維持）
  await Promise.allSettled([
    sendGuestConfirmationMail({
      guestName,
      guestEmail,
      guestCompany,
      guestUniversity,
      memberEmails: [assignedMember.email],
      slotStart: selectedSlot.start,
      slotEnd: selectedSlot.end,
      meetLink: googleMeetLink ?? '',
    }),
    sendInternalConfirmationMail({
      guestName,
      guestEmail,
      guestCompany,
      guestUniversity,
      memberEmails: [assignedMember.email],
      slotStart: selectedSlot.start,
      slotEnd: selectedSlot.end,
      meetLink: googleMeetLink ?? '',
    }),
  ]).then((results) => {
    results.forEach((r) => {
      if (r.status === 'rejected') console.error('Mail send failed:', r.reason)
    })
  })

  return NextResponse.json(booking, { status: 201 })
}
