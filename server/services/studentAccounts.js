// Database rules shared by the student form and the file import.
import { Op } from "sequelize";
import { User } from "../models/index.js";

export const PROFILE_FIELDS = ["name", "email", "libraryNo", "course", "className", "dob", "gender", "bloodGroup", "mobile", "address"];

const profileOf = (values) => Object.fromEntries(PROFILE_FIELDS.map((field) => [field, values[field] ?? null]));

// A library number held only by a never-verified old sign-up is given up
const releaseLibraryNo = (libraryNo, exceptId, options = {}) =>
  User.update(
    { libraryNo: null },
    { ...options, where: { libraryNo, accountVerified: false, ...(exceptId ? { id: { [Op.ne]: exceptId } } : {}) } }
  );

// Returns a message if the email or library number is taken, otherwise null.
// `exceptId` is the student being edited (omit when creating).
export const findConflict = async ({ email, libraryNo }, exceptId) => {
  const byEmail = await User.findOne({ where: { email } });
  // A new student may take over an unfinished sign-up with the same email
  if (byEmail && byEmail.id !== exceptId && (exceptId || byEmail.accountVerified)) {
    return "A user with this email already exists";
  }
  const byLibraryNo = await User.findOne({
    where: { libraryNo, accountVerified: true, ...(exceptId ? { id: { [Op.ne]: exceptId } } : {}) },
  });
  if (byLibraryNo) return `Library Number ${libraryNo} already belongs to another account`;
  return null;
};

// Creates a student with no password. Call findConflict first.
export const createStudentAccount = async (values) => {
  await releaseLibraryNo(values.libraryNo);
  const existing = await User.scope("withPassword").findOne({ where: { email: values.email, accountVerified: false } });
  const user = existing || User.build({ email: values.email });
  user.set({
    ...profileOf(values),
    role: "user",
    accountVerified: true,
    isActive: true,
    password: null,
    passwordSetAt: null,
    verificationCode: null,
    verificationCodeExpire: null,
    resetPasswordToken: null,
    resetPasswordExpire: null,
  });
  await user.save();
  return user;
};

export const updateStudentProfile = async (user, values, options = {}) => {
  await releaseLibraryNo(values.libraryNo, user.id, options);
  const emailChanged = user.email !== values.email;
  user.set(profileOf(values));
  // Links already sent to the old address must stop working
  if (emailChanged) {
    user.set({
      setupToken: null,
      setupTokenExpire: null,
      resetPasswordToken: null,
      resetPasswordExpire: null,
      inviteQueuedAt: null,
      inviteSentAt: null,
      inviteError: null,
    });
  }
  await user.save(options);
  return { user, emailChanged };
};
