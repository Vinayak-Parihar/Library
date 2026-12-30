import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";
import { COLLEGE_NAME } from "./college.js";
import { LOGO_CID } from "./emailTemplates.js";

const LOGO_FILE = fileURLToPath(new URL("../assets/college-logo.png", import.meta.url));

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT || 465),
  secure: Number(process.env.SMTP_PORT || 465) === 465,
  family: 4,
  // Without these a silent mail server keeps a request waiting for minutes
  connectionTimeout: 15000,
  greetingTimeout: 10000,
  socketTimeout: 20000,
  auth: {
    user: process.env.SMTP_EMAIL,
    pass: process.env.SMTP_PASSWORD,
  },
});

// Dev mode: with no SMTP credentials, emails are printed to the console instead of sent.
const isConsoleEmail = () => !process.env.SMTP_EMAIL || !process.env.SMTP_PASSWORD;

// Setup and reset links must never be written to a production log
export const canSendLinkEmails = () => !isConsoleEmail() || process.env.NODE_ENV !== "production";

const htmlToText = (html = "") =>
  String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const verifyEmailConnection = async () => {
  if (isConsoleEmail()) {
    console.log("📧 SMTP not configured: emails (password links, reminders) will be printed to this console");
    return;
  }
  try {
    await transporter.verify();
    console.log("✅ Gmail SMTP connection successful");
  } catch (error) {
    console.error("❌ Gmail SMTP connection failed:", error.message);
  }
};

export const sendEmail = async (emailOrOptions, subject, message) => {
  let to;
  let sub;
  let html;

  if (typeof emailOrOptions === "object" && emailOrOptions !== null) {
    to = emailOrOptions.email;
    sub = emailOrOptions.subject;
    html = emailOrOptions.message;
  } else {
    to = emailOrOptions;
    sub = subject;
    html = message;
  }

  if (isConsoleEmail()) {
    console.log("\n================ 📧 EMAIL (console mode) ================");
    console.log(`To:      ${to}`);
    console.log(`Subject: ${sub}`);
    console.log(`Body:    ${htmlToText(html)}`);
    console.log("=========================================================\n");
    return { messageId: "console" };
  }

  const info = await transporter.sendMail({
    from: `"${COLLEGE_NAME}" <${process.env.SMTP_EMAIL}>`,
    to,
    subject: sub,
    html,
    // Sent inside the email, so it shows even when the website cannot be reached
    attachments: html?.includes(`cid:${LOGO_CID}`)
      ? [{ filename: "college-logo.png", path: LOGO_FILE, cid: LOGO_CID }]
      : [],
  });

  console.log("✅ Email sent:", info.messageId);

  return info;
};
