// Sends "create your password" emails: one at once for a single student, or in
// small batches for many, so the email provider's daily limit is respected.
// The queue lives in the users table, so it survives a restart.
import cron from "node-cron";
import { Op } from "sequelize";
import { User } from "../models/index.js";
import { SETUP_LINK_HOURS } from "../models/userModel.js";
import { sendEmail, canSendLinkEmails } from "../utils/sendEmail.js";
import { generateSetPasswordEmailTemplate } from "../utils/emailTemplates.js";
import { appUrl } from "../utils/appUrl.js";
import { emailFailureReason } from "../utils/emailFailure.js";

const PER_MINUTE = 20;
export const dailyLimit = () => Number(process.env.INVITE_DAILY_LIMIT) || 400;

// Students who may receive a setup link
export const pendingStudent = { role: "user", accountVerified: true, isActive: true, passwordSetAt: null };

export const sentInLastDay = () =>
  User.count({ where: { inviteSentAt: { [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });

// Creates a new link (older ones stop working) and emails it. Throws if the
// email could not be sent; the reason is also saved on the student.
export const sendSetupEmail = async (user) => {
  if (!canSendLinkEmails()) throw new Error("Email is not set up on this server");

  const token = user.generatePasswordSetupToken();
  await user.save();

  try {
    await sendEmail(
      user.email,
      "Create your library password",
      generateSetPasswordEmailTemplate(user.name, `${appUrl()}/password/setup/${token}`, SETUP_LINK_HOURS)
    );
  } catch (error) {
    user.set({ setupToken: null, setupTokenExpire: null, inviteError: emailFailureReason(error) });
    await user.save();
    throw error;
  }

  user.set({ inviteSentAt: new Date(), inviteQueuedAt: null, inviteError: null });
  await user.save();
};

// Problems with the mail server itself, not with one address
const isServerProblem = (error) =>
  ["EAUTH", "ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS"].includes(error.code) ||
  [421, 454, 535].includes(error.responseCode);

let running = false;

export const processInviteQueue = async () => {
  if (running || !canSendLinkEmails()) return;
  running = true;
  try {
    const room = Math.min(PER_MINUTE, dailyLimit() - (await sentInLastDay()));
    if (room <= 0) return;

    const students = await User.findAll({
      where: { ...pendingStudent, inviteQueuedAt: { [Op.ne]: null } },
      order: [["inviteQueuedAt", "ASC"], ["id", "ASC"]],
      limit: room,
    });

    for (const student of students) {
      try {
        await sendSetupEmail(student);
      } catch (error) {
        console.error(`❌ Setup email for user ${student.id} failed:`, error.message);
        // Stop and retry next minute if the mail server is the problem
        if (isServerProblem(error)) break;
        student.inviteQueuedAt = null;
        await student.save();
      }
    }
  } catch (error) {
    console.error("❌ Invite queue error:", error.message);
  } finally {
    running = false;
  }
};

export const startInviteQueue = () => {
  cron.schedule("* * * * *", processInviteQueue);
};
