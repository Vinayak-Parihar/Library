// Library opening hours, in India Standard Time (UTC+05:30, no daylight saving).
// Days use JavaScript numbering: 0 = Sunday ... 6 = Saturday. A missing day is closed.
export const LIBRARY_TIMEZONE = "Asia/Kolkata";
export const SCHEDULE = {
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
export const closingInstant = (dateStr) => {
  const hours = SCHEDULE[weekdayOf(dateStr)];
  return hours ? istInstant(dateStr, hours.close) : null;
};

// Status of the library right now: { open, date, hours, holiday, reason }
export const libraryStatus = (now = new Date(), holidays = []) => {
  const { date, minutes } = istParts(now);
  const holiday = holidays.find((h) => h.date === date) || null;
  const hours = holiday ? null : SCHEDULE[weekdayOf(date)] || null;
  const open = !!hours && minutes >= toMinutes(hours.open) && minutes < toMinutes(hours.close);
  return {
    open,
    date,
    hours,
    holiday: holiday ? { date: holiday.date, reason: holiday.reason } : null,
  };
};
