// Transactional email. Two providers, picked from the environment:
//
//   SMTP (Nodemailer): SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM, optional SMTP_PORT (default 465).
//     For Gmail: SMTP_HOST=smtp.gmail.com, SMTP_USER=the account, SMTP_PASS=an app password, and
//     EMAIL_FROM="Nestly <hello@nestly.nyc>" (an address set up under "Send mail as" in that Gmail).
//   Resend: RESEND_API_KEY and EMAIL_FROM (a sender on a domain verified in Resend).
//
// SMTP wins when both are set. With neither, nothing is sent and the message is only logged,
// so local dev and demos keep working.

import nodemailer from "nodemailer";

const smtpConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.EMAIL_FROM);
const resendConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export const emailEnabled = () => smtpConfigured() || resendConfigured();

export type Mail = { to: string; subject: string; text: string; replyTo?: string };

let transport: ReturnType<typeof nodemailer.createTransport> | undefined;
let transportKey = "";

function smtpTransport() {
  const port = Number(process.env.SMTP_PORT) || 465;
  const key = [process.env.SMTP_HOST, port, process.env.SMTP_USER, process.env.SMTP_PASS].join("|");
  if (!transport || key !== transportKey) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 10_000,
      socketTimeout: 20_000,
    });
    transportKey = key;
  }
  return transport;
}

/** Never throws: a failed email must not fail the request that triggered it. */
export async function sendEmail(mail: Mail): Promise<boolean> {
  if (!emailEnabled()) {
    console.log(`[email] not configured, skipped: "${mail.subject}" -> ${mail.to}`);
    return false;
  }
  try {
    if (smtpConfigured()) {
      await smtpTransport().sendMail({ from: process.env.EMAIL_FROM, to: mail.to, subject: mail.subject, text: mail.text, replyTo: mail.replyTo });
      return true;
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text, reply_to: mail.replyTo }),
    });
    if (!res.ok) {
      console.error("[email] Resend rejected the message:", res.status, await res.text().catch(() => ""));
      return false;
    }
    return true;
  } catch (e) {
    console.error("[email] send failed:", e instanceof Error ? e.message : e);
    return false;
  }
}
