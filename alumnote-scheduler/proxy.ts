import { NextRequest, NextResponse } from 'next/server'

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (!pathname.startsWith('/admin')) {
    return NextResponse.next()
  }

  // ログインページ自体はスルー
  if (pathname === '/admin/login') {
    return NextResponse.next()
  }

  const adminPassword = process.env.ADMIN_PASSWORD
  if (!adminPassword) {
    return NextResponse.next()
  }

  // セッションクッキーを確認
  const session = req.cookies.get('admin_session')
  if (session?.value === 'ok') {
    return NextResponse.next()
  }

  // 未認証ならログインページへリダイレクト
  return NextResponse.redirect(new URL('/admin/login', req.url))
}

export const config = {
  matcher: ['/admin/:path*'],
}
