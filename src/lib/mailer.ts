import nodemailer from "nodemailer";

function smtpConfig() {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  const port = Number(process.env.SMTP_PORT ?? "587");
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM ?? "sistepos@localhost";
  const to = process.env.CORTE_EMAIL_TO;
  return { host, port, secure: process.env.SMTP_SECURE === "true", user, pass, from, to };
}

export function isSmtpConfigured() {
  return Boolean(smtpConfig());
}

export async function sendCorteEmail(input: { subject: string; text: string; to?: string }) {
  const cfg = smtpConfig();
  const to = (input.to ?? cfg?.to ?? "").trim();
  if (!cfg || !to) return { sent: false, reason: "smtp_not_configured" as const };
  const transport = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    ...(cfg.user ? { auth: { user: cfg.user, pass: cfg.pass ?? "" } } : {}),
  });
  await transport.sendMail({ from: cfg.from, to, subject: input.subject, text: input.text });
  return { sent: true, reason: "sent" as const };
}
