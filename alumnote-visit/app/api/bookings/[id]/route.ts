import { NextRequest, NextResponse } from 'next/server'
import { readVisits, writeVisits } from '@/lib/data'
import { requireAdmin } from '@/lib/auth'

// 完了画面用に1件取得（visitId 指定。公開）
export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params
  const visits = await readVisits()
  const visit = visits.find((v) => v.id === id)
  if (!visit) {
    return NextResponse.json({ error: 'Visit not found' }, { status: 404 })
  }
  return NextResponse.json(visit)
}

// 管理用: ステータス変更（キャンセル等）
export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const { id } = await ctx.params
  const body = await req.json()
  const visits = await readVisits()
  const idx = visits.findIndex((v) => v.id === id)
  if (idx === -1) {
    return NextResponse.json({ error: 'Visit not found' }, { status: 404 })
  }
  const now = new Date().toISOString()
  if (body.status === 'cancelled' || body.status === 'confirmed') {
    visits[idx] = { ...visits[idx], status: body.status, updatedAt: now }
    await writeVisits(visits)
  }
  return NextResponse.json(visits[idx])
}
