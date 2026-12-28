// Students send suggestions; an Admin reads them and marks how far they got
import { Op } from "sequelize";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { sequelize } from "../database/db.js";
import { Notification, Suggestion, User } from "../models/index.js";
import { SUGGESTION_STATUSES, SUGGESTION_TYPES } from "../models/suggestionModel.js";
import { parseId } from "../utils/parseId.js";
import { PAGE_SIZES } from "./profileRequestController.js";

const DAILY_LIMIT = 5;
const MIN_LENGTH = 10;
const MAX_LENGTH = 1000;

export const createSuggestion = catchAsyncErrors(async (req, res, next) => {
  if (req.user.role !== "user") return next(new ErrorHandler("Only students can send suggestions", 403));
  const { type, message } = req.body ?? {};
  if (!SUGGESTION_TYPES.includes(type)) return next(new ErrorHandler("Choose what your suggestion is about", 400));
  const text = typeof message === "string" ? message.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() : "";
  if (text.length < MIN_LENGTH || text.length > MAX_LENGTH) {
    return next(new ErrorHandler(`Write between ${MIN_LENGTH} and ${MAX_LENGTH} characters`, 400));
  }

  const suggestion = await sequelize.transaction(async (transaction) => {
    // Locking the student keeps the daily limit true even if several arrive together
    const student = await User.findByPk(req.user.id, { transaction, lock: transaction.LOCK.UPDATE });
    const sentToday = await Suggestion.count({
      where: { userId: student.id, createdAt: { [Op.gte]: new Date(Date.now() - 24 * 3600 * 1000) } },
      transaction,
    });
    if (sentToday >= DAILY_LIMIT) {
      throw new ErrorHandler(`You can send ${DAILY_LIMIT} suggestions a day. Please try again tomorrow.`, 429);
    }
    await Notification.create(
      {
        message: `${student.name} (Library No ${student.libraryNo ?? "not set"}) sent a suggestion`,
        type: "suggestion",
        forRole: "admin",
      },
      { transaction }
    );
    return Suggestion.create({ userId: student.id, type, message: text }, { transaction });
  });

  res.status(201).json({ success: true, message: "Thank you. Your suggestion was sent to the library.", suggestion });
});

export const mySuggestions = catchAsyncErrors(async (req, res) => {
  const suggestions = await Suggestion.findAll({ where: { userId: req.user.id }, order: [["id", "DESC"]], limit: 50 });
  res.status(200).json({ success: true, suggestions });
});

// One page for the Admin: ?status=new&page=1&limit=10&search=
export const listSuggestions = catchAsyncErrors(async (req, res, next) => {
  const status = req.query.status ?? "all";
  if (status !== "all" && !SUGGESTION_STATUSES.includes(status)) return next(new ErrorHandler("Unknown status", 400));
  const limit = PAGE_SIZES.includes(Number(req.query.limit)) ? Number(req.query.limit) : 10;
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";

  const where = status === "all" ? {} : { status };
  // Every word typed must be somewhere in the message or the student's details
  const words = search.split(/\s+/).filter(Boolean);
  if (words.length) {
    where[Op.and] = words.map((word) => {
      const like = { [Op.like]: `%${word.replace(/[\\%_]/g, "\\$&")}%` };
      return { [Op.or]: ["message", "$user.name$", "$user.libraryNo$", "$user.email$"].map((column) => ({ [column]: like })) };
    });
  }
  const query = { where, include: [{ model: User, as: "user", required: true }] };

  const total = await Suggestion.count(query);
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), Math.max(Math.ceil(total / limit), 1));
  const suggestions = await Suggestion.findAll({
    ...query,
    order: [["id", "DESC"]],
    offset: (page - 1) * limit,
    limit,
    subQuery: false, // one student per row, and the search reads the student's columns
  });

  const counts = Object.fromEntries(SUGGESTION_STATUSES.map((name) => [name, 0]));
  for (const row of await Suggestion.count({ group: ["status"] })) counts[row.status] = row.count;
  counts.all = counts.new + counts.seen + counts.done;

  res.status(200).json({ success: true, counts, total, page, limit, suggestions });
});

export const setSuggestionStatus = catchAsyncErrors(async (req, res, next) => {
  const { status } = req.body ?? {};
  if (!SUGGESTION_STATUSES.includes(status)) return next(new ErrorHandler("Unknown status", 400));
  const id = parseId(req.params.id);
  const suggestion = id && (await Suggestion.findByPk(id));
  if (!suggestion) return next(new ErrorHandler("Suggestion not found", 404));
  await suggestion.update({ status });
  res.status(200).json({ success: true, message: `Marked as ${status}` });
});
