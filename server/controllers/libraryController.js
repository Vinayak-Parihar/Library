import { Op } from "sequelize";
import { sequelize } from "../database/db.js";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { User, LibraryVisit, LibraryHoliday } from "../models/index.js";
import { parseId } from "../utils/parseId.js";
import { libraryStatus, istParts, parseSchedule, to12h } from "../utils/libraryHours.js";
import {
  closeStaleVisits,
  getSchedule,
  saveSchedule,
  getClosedEarly,
  closeForToday,
  reopenToday,
  getQrToken,
  rotateQrToken,
  isValidQrToken,
} from "../services/libraryAttendance.js";

// A second scan within this window is treated as an accidental double scan
const DOUBLE_SCAN_MS = 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// YYYY-MM-DD that exists in the calendar (rejects 2027-02-30, which Date would roll over)
const isRealDate = (str) => {
  if (!DATE_RE.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
};

const userInclude = {
  model: User,
  as: "user",
  attributes: ["id", "name", "email", "role", "accountVerified", "libraryNo", "course", "className", "gender"],
};

const currentStatus = async (now = new Date()) => {
  const { date } = istParts(now);
  const [holidays, schedule, early] = await Promise.all([
    LibraryHoliday.findAll({ where: { date } }),
    getSchedule(),
    getClosedEarly(),
  ]);
  return { ...libraryStatus(now, holidays.map((h) => h.toJSON()), schedule, early), schedule };
};

// ─── Public: opening hours for the landing page (no login) ──────────────────
export const publicStatus = catchAsyncErrors(async (req, res) => {
  const [status, holidays] = await Promise.all([
    currentStatus(),
    LibraryHoliday.findAll({ where: { date: { [Op.gte]: istParts().date } }, order: [["date", "ASC"]], limit: 5 }),
  ]);
  res.status(200).json({ success: true, status, holidays });
});

// The database may cancel one of two writes that collide. Nothing was saved, so run it again
const retryDeadlock = async (work, tries = 3) => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await work();
    } catch (error) {
      if (attempt >= tries || error.parent?.code !== "ER_LOCK_DEADLOCK") throw error;
    }
  }
};

// ─── Student: scan the door QR ──────────────────────────────────────────────
export const scan = catchAsyncErrors(async (req, res, next) => {
  if (req.user.role !== "user") {
    return next(new ErrorHandler("Only students can check in to the library", 403));
  }
  if (!(await isValidQrToken(req.body.token))) {
    return next(new ErrorHandler("This QR code is not valid. Scan the code on the library door.", 400));
  }

  const now = new Date();
  await closeStaleVisits(now, req.user.id); // the minute job looks after everyone else
  const status = await currentStatus(now);

  const scanInTransaction = () => sequelize.transaction(async (t) => {
    // Lock the student's row so two scans at once cannot open two visits
    await User.findByPk(req.user.id, { transaction: t, lock: t.LOCK.UPDATE });

    // Not locked on purpose: the student row above already makes their scans wait
    // for each other, and locking "no visit yet" makes different students deadlock
    const open = await LibraryVisit.findOne({ where: { userId: req.user.id, checkOutAt: null }, transaction: t });

    if (open) {
      if (now - open.checkInAt < DOUBLE_SCAN_MS) {
        throw new ErrorHandler("You checked in less than a minute ago. Scan again when you leave.", 429);
      }
      // Only if still open: the Admin or closing time may have just checked them out
      const leaving = { checkOutAt: now, checkOutMethod: "scan" };
      const [count] = await LibraryVisit.update(leaving, { where: { id: open.id, checkOutAt: null }, transaction: t });
      if (!count) throw new ErrorHandler("You have just been checked out already.", 409);
      open.set(leaving);
      return { action: "checked_out", visit: open, message: "Checked out. See you again!" };
    }

    if (!status.open) {
      if (status.holiday) {
        throw new ErrorHandler(`The library is closed today (${status.holiday.reason}).`, 400);
      }
      if (status.closedEarly) {
        throw new ErrorHandler(`The library closed early today, at ${to12h(status.closedEarly)}.`, 400);
      }
      const h = status.hours;
      throw new ErrorHandler(
        h ? `The library is closed now. Today's hours: ${to12h(h.open)} to ${to12h(h.close)}.` : "The library is closed today.",
        400
      );
    }

    const last = await LibraryVisit.findOne({
      where: { userId: req.user.id, checkOutMethod: "scan" },
      order: [["checkOutAt", "DESC"]],
      transaction: t,
    });
    if (last && now - last.checkOutAt < DOUBLE_SCAN_MS) {
      throw new ErrorHandler("You checked out less than a minute ago.", 429);
    }

    const visit = await LibraryVisit.create(
      { userId: req.user.id, visitDate: status.date, checkInAt: now },
      { transaction: t }
    );
    return { action: "checked_in", visit, message: "Checked in. Welcome to the library!" };
  });
  const result = await retryDeadlock(scanInTransaction);

  res.status(200).json({ success: true, ...result });
});

// ─── Student: own status and history ────────────────────────────────────────
export const myLibrary = catchAsyncErrors(async (req, res) => {
  await closeStaleVisits();
  const [status, visits, holidays] = await Promise.all([
    currentStatus(),
    LibraryVisit.findAll({ where: { userId: req.user.id }, order: [["checkInAt", "DESC"]], limit: 30 }),
    LibraryHoliday.findAll({ where: { date: { [Op.gte]: istParts().date } }, order: [["date", "ASC"]], limit: 10 }),
  ]);
  res.status(200).json({
    success: true,
    status,
    current: visits.find((v) => !v.checkOutAt) || null,
    visits,
    holidays,
  });
});

// ─── Admin: visits for a day, and who is inside now ─────────────────────────
export const getVisits = catchAsyncErrors(async (req, res, next) => {
  const date = req.query.date ? String(req.query.date) : istParts().date;
  if (!isRealDate(date)) return next(new ErrorHandler("Date must be a valid YYYY-MM-DD", 400));

  await closeStaleVisits();
  const [status, visits, insideNow] = await Promise.all([
    currentStatus(),
    LibraryVisit.findAll({ where: { visitDate: date }, include: [userInclude], order: [["checkInAt", "DESC"]] }),
    LibraryVisit.count({ where: { checkOutAt: null } }),
  ]);

  res.status(200).json({
    success: true,
    date,
    status,
    summary: {
      insideNow,
      visits: visits.length,
      students: new Set(visits.map((v) => v.userId)).size,
      autoCheckouts: visits.filter((v) => v.checkOutMethod === "auto").length,
    },
    visits,
  });
});

export const adminCheckout = catchAsyncErrors(async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) return next(new ErrorHandler("Invalid visit id", 400));

  const [count] = await LibraryVisit.update(
    { checkOutAt: new Date(), checkOutMethod: "admin" },
    { where: { id, checkOutAt: null } }
  );
  if (!count) return next(new ErrorHandler("Visit not found or already checked out", 404));

  const visit = await LibraryVisit.findByPk(id, { include: [userInclude] });
  res.status(200).json({ success: true, message: "Student checked out", visit });
});

// ─── Admin: door QR code ────────────────────────────────────────────────────
export const getQr = catchAsyncErrors(async (req, res) => {
  res.status(200).json({ success: true, token: await getQrToken() });
});

export const rotateQr = catchAsyncErrors(async (req, res) => {
  const token = await rotateQrToken();
  res.status(200).json({ success: true, token, message: "New QR code created. Print it and replace the old one." });
});

// ─── Admin: weekly opening hours ────────────────────────────────────────────
export const updateHours = catchAsyncErrors(async (req, res, next) => {
  const { schedule, errors } = parseSchedule(req.body?.schedule);
  if (errors.length) return next(new ErrorHandler(errors.join(". "), 400));

  const checkedOut = await saveSchedule(schedule);
  const message = checkedOut
    ? `Opening hours saved. Checked out ${checkedOut} student${checkedOut === 1 ? "" : "s"} who were inside.`
    : "Opening hours saved";
  res.status(200).json({ success: true, message, schedule, checkedOut });
});

// ─── Admin: close early today, or undo it ───────────────────────────────────
export const closeLibrary = catchAsyncErrors(async (req, res, next) => {
  const now = new Date();
  const status = await currentStatus(now);
  if (status.over) return next(new ErrorHandler("The library is already closed today", 400));
  if (status.closedEarly) return next(new ErrorHandler("The library is already closed", 400));

  const checkedOut = await closeForToday(now);
  const message = checkedOut
    ? `Library closed. Checked out ${checkedOut} student${checkedOut === 1 ? "" : "s"}.`
    : "Library closed. No one was inside.";
  res.status(200).json({ success: true, message, checkedOut });
});

export const reopenLibrary = catchAsyncErrors(async (req, res) => {
  await reopenToday();
  res.status(200).json({ success: true, message: "Library reopened. Students can check in again." });
});

// ─── Holidays ───────────────────────────────────────────────────────────────
export const getHolidays = catchAsyncErrors(async (req, res) => {
  const where = req.query.all === "true" ? {} : { date: { [Op.gte]: istParts().date } };
  const holidays = await LibraryHoliday.findAll({ where, order: [["date", "ASC"]] });
  res.status(200).json({ success: true, holidays });
});

export const addHoliday = catchAsyncErrors(async (req, res, next) => {
  const date = String(req.body.date || "").trim();
  const reason = String(req.body.reason || "").trim().replace(/\s+/g, " ");

  if (!isRealDate(date)) {
    return next(new ErrorHandler("Please give a valid date", 400));
  }
  if (date < istParts().date) return next(new ErrorHandler("A holiday cannot be in the past", 400));
  if (!reason || reason.length > 100) return next(new ErrorHandler("Reason is required (max 100 characters)", 400));

  if (await LibraryHoliday.findOne({ where: { date } })) {
    return next(new ErrorHandler("This date is already a holiday", 400));
  }

  const holiday = await LibraryHoliday.create({ date, reason });
  res.status(201).json({ success: true, message: "Holiday added", holiday });
});

export const deleteHoliday = catchAsyncErrors(async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) return next(new ErrorHandler("Invalid holiday id", 400));
  const count = await LibraryHoliday.destroy({ where: { id } });
  if (!count) return next(new ErrorHandler("Holiday not found", 404));
  res.status(200).json({ success: true, message: "Holiday removed" });
});
