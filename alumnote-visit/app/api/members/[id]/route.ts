import { NextRequest, NextResponse } from 'next/server'
import { readMembers, writeMembers } from '@/lib/data'
import { requireAdmin } from '@/lib/auth'

export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const { id } = await ctx.params
  const body = await req.json()
  const members = await readMembers()
  const idx = members.findIndex((m) => m.id === id)

  if (idx === -1) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 })
  }

  const now = new Date().toISOString()
  members[idx] = { ...members[idx], ...body, id, updatedAt: now }
  await writeMembers(members)
  return NextResponse.json(members[idx])
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const { id } = await ctx.params
  const members = await readMembers()
  const filtered = members.filter((m) => m.id !== id)

  if (filtered.length === members.length) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 })
  }

  await writeMembers(filtered)
  return NextResponse.json({ success: true })
}
