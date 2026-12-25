import { NextRequest, NextResponse } from 'next/server'
import { readBookings, writeBookings } from '@/lib/data'
import { requireAdmin } from '@/lib/auth'

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params
  const bookings = await readBookings()
  const booking = bookings.find((b) => b.id === id)
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
  }
  return NextResponse.json(booking)
}

// 管理用: ステータス変更（キャンセル等）
export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const { id } = await ctx.params
  const body = await req.json()
  const bookings = await readBookings()
  const idx = bookings.findIndex((b) => b.id === id)
  if (idx === -1) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
  }
  const now = new Date().toISOString()
  if (body.status === 'cancelled' || body.status === 'confirmed') {
    bookings[idx] = { ...bookings[idx], status: body.status, updatedAt: now }
    await writeBookings(bookings)
  }
  return NextResponse.json(bookings[idx])
}
