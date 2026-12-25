export interface Member {
  id: string
  name: string
  email: string
  status: 'active' | 'inactive'
  createdAt: string
  updatedAt: string
}

export interface TimeSlot {
  start: string // ISO 8601
  end: string
}

export type DurationMinutes = 15 | 30

// 管理者が発行する「予約枠の設定」。1本のリンクに複数の Booking がぶら下がる。
export interface BookingLink {
  id: string // link_<uuid>（不変・外部キー）
  token: string // 公開URL用ランダムトークン（検索キー）
  memberIds: string[] // 対象メンバープール
  durationMinutes: DurationMinutes
  title?: string // 管理用ラベル（任意）
  status: 'active' | 'disabled'
  createdAt: string
  updatedAt: string
}

// ゲスト1人 = 1件の申し込み。申込＝即確定なので pending は持たない。
export interface Booking {
  id: string
  linkId: string // BookingLink.id への参照
  status: 'confirmed' | 'cancelled'
  guestName: string
  guestEmail: string
  guestCompany?: string
  guestUniversity?: string
  guestNote?: string
  selectedSlot: TimeSlot
  assignedMemberId: string // ランダムにアサインされた担当者1名
  googleMeetLink: string | null
  googleEventId: string | null
  createdAt: string
  updatedAt: string
}

export type BookingStatus = Booking['status']

// 空き枠 + その枠で対応可能なメンバー一覧（ランダムアサイン用）
export interface AvailableSlot extends TimeSlot {
  availableMemberIds: string[]
}
