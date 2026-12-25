import Link from 'next/link'
import { readBookings, readBookingLinks } from '@/lib/data'

export default async function AdminDashboard() {
  const bookings = await readBookings()
  const links = await readBookingLinks()
  const confirmed = bookings.filter((b) => b.status === 'confirmed').length
  const activeLinks = links.filter((l) => l.status === 'active').length

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold tracking-tight text-slate-900">ダッシュボード</h1>
      <div className="mb-8 grid max-w-md grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="text-3xl font-bold text-indigo-600">{confirmed}</div>
          <div className="mt-1 text-sm text-slate-500">確定済みの予約</div>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="text-3xl font-bold text-slate-900">{activeLinks}</div>
          <div className="mt-1 text-sm text-slate-500">有効な予約リンク</div>
        </div>
      </div>
      <Link
        href="/admin/links"
        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
      >
        + 予約リンクを発行
      </Link>
    </div>
  )
}
