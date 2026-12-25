import { NextRequest, NextResponse } from 'next/server'
import { readBookingLinks, writeBookingLinks, readMembers } from '@/lib/data'
import { v4 as uuidv4 } from 'uuid'
import { requireAdmin } from '@/lib/auth'
import type { BookingLink, DurationMinutes } from '@/types'

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const links = await readBookingLinks()
  return NextResponse.json(links)
}

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const body = await req.json()
  const { memberIds, durationMinutes, title } = body

  if (!Array.isArray(memberIds) || memberIds.length === 0) {
    return NextResponse.json({ error: '対象メンバーを1人以上指定してください' }, { status: 400 })
  }
  if (durationMinutes !== 15 && durationMinutes !== 30) {
    return NextResponse.json({ error: '所要時間は15分または30分です' }, { status: 400 })
  }

  const members = await readMembers()
  const activeIds = members.filter((m) => m.status === 'active').map((m) => m.id)
  const filtered = (memberIds as string[]).filter((id) => activeIds.includes(id))
  if (filtered.length === 0) {
    return NextResponse.json({ error: '有効なメンバーが指定されていません' }, { status: 400 })
  }

  const now = new Date().toISOString()
  const link: BookingLink = {
    id: `link_${uuidv4()}`,
    token: uuidv4(),
    memberIds: filtered,
    durationMinutes: durationMinutes as DurationMinutes,
    title: title || undefined,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  }

  const links = await readBookingLinks()
  await writeBookingLinks([...links, link])
  return NextResponse.json(link, { status: 201 })
}
