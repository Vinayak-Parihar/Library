// What the Admin sees about a student's account
import { SETUP_LINK_HOURS } from "./studentFields";

const linkExpired = (student) =>
  Date.now() - new Date(student.inviteSentAt).getTime() > SETUP_LINK_HOURS * 3600 * 1000;

export const studentStatus = (student) => {
  if (student.isActive === false) return { key: "deactivated", label: "Deactivated", detail: "" };
  if (student.passwordSet) return { key: "active", label: "Active", detail: "" };

  let detail = "Setup email not sent";
  if (student.inviteQueuedAt) detail = "Setup email waiting to be sent";
  else if (student.inviteError) detail = "Setup email failed";
  else if (student.inviteSentAt) {
    detail = linkExpired(student)
      ? "Setup link expired"
      : `Setup email sent ${new Date(student.inviteSentAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
  }
  return { key: "pending", label: "Pending", detail };
};

// Students who should get a new setup email
export const needsInvite = (student) =>
  student.role === "user" &&
  student.isActive !== false &&
  !student.passwordSet &&
  !student.inviteQueuedAt &&
  (!student.inviteSentAt || linkExpired(student));
