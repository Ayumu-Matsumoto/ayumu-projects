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

interface ConfirmationMailOptions {
  guestName: string
  guestEmail: string
  guestCompany?: string
  guestUniversity?: string
  memberEmails: string[]
  slotStart: string
  slotEnd: string
  meetLink: string
}

export async function sendGuestConfirmationMail(opts: ConfirmationMailOptions) {
  const subject = `【Alumnote】打ち合わせ日程確定のご連絡`
  const body = `
${opts.guestName} 様

この度はお時間をいただきありがとうございます。
以下の日程で打ち合わせが確定しました。

日時: ${formatJST(opts.slotStart)} 〜 ${formatJST(opts.slotEnd)}
Google Meet: ${opts.meetLink || '（追ってご連絡します）'}

当日はGoogle Meetのリンクよりご参加ください。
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

export async function sendInternalConfirmationMail(opts: ConfirmationMailOptions) {
  const orgName = opts.guestCompany || opts.guestName
  const subject = `【Alumnote Scheduler】予約確定: ${orgName}様_mtg`
  const body = `
予約が確定しました。

ゲスト: ${opts.guestName}
会社・団体: ${opts.guestCompany || '(未記入)'}
大学: ${opts.guestUniversity || '(未記入)'}
メール: ${opts.guestEmail}
日時: ${formatJST(opts.slotStart)} 〜 ${formatJST(opts.slotEnd)}
Google Meet: ${opts.meetLink || '(なし)'}
  `.trim()

  await transporter.sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
    to: opts.memberEmails.join(','),
    subject,
    text: body,
  })
}
