'use client'

import { useState, useEffect } from 'react'
import type { Member, BookingLink, DurationMinutes } from '@/types'

const inputClass =
  'w-full rounded-lg border-0 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500 transition'

export default function LinksPage() {
  const [members, setMembers] = useState<Member[]>([])
  const [links, setLinks] = useState<BookingLink[]>([])
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([])
  const [durationMinutes, setDurationMinutes] = useState<DurationMinutes>(30)
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copiedId, setCopiedId] = useState('')

  async function fetchData() {
    const [mRes, lRes] = await Promise.all([fetch('/api/members'), fetch('/api/links')])
    setMembers(await mRes.json())
    setLinks(await lRes.json())
  }

  useEffect(() => {
    fetchData()
  }, [])

  function toggleMember(id: string) {
    setSelectedMemberIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (selectedMemberIds.length === 0) {
      setError('対象メンバーを1人以上選んでください')
      return
    }
    setLoading(true)
    const res = await fetch('/api/links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberIds: selectedMemberIds, durationMinutes, title }),
    })
    setLoading(false)
    if (!res.ok) {
      const d = await res.json()
      setError(d.error ?? 'エラーが発生しました')
      return
    }
    setSelectedMemberIds([])
    setTitle('')
    fetchData()
  }

  async function toggleStatus(link: BookingLink) {
    const next = link.status === 'active' ? 'disabled' : 'active'
    await fetch(`/api/links/${link.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    })
    fetchData()
  }

  function copyUrl(token: string, id: string) {
    navigator.clipboard.writeText(`${window.location.origin}/schedule/${token}`)
    setCopiedId(id)
    setTimeout(() => setCopiedId(''), 1500)
  }

  const activeMembers = members.filter((m) => m.status === 'active')
  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? '?'

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold tracking-tight text-slate-900">予約リンク</h1>

      <form onSubmit={handleSubmit} className="mb-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="mb-4 text-sm font-semibold text-slate-700">新しいリンクを発行</h2>
        {error && (
          <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 ring-1 ring-inset ring-red-100">
            {error}
          </p>
        )}

        <div className="mb-4">
          <label className="mb-2 block text-sm font-medium text-slate-700">対象メンバー（複数選択可）</label>
          {activeMembers.length === 0 ? (
            <p className="text-sm text-slate-500">有効なメンバーがいません。先にメンバー管理で追加してください。</p>
          ) : (
            <div className="flex flex-col gap-2">
              {activeMembers.map((m) => {
                const checked = selectedMemberIds.includes(m.id)
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm ring-1 transition ${
                      checked ? 'bg-indigo-50 ring-indigo-200' : 'bg-slate-50 ring-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <input type="checkbox" checked={checked} onChange={() => toggleMember(m.id)} className="accent-indigo-600" />
                    <span className="font-medium text-slate-900">{m.name}</span>
                    <span className="text-xs text-slate-400">{m.email}</span>
                  </label>
                )
              })}
            </div>
          )}
        </div>

        <div className="mb-4">
          <label className="mb-2 block text-sm font-medium text-slate-700">所要時間</label>
          <div className="flex gap-2">
            {([15, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDurationMinutes(d)}
                className={`rounded-lg px-4 py-2 text-sm font-medium ring-1 transition ${
                  durationMinutes === d
                    ? 'bg-indigo-600 text-white ring-indigo-600'
                    : 'bg-white text-slate-700 ring-slate-200 hover:ring-indigo-300'
                }`}
              >
                {d}分
              </button>
            ))}
          </div>
        </div>

        <div className="mb-4">
          <label className="mb-1.5 block text-sm font-medium text-slate-700">ラベル（任意・管理用）</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例：採用説明会用" className={inputClass} />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
        >
          リンクを発行する
        </button>
      </form>

      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {links.length === 0 && <p className="p-5 text-sm text-slate-500">まだリンクがありません</p>}
        {links.map((link) => (
          <div key={link.id} className="px-5 py-4">
            <div className="mb-2 flex items-center gap-2.5">
              <span className="text-sm font-semibold text-slate-900">{link.title || '（ラベルなし）'}</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{link.durationMinutes}分</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  link.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {link.status === 'active' ? '有効' : '無効'}
              </span>
              <button onClick={() => toggleStatus(link)} className="ml-auto text-xs font-medium text-indigo-600 hover:underline">
                {link.status === 'active' ? '無効化' : '有効化'}
              </button>
            </div>
            <div className="mb-2.5 text-xs text-slate-500">対象: {link.memberIds.map(memberName).join('、')}</div>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-indigo-700 ring-1 ring-inset ring-slate-200">
                {`${typeof window !== 'undefined' ? window.location.origin : ''}/schedule/${link.token}`}
              </code>
              <button
                onClick={() => copyUrl(link.token, link.id)}
                className="whitespace-nowrap rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200"
              >
                {copiedId === link.id ? 'コピーしました' : 'コピー'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
