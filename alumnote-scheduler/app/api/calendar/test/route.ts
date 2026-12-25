import { NextResponse } from 'next/server'
import { readMembers } from '@/lib/data'
import { getAllEvents } from '@/lib/google-calendar'

export async function GET() {
  try {
    const members = await readMembers()
    const active = members.filter((m) => m.status === 'active')

    if (active.length === 0) {
      return NextResponse.json({ error: 'No active members' }, { status: 400 })
    }

    const from = new Date().toISOString()
    const to = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

    const results = await Promise.all(
      active.map(async (m) => {
        try {
          const events = await getAllEvents(m.email, from, to)
          return { email: m.email, name: m.name, eventCount: events.length, events: events.slice(0, 5) }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err)
          return { email: m.email, name: m.name, error: message }
        }
      })
    )

    return NextResponse.json({ ok: true, from, to, members: results })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}
