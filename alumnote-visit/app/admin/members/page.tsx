'use client'

import { useState, useEffect } from 'react'
import type { Member } from '@/types'

const inputClass =
  'w-full rounded-lg border-0 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500 transition'

export default function MembersPage() {
  const [members, setMembers] = useState<Member[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function fetchMembers() {
    const res = await fetch('/api/members')
    setMembers(await res.json())
  }

  useEffect(() => {
    fetchMembers()
  }, [])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const res = await fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email }),
    })
    setLoading(false)
    if (!res.ok) {
      const d = await res.json()
      setError(d.error ?? 'エラーが発生しました')
      return
    }
    setName('')
    setEmail('')
    fetchMembers()
  }

  async function toggleStatus(member: Member) {
    const next = member.status === 'active' ? 'inactive' : 'active'
    await fetch(`/api/members/${member.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    })
    fetchMembers()
  }

  async function handleDelete(id: string) {
    if (!confirm('このメンバーを削除しますか？')) return
    await fetch(`/api/members/${id}`, { method: 'DELETE' })
    fetchMembers()
  }

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold tracking-tight text-slate-900">メンバー管理</h1>

      <form onSubmit={handleAdd} className="mb-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">メンバーを追加</h2>
        {error && (
          <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 ring-1 ring-inset ring-red-100">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          <input type="text" placeholder="名前" value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} />
          <input type="email" placeholder="メールアドレス" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} />
          <button
            type="submit"
            disabled={loading}
            className="whitespace-nowrap rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
          >
            追加
          </button>
        </div>
      </form>

      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {members.length === 0 && <p className="p-5 text-sm text-slate-500">メンバーがいません</p>}
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3 px-5 py-3.5">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-slate-900">{m.name}</div>
              <div className="truncate text-xs text-slate-500">{m.email}</div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                m.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {m.status === 'active' ? '有効' : '無効'}
            </span>
            <button onClick={() => toggleStatus(m)} className="text-xs font-medium text-indigo-600 hover:underline">
              {m.status === 'active' ? '無効化' : '有効化'}
            </button>
            <button onClick={() => handleDelete(m.id)} className="text-xs font-medium text-red-500 hover:underline">
              削除
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
