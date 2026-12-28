import cron from "node-cron";
import crypto from "crypto";
import { Op } from "sequelize";
import { LibraryVisit, AppSetting } from "../models/index.js";
import { closingInstant, istInstant, istParts, DEFAULT_SCHEDULE } from "../utils/libraryHours.js";

const QR_KEY = "library_qr_token";
const HOURS_KEY = "library_hours";
const EARLY_KEY = "library_closed_early";

const newToken = () => crypto.randomBytes(18).toString("base64url");

// The secret printed in the door QR code; created on first use
export const getQrToken = async () => {
  // Every scan comes through here: read first, findOrCreate costs a transaction
  const saved = await AppSetting.findByPk(QR_KEY);
  if (saved) return saved.value;
  const [row] = await AppSetting.findOrCreate({ where: { key: QR_KEY }, defaults: { value: newToken() } });
  return row.value;
};

// A new secret makes every printed QR code stop working
export const rotateQrToken = async () => {
  const value = newToken();
  await AppSetting.upsert({ key: QR_KEY, value });
  return value;
};

export const isValidQrToken = async (token) => {
  if (typeof token !== "string" || !token) return false;
  const expected = Buffer.from(await getQrToken());
  const given = Buffer.from(token);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

// Saved as "10:00-17:00" for each day, Sunday first, "" when closed: short enough for the column
export const getSchedule = async () => {
  const row = await AppSetting.findByPk(HOURS_KEY);
  if (!row) return DEFAULT_SCHEDULE;
  const schedule = {};
  JSON.parse(row.value).forEach((text, day) => {
    const [open, close] = text.split("-");
    if (text) schedule[day] = { open, close };
  });
  return schedule;
};

// Returns how many students were checked out because of the new hours
export const saveSchedule = async (schedule, now = new Date()) => {
  await closeStaleVisits(now); // whoever is already past the old closing time keeps it

  // Anyone inside whom the new hours put past closing leaves now
  let closed = 0;
  for (const visit of await LibraryVisit.findAll({ where: { checkOutAt: null } })) {
    const closing = closingInstant(visit.visitDate, schedule);
    if (closing && closing > now) continue;
    const [count] = await LibraryVisit.update(
      { checkOutAt: now, checkOutMethod: "auto" },
      { where: { id: visit.id, checkOutAt: { [Op.is]: null } } }
    );
    closed += count;
  }

  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => (schedule[d] ? `${schedule[d].open}-${schedule[d].close}` : ""));
  await AppSetting.upsert({ key: HOURS_KEY, value: JSON.stringify(days) });
  return closed;
};

// The last time the Admin closed the library early: { date, time } in IST, or null
export const getClosedEarly = async () => {
  const row = await AppSetting.findByPk(EARLY_KEY);
  if (!row) return null;
  const [date, time] = row.value.split(" ");
  return { date, time };
};

// Close for the rest of today; returns how many students were checked out
export const closeForToday = async (now = new Date()) => {
  await closeStaleVisits(now); // visits from earlier days keep their own closing time
  const { date, minutes } = istParts(now);
  const time = [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, "0")).join(":");
  await AppSetting.upsert({ key: EARLY_KEY, value: `${date} ${time}` });
  return closeStaleVisits(now);
};

export const reopenToday = () => AppSetting.destroy({ where: { key: EARLY_KEY } });

// Close every visit still open after its day's closing time. The check-out time
// is the closing time itself, not the moment this runs, so a server that was
// down at closing still records the right time.
export const closeStaleVisits = async (now = new Date(), userId) => {
  const open = await LibraryVisit.findAll({ where: { checkOutAt: null, ...(userId && { userId }) } });
  if (!open.length) return 0;
  const schedule = await getSchedule();
  const early = await getClosedEarly();
  let closed = 0;
  for (const visit of open) {
    let closing = closingInstant(visit.visitDate, schedule) || visit.checkInAt;
    // Also catches a student whose check-in landed just as the Admin closed
    if (early?.date === visit.visitDate) {
      const earlyClosing = istInstant(early.date, early.time);
      if (earlyClosing < closing) closing = earlyClosing;
    }
    if (closing <= now) {
      const checkOutAt = closing < visit.checkInAt ? visit.checkInAt : closing;
      // checkOutAt: null in the where clause so a concurrent scan-out is never overwritten
      const [count] = await LibraryVisit.update(
        { checkOutAt, checkOutMethod: "auto" },
        { where: { id: visit.id, checkOutAt: { [Op.is]: null } } }
      );
      closed += count;
    }
  }
  return closed;
};

export const startLibraryAutoCheckout = () => {
  const run = async () => {
    try {
      const closed = await closeStaleVisits();
      if (closed) console.log(`🚪 Auto checked out ${closed} library visit(s) at closing time`);
    } catch (error) {
      console.error("❌ Library auto checkout failed:", error.message);
    }
  };
  run(); // catch up on visits left open while the server was down
  cron.schedule("* * * * *", run);
};
