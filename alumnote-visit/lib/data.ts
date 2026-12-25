import type { Member, VisitLink, Visit } from '@/types'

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

// ── Public API ───────────────────────────────────────────────────
export async function readMembers(): Promise<Member[]> {
  if (useKV()) return kvGet<Member>('members')
  return fsRead<Member>('members.json', 'members')
}

export async function writeMembers(members: Member[]): Promise<void> {
  if (useKV()) { await kvSet('members', members); return }
  fsWrite('members.json', 'members', members)
}

export async function readVisitLinks(): Promise<VisitLink[]> {
  if (useKV()) return kvGet<VisitLink>('visitLinks')
  return fsRead<VisitLink>('visitLinks.json', 'visitLinks')
}

export async function writeVisitLinks(links: VisitLink[]): Promise<void> {
  if (useKV()) { await kvSet('visitLinks', links); return }
  fsWrite('visitLinks.json', 'visitLinks', links)
}

export async function readVisits(): Promise<Visit[]> {
  if (useKV()) return kvGet<Visit>('visits')
  return fsRead<Visit>('visits.json', 'visits')
}

export async function writeVisits(visits: Visit[]): Promise<void> {
  if (useKV()) { await kvSet('visits', visits); return }
  fsWrite('visits.json', 'visits', visits)
}
