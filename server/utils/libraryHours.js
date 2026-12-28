// Library opening hours, in India Standard Time (UTC+05:30, no daylight saving).
// Days use JavaScript numbering: 0 = Sunday ... 6 = Saturday. A missing day is closed.
export const LIBRARY_TIMEZONE = "Asia/Kolkata";
// Used until an Admin saves other hours (Library Visits > Opening hours)
export const DEFAULT_SCHEDULE = {
  1: { open: "10:00", close: "17:00" },
  2: { open: "10:00", close: "17:00" },
  3: { open: "10:00", close: "17:00" },
  4: { open: "10:00", close: "17:00" },
  5: { open: "10:00", close: "17:00" },
  6: { open: "10:00", close: "13:00" },
};

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

// "17:00" -> "5:00 PM", for messages shown to people
export const to12h = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// Calendar date (YYYY-MM-DD), weekday and minutes since midnight of an instant, in IST
export const istParts = (date = new Date()) => {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  return {
    date: shifted.toISOString().slice(0, 10),
    weekday: shifted.getUTCDay(),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
};

// The instant at which HH:MM IST falls on the given IST calendar date
export const istInstant = (dateStr, hhmm) => {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h, mi) - IST_OFFSET_MS);
};

export const weekdayOf = (dateStr) => new Date(`${dateStr}T00:00:00Z`).getUTCDay();

// Closing instant for the day a visit started (null if that day had no hours)
export const closingInstant = (dateStr, schedule = DEFAULT_SCHEDULE) => {
  const hours = schedule[weekdayOf(dateStr)];
  return hours ? istInstant(dateStr, hours.close) : null;
};

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Checks hours sent by the Admin: { 1: { open: "10:00", close: "17:00" }, ... }, a missing day is closed
export const parseSchedule = (input) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { schedule: null, errors: ["Opening hours are missing"] };
  }
  const schedule = {};
  const errors = [];
  for (const [key, hours] of Object.entries(input)) {
    const name = /^[0-6]$/.test(key) ? DAY_NAMES[key] : null;
    if (!name) errors.push("Unknown day");
    else if (!hours) continue;
    else if (!TIME.test(hours.open) || !TIME.test(hours.close)) errors.push(`${name}: enter both times`);
    else if (hours.open >= hours.close) errors.push(`${name}: closing time must be after opening time`);
    else schedule[key] = { open: hours.open, close: hours.close };
  }
  return { schedule, errors };
};

// Status of the library right now: { open, date, hours, holiday, over, closedEarly }
// `over`: nothing left to close today. `closedEarly`: the time the Admin closed it today.
export const libraryStatus = (now = new Date(), holidays = [], schedule = DEFAULT_SCHEDULE, early = null) => {
  const { date, minutes } = istParts(now);
  const holiday = holidays.find((h) => h.date === date) || null;
  const hours = holiday ? null : schedule[weekdayOf(date)] || null;
  const over = !hours || minutes >= toMinutes(hours.close);
  const closedEarly = hours && early?.date === date ? early.time : null;
  return {
    open: !over && !closedEarly && minutes >= toMinutes(hours.open),
    over,
    closedEarly,
    date,
    hours,
    holiday: holiday ? { date: holiday.date, reason: holiday.reason } : null,
  };
};
