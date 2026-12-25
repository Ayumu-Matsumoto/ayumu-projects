import { google } from 'googleapis'
import path from 'path'

const SCOPES = ['https://www.googleapis.com/auth/calendar.events']

// subject を指定するとDWD（ドメイン全体委任）モードでそのユーザーとして動作する。
// 環境変数(本番)でも google-key.json(ローカル)でも、JWT + subject で統一する。
function getAuth(subject?: string) {
  const keyJson = process.env.GOOGLE_SERVICE_ACCOUNT_KEY
  const credentials = keyJson
    ? JSON.parse(keyJson)
    : JSON.parse(
        (require('fs') as typeof import('fs')).readFileSync(
          path.join(process.cwd(), 'google-key.json'),
          'utf-8'
        )
      )
  return new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: SCOPES,
    subject,
  })
}

export interface CreateVisitEventOptions {
  summary: string
  description?: string
  location: string // 対面の場所（カレンダーの「場所」欄に入る）
  start: string
  end: string
  attendeeEmails: string[]
  organizerEmail: string
}

// 対面アポの予定を作成する（Google Meet は付けず、場所を入れる）。
// DWD で担当者になりすまして、その人のカレンダーに予定を作成する。
export async function createVisitEvent(
  options: CreateVisitEventOptions
): Promise<{ eventId: string }> {
  const baseBody = {
    summary: options.summary,
    description: options.description,
    location: options.location,
    start: { dateTime: options.start, timeZone: 'Asia/Tokyo' },
    end: { dateTime: options.end, timeZone: 'Asia/Tokyo' },
  }

  // DWDモード: organizerEmail になりすまして担当者のカレンダーに作成
  const authWithSubject = getAuth(options.organizerEmail)
  const calWithSubject = google.calendar({ version: 'v3', auth: authWithSubject })

  try {
    const res = await calWithSubject.events.insert({
      calendarId: 'primary',
      sendUpdates: 'all',
      requestBody: {
        ...baseBody,
        attendees: options.attendeeEmails.map((email) => ({ email })),
      },
    })
    return { eventId: res.data.id ?? '' }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const isDwdError =
      msg.includes('Domain-Wide Delegation') ||
      msg.includes('unauthorized_client') ||
      msg.includes('access_denied')
    if (!isDwdError) throw err

    // DWD未設定フォールバック: サービスアカウント自身のカレンダーに attendees 無しで作成
    console.warn('[calendar] DWD not configured — creating event without attendees')
    const authNoSubject = getAuth()
    const calNoSubject = google.calendar({ version: 'v3', auth: authNoSubject })
    const res = await calNoSubject.events.insert({
      calendarId: 'primary',
      requestBody: baseBody,
    })
    return { eventId: res.data.id ?? '' }
  }
}
