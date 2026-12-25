import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const { password } = await req.json()
  const adminPassword = process.env.ADMIN_PASSWORD

  if (!adminPassword || password === adminPassword) {
    const res = NextResponse.json({ ok: true })
    res.cookies.set('admin_session', 'ok', {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7日間
      path: '/',
    })
    return res
  }

  return NextResponse.json({ error: 'パスワードが違います' }, { status: 401 })
}
