'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { AvailableSlot } from '@/types'

interface Props {
  slots: AvailableSlot[]
  token: string
  locationMode: 'fixed' | 'guest'
  location?: string
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })
}

const inputClass =
  'w-full rounded-lg border-0 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500 transition'

export default function SlotPicker({ slots, token, locationMode, location }: Props) {
  const router = useRouter()
  const [selected, setSelected] = useState<AvailableSlot | null>(null)
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestOrg, setGuestOrg] = useState('')
  const [guestNote, setGuestNote] = useState('')
  const [guestLocation, setGuestLocation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleConfirm() {
    if (!guestName || !guestEmail) {
      setError('お名前とメールアドレスを入力してください')
      return
    }
    if (locationMode === 'guest' && !guestLocation) {
      setError('待ち合わせ場所を入力してください')
      return
    }
    if (!selected) {
      setError('ご希望の時間を選んでください')
      return
    }
    setError('')
    setLoading(true)
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        guestName,
        guestEmail,
        guestOrg,
        guestNote,
        selectedSlot: { start: selected.start, end: selected.end },
        location: locationMode === 'guest' ? guestLocation : undefined,
      }),
    })
    setLoading(false)
    if (!res.ok) {
      const d = await res.json()
      setError(d.error ?? '確定に失敗しました。もう一度お試しください。')
      return
    }
    const visit = await res.json()
    router.push(`/schedule/${token}/confirm?bookingId=${visit.id}`)
  }

  return (
    <div>
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              お名前 <span className="text-indigo-500">*</span>
            </label>
            <input type="text" value={guestName} onChange={(e) => setGuestName(e.target.value)} required className={inputClass} placeholder="山田 太郎" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              メールアドレス <span className="text-indigo-500">*</span>
            </label>
            <input type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} required className={inputClass} placeholder="demo@example.com" />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">団体名</label>
          <input type="text" value={guestOrg} onChange={(e) => setGuestOrg(e.target.value)} className={inputClass} placeholder="〇〇サークル など" />
        </div>

        {/* 場所 */}
        {locationMode === 'fixed' ? (
          <div className="rounded-lg bg-indigo-50 px-4 py-3 text-sm text-indigo-900 ring-1 ring-inset ring-indigo-100">
            待ち合わせ場所：<span className="font-semibold">{location}</span>
          </div>
        ) : (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              待ち合わせ場所 <span className="text-indigo-500">*</span>
            </label>
            <input type="text" value={guestLocation} onChange={(e) => setGuestLocation(e.target.value)} className={inputClass} placeholder="例：中央食堂前、〇〇棟 1階ロビー など" />
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">備考</label>
          <textarea value={guestNote} onChange={(e) => setGuestNote(e.target.value)} rows={2} className={inputClass} placeholder="ご相談内容など（任意）" />
        </div>
      </div>

      <div className="mt-7">
        <label className="mb-3 block text-sm font-medium text-slate-700">ご希望の時間</label>
        {slots.length === 0 ? (
          <div className="rounded-xl bg-slate-50 py-10 text-center text-sm text-slate-400 ring-1 ring-inset ring-slate-100">
            現在ご予約いただける時間がありません。
            <br />
            担当者にお問い合わせください。
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((slot) => {
              const a = selected?.start === slot.start
              return (
                <button
                  key={slot.start}
                  type="button"
                  onClick={() => setSelected(slot)}
                  className={`rounded-lg px-2 py-2 text-sm font-medium tabular-nums transition ${
                    a
                      ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-600'
                      : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-indigo-50 hover:ring-indigo-300'
                  }`}
                >
                  {formatTime(slot.start)}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 ring-1 ring-inset ring-red-100">{error}</p>
      )}

      {selected && (
        <div className="mt-5 rounded-lg bg-indigo-50 px-4 py-3 text-sm text-indigo-900 ring-1 ring-inset ring-indigo-100">
          選択中：<span className="font-semibold">{formatTime(selected.start)}〜{formatTime(selected.end)}</span>
        </div>
      )}

      <button
        onClick={handleConfirm}
        disabled={loading}
        className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? '送信中...' : 'この内容で予約する'}
      </button>
    </div>
  )
}
