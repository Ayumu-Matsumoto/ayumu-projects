'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { AvailableSlot } from '@/types'

interface Props {
  slots: AvailableSlot[]
  token: string
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']

function jstDateKey(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Tokyo' })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })
}

function formatDayLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d, 12))
  return `${m}月${d}日(${WEEKDAYS[date.getUTCDay()]})`
}

function jstTodayKey(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date())
}

const inputClass =
  'w-full rounded-lg border-0 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500 transition'

export default function SlotPicker({ slots, token }: Props) {
  const router = useRouter()
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null)
  const [selected, setSelected] = useState<AvailableSlot | null>(null)
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestCompany, setGuestCompany] = useState('')
  const [guestUniversity, setGuestUniversity] = useState('')
  const [guestNote, setGuestNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const slotsByDate = new Map<string, AvailableSlot[]>()
  for (const s of slots) {
    const k = jstDateKey(s.start)
    const arr = slotsByDate.get(k) ?? []
    arr.push(s)
    slotsByDate.set(k, arr)
  }

  const todayKey = jstTodayKey()
  const [ty, tm, td] = todayKey.split('-').map(Number)
  const base = Date.UTC(ty, tm - 1, td, 12)
  const days = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(base + i * 86400000)
    const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(date)
    return { key, weekday: date.getUTCDay(), dayNum: date.getUTCDate(), has: slotsByDate.has(key) }
  })
  const leadingBlanks = days[0].weekday

  const daySlots = selectedDateKey ? slotsByDate.get(selectedDateKey) ?? [] : []

  function selectDate(key: string) {
    setSelectedDateKey(key)
    setSelected(null)
  }

  async function handleConfirm() {
    if (!guestName || !guestEmail) {
      setError('お名前とメールアドレスを入力してください')
      return
    }
    if (!selected) {
      setError('ご希望の日時を選んでください')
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
        guestCompany,
        guestUniversity,
        guestNote,
        selectedSlot: { start: selected.start, end: selected.end },
      }),
    })
    setLoading(false)
    if (!res.ok) {
      const d = await res.json()
      setError(d.error ?? '確定に失敗しました。もう一度お試しください。')
      return
    }
    const booking = await res.json()
    router.push(`/schedule/${token}/confirm?bookingId=${booking.id}`)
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">会社・団体名</label>
            <input type="text" value={guestCompany} onChange={(e) => setGuestCompany(e.target.value)} className={inputClass} placeholder="株式会社〇〇／〇〇サークル など" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">大学名</label>
            <input type="text" value={guestUniversity} onChange={(e) => setGuestUniversity(e.target.value)} className={inputClass} placeholder="〇〇大学（学生団体の方）" />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">備考</label>
          <textarea value={guestNote} onChange={(e) => setGuestNote(e.target.value)} rows={2} className={inputClass} placeholder="ご相談内容など（任意）" />
        </div>
      </div>

      <div className="mt-7">
        <label className="mb-3 block text-sm font-medium text-slate-700">ご希望の日程</label>
        {slots.length === 0 ? (
          <div className="rounded-xl bg-slate-50 py-10 text-center text-sm text-slate-400 ring-1 ring-inset ring-slate-100">
            現在ご利用可能な日程がありません。
            <br />
            担当者にお問い合わせください。
          </div>
        ) : (
          <>
            <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
              <div className="mb-1 grid grid-cols-7 gap-1">
                {WEEKDAYS.map((w, i) => (
                  <div
                    key={w}
                    className={`py-1 text-center text-xs font-medium ${i === 0 ? 'text-red-400' : i === 6 ? 'text-blue-400' : 'text-slate-400'}`}
                  >
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: leadingBlanks }).map((_, i) => (
                  <div key={`b${i}`} />
                ))}
                {days.map((d) => {
                  const active = selectedDateKey === d.key
                  return (
                    <button
                      key={d.key}
                      type="button"
                      disabled={!d.has}
                      onClick={() => selectDate(d.key)}
                      className={`flex aspect-square items-center justify-center rounded-lg text-sm font-medium transition ${
                        active
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : d.has
                            ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100 hover:bg-indigo-100'
                            : 'text-slate-300'
                      }`}
                    >
                      {d.dayNum}
                    </button>
                  )
                })}
              </div>
            </div>

            {selectedDateKey ? (
              daySlots.length > 0 ? (
                <div className="mt-4">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {formatDayLabel(selectedDateKey)} の空き時間
                  </h3>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {daySlots.map((slot) => {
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
                </div>
              ) : null
            ) : (
              <p className="mt-4 text-center text-sm text-slate-400">カレンダーから日付を選んでください</p>
            )}
          </>
        )}
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 ring-1 ring-inset ring-red-100">{error}</p>
      )}

      {selected && (
        <div className="mt-5 rounded-lg bg-indigo-50 px-4 py-3 text-sm text-indigo-900 ring-1 ring-inset ring-indigo-100">
          選択中：<span className="font-semibold">{formatDayLabel(selectedDateKey!)} {formatTime(selected.start)}〜{formatTime(selected.end)}</span>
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
