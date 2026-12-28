import assert from "node:assert/strict";
import { test } from "node:test";
import { closingInstant, libraryStatus, parseSchedule } from "../utils/libraryHours.js";

// 2026-12-28 is a Monday; 10:00 UTC is 3:30 PM in India
const afternoon = new Date("2026-12-28T10:00:00Z");

test("saved hours decide whether the library is open and when it closes", () => {
  const early = { 1: { open: "09:00", close: "15:00" } };
  assert.equal(libraryStatus(afternoon).open, true);
  assert.equal(libraryStatus(afternoon, [], early).open, false);
  assert.equal(closingInstant("2026-12-28", early).toISOString(), "2026-12-28T09:30:00.000Z");
  assert.equal(closingInstant("2026-12-29", early), null); // no hours that day
});

test("hours from the Admin are checked", () => {
  assert.deepEqual(parseSchedule({ 0: null, 1: { open: "08:30", close: "20:00" } }), {
    schedule: { 1: { open: "08:30", close: "20:00" } },
    errors: [],
  });
  assert.match(parseSchedule({ 1: { open: "17:00", close: "10:00" } }).errors[0], /Monday: closing/);
  assert.match(parseSchedule({ 2: { open: "9am", close: "17:00" } }).errors[0], /Tuesday: enter both/);
  assert.match(parseSchedule({ 7: { open: "09:00", close: "17:00" } }).errors[0], /Unknown day/);
  assert.equal(parseSchedule("always").errors.length, 1);
});

test("an early closing shuts the library for that day only", () => {
  const early = { date: "2026-12-28", time: "13:00" };
  const today = libraryStatus(afternoon, [], undefined, early);
  assert.deepEqual([today.open, today.over, today.closedEarly], [false, false, "13:00"]);
  const tomorrow = libraryStatus(new Date("2026-12-29T06:00:00Z"), [], undefined, early);
  assert.deepEqual([tomorrow.open, tomorrow.closedEarly], [true, null]);
});
