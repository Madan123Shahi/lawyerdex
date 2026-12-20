import { env } from "../config/env.js";

// Sends an email through Resend (https://resend.com) using plain fetch, so there is no extra dependency.
// With no RESEND_API_KEY (local development) the message is printed to the server log instead.
export async function sendMail({ to, subject, text }) {
  if (!env.RESEND_API_KEY) {
    console.log(`[mail:not-sent] to=${to} subject="${subject}"\n${text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: env.MAIL_FROM, to, subject, text }),
  });
  if (!res.ok)
    throw new Error(`Email provider error ${res.status}: ${await res.text()}`);
}

export const appUrl = () =>
  (env.APP_URL || env.CLIENT_ORIGIN).replace(/\/$/, "");
