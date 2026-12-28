// import nodeMailer from "nodemailer";

// let transporter = null;

// const getTransporter = () => {
//   if (transporter) return transporter;

//   transporter = nodeMailer.createTransport({
//   host: "smtp.gmail.com",
//   port: 465,
//   secure: true,
//   family: 4,
//   auth: {
//     user: process.env.SMTP_EMAIL,
//     pass: process.env.SMTP_PASSWORD,
//   },
// });

//   return transporter;
// };

// export const verifyEmailConnection = () => {
//   getTransporter().verify((error) => {
//     if (error) {
//       console.error("❌ SMTP connection failed:", error.message);
//     } else {
//       console.log("✅ SMTP server ready");
//     }
//   });
// };

// export const sendEmail = async (emailOrOptions, subject, message) => {
//   let to, sub, html;

//   if (typeof emailOrOptions === "object" && emailOrOptions !== null) {
//     to   = emailOrOptions.email;
//     sub  = emailOrOptions.subject;
//     html = emailOrOptions.message;
//   } else {
//     to   = emailOrOptions;
//     sub  = subject;
//     html = message;
//   }

//   return await getTransporter().sendMail({
//   from: `"PCMCS" <${process.env.SMTP_EMAIL}>`,
//   to,
//   subject: sub,
//   html,
// });
// }



// import { Resend } from "resend";

// const resend = new Resend(process.env.RESEND_API_KEY);

// export const verifyEmailConnection = async () => {
//   if (!process.env.RESEND_API_KEY) {
//     console.error("❌ RESEND_API_KEY is missing");
//     return;
//   }

//   console.log("✅ Resend email service configured");
// };

// export const sendEmail = async (emailOrOptions, subject, message) => {
//   let to, sub, html;

//   if (typeof emailOrOptions === "object" && emailOrOptions !== null) {
//     to = emailOrOptions.email;
//     sub = emailOrOptions.subject;
//     html = emailOrOptions.message;
//   } else {
//     to = emailOrOptions;
//     sub = subject;
//     html = message;
//   }

//   if (!process.env.RESEND_API_KEY) {
//     throw new Error("RESEND_API_KEY is missing");
//   }

//   const { data, error } = await resend.emails.send({
//     from: "PCMCS <onboarding@resend.dev>",
//     to,
//     subject: sub,
//     html,
//   });

//   if (error) {
//     console.error("❌ Resend email error:", error);
//     throw new Error(error.message);
//   }

//   console.log("✅ Email sent through Resend:", data?.id);

//   return data;
// };


import nodemailer from "nodemailer";
import { COLLEGE_NAME } from "./college.js";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT || 465),
  secure: Number(process.env.SMTP_PORT || 465) === 465,
  family: 4,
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
  });

  console.log("✅ Email sent:", info.messageId);

  return info;
};
