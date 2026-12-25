import { notFound } from 'next/navigation'
import { readBookings } from '@/lib/data'

interface PageProps {
  params: Promise<{ token: string }>
  searchParams: Promise<{ bookingId?: string }>
}

function formatJST(iso: string): string {
  return new Date(iso).toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default async function ConfirmPage({ searchParams }: PageProps) {
  const { bookingId } = await searchParams
  if (!bookingId) {
    notFound()
  }

  const bookings = await readBookings()
  const booking = bookings.find((b) => b.id === bookingId)
  if (!booking || booking.status !== 'confirmed') {
    notFound()
  }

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
          <div className="mb-6 text-center">
            <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
              <svg className="h-7 w-7 text-green-600" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
              </svg>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">予約が確定しました</h1>
            <p className="mt-1.5 text-sm text-slate-500">{booking.guestName} 様、ありがとうございます。</p>
          </div>

          <dl className="space-y-3 rounded-xl bg-slate-50 p-5 text-sm ring-1 ring-inset ring-slate-100">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">日時</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {formatJST(booking.selectedSlot.start)} 〜 {formatTime(booking.selectedSlot.end)}
              </dd>
            </div>
            {booking.googleMeetLink && (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Google Meet</dt>
                <dd className="mt-0.5">
                  <a
                    href={booking.googleMeetLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-indigo-600 hover:underline break-all"
                  >
                    {booking.googleMeetLink}
                  </a>
                </dd>
              </div>
            )}
          </dl>

          <p className="mt-5 text-center text-sm text-slate-500">
            確認メールをお送りしました。<br />当日はGoogle MeetのURLよりご参加ください。
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">Powered by Alumnote Scheduler</p>
      </div>
    </div>
  )
}
