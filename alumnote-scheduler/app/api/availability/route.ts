import { NextRequest, NextResponse } from 'next/server'
import { readBookingLinks, readMembers, readBookings } from '@/lib/data'
import { getAvailableSlots } from '@/lib/availability'

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams
  const token = searchParams.get('token')
  const from = searchParams.get('from')
  const to = searchParams.get('to')

  if (!token) {
    return NextResponse.json({ error: 'token is required' }, { status: 400 })
  }
  if (!from || !to) {
    return NextResponse.json({ error: 'from and to are required' }, { status: 400 })
  }

  const links = await readBookingLinks()
  const link = links.find((l) => l.token === token)
  if (!link || link.status !== 'active') {
    return NextResponse.json({ error: 'Link not found or disabled' }, { status: 404 })
  }

  const allMembers = await readMembers()
  const targetMembers = allMembers.filter((m) => link.memberIds.includes(m.id))
  const bookings = await readBookings()

  const slots = await getAvailableSlots(targetMembers, from, to, link.durationMinutes, bookings)
  return NextResponse.json(slots)
}
