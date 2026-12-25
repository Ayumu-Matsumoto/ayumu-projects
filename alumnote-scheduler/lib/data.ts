import type { Member, Booking, BookingLink } from '@/types'

// ── ローカル開発: ファイルベース ──────────────────────────────────
function fsRead<T>(filename: string, key: string): T[] {
  const fs = require('fs') as typeof import('fs')
  const path = require('path') as typeof import('path')
  const filePath = path.join(process.cwd(), 'data', filename)
  if (!fs.existsSync(filePath)) return []
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'))[key] as T[]
}

function fsWrite<T>(filename: string, key: string, data: T[]): void {
  const fs = require('fs') as typeof import('fs')
  const path = require('path') as typeof import('path')
  const dir = path.join(process.cwd(), 'data')
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, filename), JSON.stringify({ [key]: data }, null, 2))
}

// ── 本番 (Vercel): Upstash Redis ─────────────────────────────────
async function kvGet<T>(key: string): Promise<T[]> {
  const { Redis } = await import('@upstash/redis')
  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  })
  return (await redis.get<T[]>(key)) ?? []
}

async function kvSet<T>(key: string, data: T[]): Promise<void> {
  const { Redis } = await import('@upstash/redis')
  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  })
  await redis.set(key, JSON.stringify(data))
}

const useKV = () => !!process.env.UPSTASH_REDIS_REST_URL

// ── Public API (全て async) ───────────────────────────────────────
export async function readMembers(): Promise<Member[]> {
  if (useKV()) return kvGet<Member>('members')
  return fsRead<Member>('members.json', 'members')
}

export async function writeMembers(members: Member[]): Promise<void> {
  if (useKV()) { await kvSet('members', members); return }
  fsWrite('members.json', 'members', members)
}

export async function readBookings(): Promise<Booking[]> {
  if (useKV()) return kvGet<Booking>('bookings')
  return fsRead<Booking>('bookings.json', 'bookings')
}

export async function writeBookings(bookings: Booking[]): Promise<void> {
  if (useKV()) { await kvSet('bookings', bookings); return }
  fsWrite('bookings.json', 'bookings', bookings)
}

export async function readBookingLinks(): Promise<BookingLink[]> {
  if (useKV()) return kvGet<BookingLink>('bookingLinks')
  return fsRead<BookingLink>('bookingLinks.json', 'bookingLinks')
}

export async function writeBookingLinks(links: BookingLink[]): Promise<void> {
  if (useKV()) { await kvSet('bookingLinks', links); return }
  fsWrite('bookingLinks.json', 'bookingLinks', links)
}
