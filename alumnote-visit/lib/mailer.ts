import nodemailer from 'nodemailer'

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
  port: Number(process.env.SMTP_PORT ?? 587),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
})

function formatJST(iso: string): string {
  return new Date(iso).toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatEndTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })
}

interface VisitMailOptions {
  guestName: string
  guestEmail: string
  guestOrg?: string
  guestUniversity?: string
  memberEmails: string[]
  slotStart: string
  slotEnd: string
  location: string
}

export async function sendGuestVisitMail(opts: VisitMailOptions) {
  const subject = `【Alumnote】対面アポイント確定のご連絡`
  const body = `
${opts.guestName} 様

この度はお時間をいただきありがとうございます。
以下の通り、対面でのアポイントが確定しました。

日時: ${formatJST(opts.slotStart)} 〜 ${formatEndTime(opts.slotEnd)}
場所: ${opts.location}

当日はお気をつけてお越しください。
よろしくお願いいたします。

---
Alumnote
  `.trim()

  await transporter.sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
    to: opts.guestEmail,
    subject,
    text: body,
  })
}

export async function sendInternalVisitMail(opts: VisitMailOptions) {
  const orgName = opts.guestOrg || opts.guestName
  const subject = `【Alumnote 訪問】対面アポ確定: ${orgName}`
  const body = `
対面アポが確定しました。

ゲスト: ${opts.guestName}
団体: ${opts.guestOrg || '(未記入)'}
大学: ${opts.guestUniversity || '(未記入)'}
メール: ${opts.guestEmail}
日時: ${formatJST(opts.slotStart)} 〜 ${formatEndTime(opts.slotEnd)}
場所: ${opts.location}
  `.trim()

  await transporter.sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
    to: opts.memberEmails.join(','),
    subject,
    text: body,
  })
}
