import { NextRequest, NextResponse } from 'next/server'
import { readMembers, writeMembers } from '@/lib/data'
import { v4 as uuidv4 } from 'uuid'
import { requireAdmin } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const members = await readMembers()
  return NextResponse.json(members)
}

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req)
  if (denied) return denied

  const body = await req.json()
  const { name, email } = body

  if (!name || !email) {
    return NextResponse.json({ error: 'name and email are required' }, { status: 400 })
  }

  const members = await readMembers()
  const now = new Date().toISOString()
  const newMember = {
    id: `mbr_${uuidv4()}`,
    name,
    email,
    status: 'active' as const,
    createdAt: now,
    updatedAt: now,
  }

  await writeMembers([...members, newMember])
  return NextResponse.json(newMember, { status: 201 })
}
