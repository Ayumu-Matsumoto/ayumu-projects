import { NextRequest, NextResponse } from 'next/server'

// 管理用APIの「門番」。
// ログイン済み（admin_session クッキーが 'ok'）でなければ 401 を返して追い返す。
// ADMIN_PASSWORD が未設定のローカル開発環境では素通りさせる（開発しやすさのため）。
//
// 使い方（各管理APIの先頭で）:
//   const denied = requireAdmin(req)
//   if (denied) return denied
export function requireAdmin(req: NextRequest): NextResponse | null {
  // 本番では ADMIN_PASSWORD が設定されている。未設定 = ローカル開発なので素通り。
  if (!process.env.ADMIN_PASSWORD) return null

  const session = req.cookies.get('admin_session')?.value
  if (session !== 'ok') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return null
}
