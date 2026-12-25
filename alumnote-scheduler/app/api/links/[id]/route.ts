import { NextRequest, NextResponse } from 'next/server'
import { readBookingLinks, writeBookingLinks } from '@/lib/data'
import { requireAdmin } from '@/lib/auth'

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const { id } = await ctx.params
  const links = await readBookingLinks()
  const link = links.find((l) => l.id === id || l.token === id)
  if (!link) {
    return NextResponse.json({ error: 'Link not found' }, { status: 404 })
  }
  return NextResponse.json(link)
}

export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const { id } = await ctx.params
  const body = await req.json()
  const links = await readBookingLinks()
  const idx = links.findIndex((l) => l.id === id)
  if (idx === -1) {
    return NextResponse.json({ error: 'Link not found' }, { status: 404 })
  }

  const { memberIds, durationMinutes, title, status } = body
  const now = new Date().toISOString()
  links[idx] = {
    ...links[idx],
    ...(Array.isArray(memberIds) ? { memberIds } : {}),
    ...(durationMinutes === 15 || durationMinutes === 30 ? { durationMinutes } : {}),
    ...(title !== undefined ? { title } : {}),
    ...(status === 'active' || status === 'disabled' ? { status } : {}),
    updatedAt: now,
  }
  await writeBookingLinks(links)
  return NextResponse.json(links[idx])
}
