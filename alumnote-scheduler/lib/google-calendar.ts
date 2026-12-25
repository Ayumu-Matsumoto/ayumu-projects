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

export interface CalendarEvent {
  id: string
  summary: string
  start: string
  end: string
  selfResponse?: 'accepted' | 'declined' | 'tentative' | 'needsAction'
}

function getSelfResponse(
  attendees: { self?: boolean | null; email?: string | null; responseStatus?: string | null }[] | undefined,
  email: string
): CalendarEvent['selfResponse'] {
  const self = (attendees ?? []).find((a) => a.self || a.email === email)
  return (self?.responseStatus as CalendarEvent['selfResponse']) ?? undefined
}

// 稼働イベント（出勤/リモート）のみ取得。DWDで本人になりすまして自分のカレンダーを読む。
export async function getWorkingEvents(
  email: string,
  timeMin: string,
  timeMax: string
): Promise<CalendarEvent[]> {
  const auth = getAuth(email)
  const calendar = google.calendar({ version: 'v3', auth })

  const res = await calendar.events.list({
    calendarId: 'primary',
    timeMin,
    timeMax,
    singleEvents: true,
    orderBy: 'startTime',
  })

  const events = res.data.items ?? []
  return events
    .filter((e) => (e.summary ?? '').includes('出勤') || (e.summary ?? '').includes('リモート'))
    .map((e) => ({
      id: e.id ?? '',
      summary: e.summary ?? '',
      start: e.start?.dateTime ?? e.start?.date ?? '',
      end: e.end?.dateTime ?? e.end?.date ?? '',
    }))
}

// 稼働イベント以外の全予定を取得（既存予定の除外用）。本人の出欠(selfResponse)も付与する。
export async function getAllEvents(
  email: string,
  timeMin: string,
  timeMax: string
): Promise<CalendarEvent[]> {
  const auth = getAuth(email)
  const calendar = google.calendar({ version: 'v3', auth })

  const res = await calendar.events.list({
    calendarId: 'primary',
    timeMin,
    timeMax,
    singleEvents: true,
    orderBy: 'startTime',
  })

  const events = res.data.items ?? []
  return events
    .filter((e) => !(e.summary ?? '').includes('出勤') && !(e.summary ?? '').includes('リモート'))
    .map((e) => ({
      id: e.id ?? '',
      summary: e.summary ?? '',
      start: e.start?.dateTime ?? e.start?.date ?? '',
      end: e.end?.dateTime ?? e.end?.date ?? '',
      selfResponse: getSelfResponse(e.attendees ?? undefined, email),
    }))
}

export interface CreateEventOptions {
  summary: string
  description?: string
  start: string
  end: string
  attendeeEmails: string[]
  organizerEmail: string
}

// Google Meet付きイベントを作成する。
// DWD（ドメイン全体委任）が有効な場合: organizerEmailになりすまし、attendees付きでMeetリンクを生成。
// DWDが未設定の場合: サービスアカウントのカレンダーにattendees無しでイベント作成（Meetリンクなし）。
//   → メール送信で代替通知する。
export async function createEventWithMeet(
  options: CreateEventOptions
): Promise<{ eventId: string; meetLink: string }> {
  const requestId = `alumnote-${Date.now()}`
  const baseBody = {
    summary: options.summary,
    description: options.description,
    start: { dateTime: options.start, timeZone: 'Asia/Tokyo' },
    end: { dateTime: options.end, timeZone: 'Asia/Tokyo' },
    conferenceData: {
      createRequest: { requestId },
    },
  }

  // DWDモード: organizerEmailになりすましてそのメンバーのカレンダーにイベント作成
  const authWithSubject = getAuth(options.organizerEmail)
  const calWithSubject = google.calendar({ version: 'v3', auth: authWithSubject })

  try {
    const res = await calWithSubject.events.insert({
      calendarId: 'primary',
      conferenceDataVersion: 1,
      sendUpdates: 'all',
      requestBody: {
        ...baseBody,
        attendees: options.attendeeEmails.map((email) => ({ email })),
      },
    })
    const eventId = res.data.id ?? ''
    const meetLink =
      res.data.hangoutLink ??
      res.data.conferenceData?.entryPoints?.[0]?.uri ??
      ''
    return { eventId, meetLink }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const isDwdError =
      msg.includes('Domain-Wide Delegation') ||
      msg.includes('unauthorized_client') ||
      msg.includes('access_denied')
    if (!isDwdError) throw err

    // DWD未設定フォールバック: サービスアカウント自身のカレンダーにattendees無しで作成
    console.warn('[calendar] DWD not configured — creating event without attendees (no Meet link)')
    const authNoSubject = getAuth()
    const calNoSubject = google.calendar({ version: 'v3', auth: authNoSubject })
    const res = await calNoSubject.events.insert({
      calendarId: 'primary',
      conferenceDataVersion: 1,
      requestBody: {
        ...baseBody,
        conferenceData: {
          createRequest: { requestId: `${requestId}-fallback` },
        },
      },
    })
    return { eventId: res.data.id ?? '', meetLink: '' }
  }
}
