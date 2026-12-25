import { notFound } from 'next/navigation'
import { readVisitLinks, readMembers, readVisits } from '@/lib/data'
import { getVisitSlots } from '@/lib/availability'
import SlotPicker from './SlotPicker'

interface PageProps {
  params: Promise<{ token: string }>
}

function formatVisitDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, day, 12))
  const w = ['日', '月', '火', '水', '木', '金', '土'][date.getUTCDay()]
  return `${y}年${m}月${day}日(${w})`
}

export default async function SchedulePage({ params }: PageProps) {
  const { token } = await params

  const links = await readVisitLinks()
  const link = links.find((l) => l.token === token)
  if (!link || link.status !== 'active') {
    notFound()
  }

  const members = await readMembers()
  const visits = await readVisits()
  const slots = getVisitSlots(link, members, visits)

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      <div className="mx-auto max-w-xl px-4 py-10 sm:py-16">
        <div className="mb-6 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            A
          </div>
          <span className="font-semibold tracking-tight text-slate-900">Alumnote</span>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
          <div className="mb-6">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{link.university} 訪問の予約</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
              {formatVisitDate(link.visitDate)} に伺います。ご都合のよい時間をお選びください。
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
              所要時間 {link.slotMinutes}分
            </span>
          </div>

          <SlotPicker
            slots={slots}
            token={token}
            locationMode={link.locationMode}
            location={link.location}
          />
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">Powered by Alumnote</p>
      </div>
    </div>
  )
}
