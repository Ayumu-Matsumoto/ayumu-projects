import { NextRequest, NextResponse } from 'next/server'
import { readVisitLinks, writeVisitLinks, readMembers } from '@/lib/data'
import { v4 as uuidv4 } from 'uuid'
import { requireAdmin } from '@/lib/auth'
import type { VisitLink } from '@/types'

// 訪問予定リンク一覧（管理者のみ）
export async function GET(req: NextRequest) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const links = await readVisitLinks()
  return NextResponse.json(links)
}

// 訪問予定リンクを発行（管理者のみ）
export async function POST(req: NextRequest) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const body = await req.json()
  const { university, visitDate, startHour, endHour, slotMinutes, memberIds, locationMode, location, title } = body

  if (!university || !visitDate) {
    return NextResponse.json({ error: '大学名と訪問日は必須です' }, { status: 400 })
  }
  if (!Array.isArray(memberIds) || memberIds.length === 0) {
    return NextResponse.json({ error: '担当者を1人以上指定してください' }, { status: 400 })
  }
  if (typeof startHour !== 'number' || typeof endHour !== 'number' || startHour >= endHour) {
    return NextResponse.json({ error: '時間帯（開始 < 終了）が不正です' }, { status: 400 })
  }
  if (typeof slotMinutes !== 'number' || slotMinutes <= 0) {
    return NextResponse.json({ error: '1枠の長さが不正です' }, { status: 400 })
  }
  if (locationMode !== 'fixed' && locationMode !== 'guest') {
    return NextResponse.json({ error: '場所の指定方法が不正です' }, { status: 400 })
  }
  if (locationMode === 'fixed' && !location) {
    return NextResponse.json({ error: '場所を入力してください' }, { status: 400 })
  }

  const members = await readMembers()
  const activeIds = members.filter((m) => m.status === 'active').map((m) => m.id)
  const filtered = (memberIds as string[]).filter((id) => activeIds.includes(id))
  if (filtered.length === 0) {
    return NextResponse.json({ error: '有効な担当者が指定されていません' }, { status: 400 })
  }

  const now = new Date().toISOString()
  const link: VisitLink = {
    id: `vlink_${uuidv4()}`,
    token: uuidv4(),
    university,
    visitDate,
    startHour,
    endHour,
    slotMinutes,
    memberIds: filtered,
    locationMode,
    location: locationMode === 'fixed' ? location : undefined,
    title: title || undefined,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  }

  const links = await readVisitLinks()
  await writeVisitLinks([...links, link])
  return NextResponse.json(link, { status: 201 })
}
