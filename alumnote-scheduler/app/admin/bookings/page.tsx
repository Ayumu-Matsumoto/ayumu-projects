'use client'

import { useState, useEffect } from 'react'
import type { Booking, Member } from '@/types'

function formatJST(iso: string): string {
  return new Date(iso).toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatEndTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)

  async function fetchData() {
    const [bRes, mRes] = await Promise.all([fetch('/api/bookings'), fetch('/api/members')])
    const b = await bRes.json()
    setBookings(Array.isArray(b) ? b : [])
    setMembers(await mRes.json())
    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? '不明'

  async function cancel(id: string) {
    if (!confirm('この予約をキャンセルしますか？')) return
    await fetch(`/api/bookings/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'cancelled' }),
    })
    fetchData()
  }

  // 新しい予約日時が上に来るように並べる
  const sorted = [...bookings].sort(
    (a, b) => new Date(b.selectedSlot?.start ?? 0).getTime() - new Date(a.selectedSlot?.start ?? 0).getTime()
  )
  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length

  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex items-baseline gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">予約一覧</h1>
        <span className="text-sm text-slate-500">確定 {confirmedCount}件</span>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">読み込み中...</p>
      ) : sorted.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-200">
          まだ予約がありません
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((bk) => {
            const cancelled = bk.status === 'cancelled'
            return (
              <div
                key={bk.id}
                className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 ${cancelled ? 'opacity-60' : ''}`}
              >
                <div className="mb-2 flex items-center gap-3">
                  <span className="text-sm font-semibold text-slate-900">
                    {bk.selectedSlot ? `${formatJST(bk.selectedSlot.start)}〜${formatEndTime(bk.selectedSlot.end)}` : '日時未定'}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      cancelled ? 'bg-slate-100 text-slate-500' : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {cancelled ? 'キャンセル済' : '確定'}
                  </span>
                  {!cancelled && (
                    <button onClick={() => cancel(bk.id)} className="ml-auto text-xs font-medium text-red-500 hover:underline">
                      キャンセル
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                  <div>
                    <span className="text-slate-400">ゲスト：</span>
                    <span className="font-medium text-slate-900">{bk.guestName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">担当：</span>
                    <span className="text-slate-700">{memberName(bk.assignedMemberId)}</span>
                  </div>
                  {bk.guestCompany && (
                    <div>
                      <span className="text-slate-400">会社・団体：</span>
                      <span className="text-slate-700">{bk.guestCompany}</span>
                    </div>
                  )}
                  {bk.guestUniversity && (
                    <div>
                      <span className="text-slate-400">大学：</span>
                      <span className="text-slate-700">{bk.guestUniversity}</span>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <span className="text-slate-400">メール：</span>
                    <span className="text-slate-700">{bk.guestEmail}</span>
                  </div>
                  {bk.guestNote && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-400">備考：</span>
                      <span className="text-slate-700">{bk.guestNote}</span>
                    </div>
                  )}
                  {bk.googleMeetLink && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-400">Meet：</span>
                      <a href={bk.googleMeetLink} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline break-all">
                        {bk.googleMeetLink}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
