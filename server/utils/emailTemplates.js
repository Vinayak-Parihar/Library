import { COLLEGE_NAME } from "./college.js";

// Email programs such as Gmail and Outlook do not show SVG, so emails carry a PNG
// copy of the logo. sendEmail attaches it to any message that uses this address.
export const LOGO_CID = "college-logo";
const logo = `<img src="cid:${LOGO_CID}" width="80" height="76" alt="College logo" style="display: block; margin-bottom: 16px;" />`;

export function generateForgotPasswordEmailTemplate(resetPasswordUrl) {
  return `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
      ${logo}
      <h2 style="color: #333;">🔐 Password Reset Request</h2>
      
      <p>Hello,</p>
      
      <p>
        You requested to reset your password for your library account at <b>${COLLEGE_NAME}</b>.
      </p>
      
      <p>
        Click the button below to reset your password:
      </p>
      
      <a href="${resetPasswordUrl}" 
         style="
           display: inline-block;
           padding: 10px 20px;
           background-color: #4CAF50;
           color: white;
           text-decoration: none;
           border-radius: 5px;
           margin-top: 10px;
         ">
         Reset Password
      </a>
      
      <p style="margin-top: 20px;">
        Or copy and paste this link in your browser:
      </p>
      
      <p style="color: blue;">${resetPasswordUrl}</p>
      
      <p style="margin-top: 20px;">
        ⚠️ This link works once and expires in 10 minutes.
      </p>
      
      <p>If you did not request this, please ignore this email.</p>
      
      <br/>
      <p>Thanks,</p>
      <p><b>Library, ${COLLEGE_NAME}</b></p>
    </div>
  `;
}

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Sent when the Admin creates a student account. The link is repeated as text
// so it can be copied.
export function generateSetPasswordEmailTemplate(name, setupUrl, hours) {
  return `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
      ${logo}
      <h2 style="color: #333;">Your library account</h2>
      <p>Hello ${escapeHtml(name)},</p>
      <p>The library of ${COLLEGE_NAME} has created an account for you. Create your password to start using it.</p>
      <a href="${setupUrl}"
         style="display: inline-block; padding: 10px 20px; background-color: #f97316; color: white; text-decoration: none; border-radius: 5px; margin-top: 10px;">
         Create Password
      </a>
      <p style="margin-top: 20px;">Or copy and paste this link in your browser:</p>
      <p style="color: blue;">${setupUrl}</p>
      <p style="margin-top: 20px;">This link works once and expires in ${hours} hours. If it has expired, ask the library to send it again.</p>
      <p>After that, log in with this email address and your password.</p>
      <p>Thanks,<br/><b>Library, ${COLLEGE_NAME}</b></p>
    </div>
  `;
}

export function generateDueReminderEmailTemplate(name, title, author, dueDate) {
  return `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
      ${logo}
      <h2 style="color: #333;">Library book due reminder</h2>
      <p>Hello ${escapeHtml(name)},</p>
      <p>This is a reminder that your borrowed book:</p>
      <p>📖 <b>${escapeHtml(title)}</b> by ${escapeHtml(author)}</p>
      <p>is due on: <b>${dueDate.toDateString()}</b></p>
      <p>Please return it on time to avoid late fees.</p>
      <p>Thanks,<br/><b>Library, ${COLLEGE_NAME}</b></p>
    </div>
  `;
}
