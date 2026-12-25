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

// 空き枠 + その枠で対応可能な担当者一覧（ランダムアサイン用）
export interface AvailableSlot extends TimeSlot {
  availableMemberIds: string[]
}

// 訪問予定（主催者が登録：この日にこの大学へ行く）
export interface VisitLink {
  id: string // vlink_<uuid>
  token: string // 公開URL用トークン
  university: string // 大学名
  visitDate: string // YYYY-MM-DD（JST暦日）
  startHour: number // 受付開始時（例: 10）
  endHour: number // 受付終了時（例: 17）
  slotMinutes: number // 1枠の長さ（分）
  memberIds: string[] // 訪問担当者（基本1人、複数可）
  locationMode: 'fixed' | 'guest' // 場所: 主催者が指定 / 相手に入力してもらう
  location?: string // locationMode='fixed' のときの場所
  title?: string // 管理用ラベル
  status: 'active' | 'disabled'
  createdAt: string
  updatedAt: string
}

// 対面アポの予約（学生団体1組 = 1件）
export interface Visit {
  id: string
  linkId: string // VisitLink.id への参照
  status: 'confirmed' | 'cancelled'
  guestName: string
  guestEmail: string
  guestOrg?: string // 団体名
  guestUniversity?: string // 大学名
  guestNote?: string
  selectedSlot: TimeSlot
  assignedMemberId: string // アサインされた担当者
  location: string // 確定した場所（主催者指定 or 相手入力）
  googleEventId: string | null
  createdAt: string
  updatedAt: string
}
