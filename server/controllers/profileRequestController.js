// Students ask to change their details (authRoutes.js); an Admin decides (userRouter.js).
import { Op } from "sequelize";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { sequelize } from "../database/db.js";
import { Notification, ProfileRequest, User } from "../models/index.js";
import { parseId } from "../utils/parseId.js";
import { FIELD_LABELS, validateProfileEdit } from "../utils/studentFields.js";
import { updateStudentProfile } from "../services/studentAccounts.js";

// The signed-in person's own details and latest request, for "View profile"
export const getMyProfile = catchAsyncErrors(async (req, res) => {
  const request =
    req.user.role === "user"
      ? await ProfileRequest.findOne({ where: { userId: req.user.id }, order: [["id", "DESC"]] })
      : null;
  res.status(200).json({ success: true, profile: req.user.profileJSON(), request });
});

// Only the signed-in student's own record can be named: there is no id to tamper with
export const submitProfileRequest = catchAsyncErrors(async (req, res, next) => {
  if (req.user.role !== "user") return next(new ErrorHandler("Only students can request changes", 403));

  const result = await sequelize.transaction(async (transaction) => {
    // Locking the student keeps it to one pending request even if two arrive together
    const student = await User.findByPk(req.user.id, { transaction, lock: transaction.LOCK.UPDATE });
    const pending = await ProfileRequest.findOne({ where: { userId: student.id, status: "pending" }, transaction });

    const { changes, errors } = validateProfileEdit(student.get(), req.body ?? {});
    if (errors.length) throw new ErrorHandler(errors.join(". "), 400);

    if (!Object.keys(changes).length) {
      if (!pending) throw new ErrorHandler("Nothing was changed", 400);
      // Putting every value back cancels the request
      await pending.destroy({ transaction });
      return { message: "Your request was withdrawn", request: null };
    }

    if (pending) {
      await pending.update({ changes }, { transaction });
      return { message: "Your request was updated", request: pending };
    }

    const request = await ProfileRequest.create({ userId: student.id, changes }, { transaction });
    await Notification.create(
      {
        message: `${student.name} (Library No ${student.libraryNo ?? "not set"}) asked to change their details`,
        type: "profile_request",
        forRole: "admin",
      },
      { transaction }
    );
    return { message: "Sent to the library for approval", request };
  });

  res.status(200).json({ success: true, ...result });
});

const STATUSES = ["pending", "approved", "rejected"];

const countByStatus = async () => {
  const counts = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  for (const row of await ProfileRequest.count({ group: ["status"] })) counts[row.status] = row.count;
  return counts;
};

export const countProfileRequests = catchAsyncErrors(async (req, res) => {
  res.status(200).json({ success: true, counts: await countByStatus() });
});

export const PAGE_SIZES = [5, 10, 25, 50, 100];
const DEFAULT_PAGE_SIZE = 10;

// What the Admin sees of one request
const adminView = (request) => {
  const pending = request.status === "pending";
  return {
    id: request.id,
    status: request.status,
    createdAt: request.createdAt,
    reviewedAt: request.reviewedAt,
    note: request.note,
    student: {
      id: request.user.id,
      name: request.user.name,
      libraryNo: request.user.libraryNo,
      email: request.user.email,
    },
    // While waiting, "current" is read now, so the Admin sees what approving would
    // replace. Afterwards it is the value saved with the decision (left out if none was)
    changes: Object.entries(request.changes).map(([field, requested]) => {
      const source = pending ? request.user : request.oldValues;
      return { field, current: source ? (source[field] ?? null) : undefined, requested };
    }),
  };
};

// A value as the screen shows it, so that it can be searched as it is read
const asShown = (field, value) => {
  if (!value) return "Not added";
  if (field !== "dob") return value;
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  });
};

// Every word typed must appear somewhere: the student, a changed field, or its old or new value
const matches = ({ student, changes }, words) => {
  const text = [
    student.name,
    student.libraryNo,
    student.email,
    ...changes.flatMap(({ field, current, requested }) => [
      FIELD_LABELS[field],
      current === undefined ? "" : asShown(field, current),
      asShown(field, requested),
    ]),
  ]
    .join(" ")
    .toLowerCase();
  return words.every((word) => text.includes(word));
};

// One page of requests: ?status=pending&page=1&limit=10&search=
export const listProfileRequests = catchAsyncErrors(async (req, res, next) => {
  const status = req.query.status ?? "pending";
  if (!STATUSES.includes(status)) return next(new ErrorHandler("Unknown request status", 400));

  const limit = PAGE_SIZES.includes(Number(req.query.limit)) ? Number(req.query.limit) : DEFAULT_PAGE_SIZE;
  const search = typeof req.query.search === "string" ? req.query.search.slice(0, 100) : "";
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const query = {
    where: { status },
    include: [{ model: User, as: "user" }],
    // Waiting requests: oldest first. Decided ones: latest decision first
    order: status === "pending" ? [["createdAt", "ASC"], ["id", "ASC"]] : [["reviewedAt", "DESC"], ["id", "DESC"]],
  };

  // A page past the end (its last request was just decided) becomes the last page
  const pageFor = (total) =>
    Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), Math.max(Math.ceil(total / limit), 1));

  let total, page, requests;
  if (words.length) {
    // Old values and field names are not columns the database can search, so it is done here
    const found = (await ProfileRequest.findAll(query)).map(adminView).filter((item) => matches(item, words));
    total = found.length;
    page = pageFor(total);
    requests = found.slice((page - 1) * limit, page * limit);
  } else {
    total = await ProfileRequest.count({ where: query.where });
    page = pageFor(total);
    requests = (await ProfileRequest.findAll({ ...query, offset: (page - 1) * limit, limit })).map(adminView);
  }

  res.status(200).json({ success: true, counts: await countByStatus(), total, page, limit, requests });
});

// Runs `work` on a request that is still waiting; a request can be decided only once
const decide = (req, work) =>
  sequelize.transaction(async (transaction) => {
    const id = parseId(req.params.id);
    const request = id && (await ProfileRequest.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE }));
    if (!request || request.status !== "pending") {
      throw new ErrorHandler("This request was not found or is already decided", 404);
    }
    const student = await User.findByPk(request.userId, { transaction, lock: transaction.LOCK.UPDATE });
    // Read before `work` changes the record
    const oldValues = Object.fromEntries(Object.keys(request.changes).map((field) => [field, student[field] ?? null]));
    const outcome = await work(request, student, transaction);
    await request.update({ ...outcome, oldValues, reviewedBy: req.user.id, reviewedAt: new Date() }, { transaction });
  });

export const approveProfileRequest = catchAsyncErrors(async (req, res) => {
  await decide(req, async (request, student, transaction) => {
    if (student.role !== "user") throw new ErrorHandler("Student not found", 404);

    // Checked again: the record or the rules may have changed since it was sent
    const { changes, errors } = validateProfileEdit(student.get(), request.changes);
    if (errors.length) throw new ErrorHandler(errors.join(". "), 400);

    if (changes.email) {
      const taken = await User.findOne({ where: { email: changes.email, id: { [Op.ne]: student.id } }, transaction });
      if (taken) throw new ErrorHandler("Another account already uses that email address. Reject this request.", 400);
    }

    await updateStudentProfile(student, { ...student.get(), ...changes }, { transaction });
    return { status: "approved" };
  });
  res.status(200).json({ success: true, message: "Changes approved and saved" });
});

export const rejectProfileRequest = catchAsyncErrors(async (req, res) => {
  const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 255) : "";
  await decide(req, async () => ({ status: "rejected", note: note || null }));
  res.status(200).json({ success: true, message: "Request rejected. Nothing was changed." });
});
