import { NextRequest, NextResponse } from 'next/server'
import { readVisitLinks, readMembers, readVisits } from '@/lib/data'
import { getVisitSlots } from '@/lib/availability'

// 訪問予定（token）の空き枠を返す。ゲストが使うため公開。
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')
  if (!token) {
    return NextResponse.json({ error: 'token is required' }, { status: 400 })
  }

  const links = await readVisitLinks()
  const link = links.find((l) => l.token === token)
  if (!link || link.status !== 'active') {
    return NextResponse.json({ error: 'Link not found or disabled' }, { status: 404 })
  }

  const members = await readMembers()
  const visits = await readVisits()
  const slots = getVisitSlots(link, members, visits)
  return NextResponse.json(slots)
}
