import { redirect } from 'next/navigation'

// 旧「ゲスト情報入力でURL発行」画面は廃止。新しい予約リンク発行画面へ。
export default function NewBookingPage() {
  redirect('/admin/links')
}
