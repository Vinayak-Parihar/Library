import test from "node:test";
import assert from "node:assert/strict";
import {
  validateStudent,
  normalizeBloodGroup,
  normalizeCourse,
  parseDate,
  looksMistypedDomain,
} from "../utils/studentFields.js";

const today = new Date("2026-12-28T00:00:00Z");
const good = {
  libraryNo: "1001", name: "Test Student", course: "B SC", className: "FY", dob: "2007-06-15",
  gender: "FEMALE", bloodGroup: "O POSITIVE (O+)", mobile: "9000000000",
  address: "12 College Road,\nPune", email: " Test.Student@Example.com ",
};
const check = (changes, options) => validateStudent({ ...good, ...changes }, { today, ...options });

test("a complete record is tidied and accepted", () => {
  const { values, errors, warnings } = check({});
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.equal(values.email, "test.student@example.com");
  assert.equal(values.gender, "Female");
  assert.equal(values.bloodGroup, "O+");
  assert.equal(values.address, "12 College Road, Pune");
});

test("the admin form requires every field", () => {
  for (const field of Object.keys(good)) {
    assert.ok(check({ [field]: "" }).errors.length > 0, `${field} should be required`);
  }
});

test("import rejects core problems", () => {
  const bad = [
    { libraryNo: "" }, { libraryNo: "NULL" }, { libraryNo: "a b" }, { name: "" }, { name: "<script>" },
    { course: "B A" }, { course: "M SC", className: "TY" }, { className: "" }, { dob: "" },
    { dob: "2025-01-01" }, { dob: "1950-01-01" }, { dob: "2007-02-30" }, { email: "" },
    { email: "a@b" }, { email: "a..b@x.com" }, { email: "two@@x.com" },
  ];
  for (const change of bad) {
    assert.ok(check(change, { strict: false }).errors.length > 0, JSON.stringify(change));
  }
});

test("import only warns about minor problems", () => {
  const { values, errors, warnings } = check(
    { gender: "", bloodGroup: "--SELECT--", mobile: "12345", address: "", email: "x@gamil.com" },
    { strict: false }
  );
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 5);
  assert.equal(values.gender, null);
  assert.equal(values.bloodGroup, null);
  assert.equal(values.mobile, "12345");
  assert.equal(values.address, null);
});

test("value formats used by the college export", () => {
  assert.equal(normalizeBloodGroup("AB NEGATIVE (AB-)"), "AB-");
  assert.equal(normalizeBloodGroup("b +ve"), "B+");
  assert.equal(normalizeBloodGroup("0"), null);
  assert.equal(normalizeCourse("b.sc"), "B SC");
  assert.equal(normalizeCourse("B COM CA"), "B Com CA");
  assert.equal(parseDate("05-11-2003"), "2003-11-05");
  assert.equal(parseDate("2003-11-05"), "2003-11-05");
  assert.equal(parseDate(new Date("2003-11-05T00:00:00Z")), "2003-11-05");
  assert.equal(parseDate("31/04/2003"), null);
});

test("mistyped email domains", () => {
  for (const email of ["a@gamil.com", "a@gmial.com", "a@gmail.co", "a@gmai.com", "a@yaho.com"]) {
    assert.ok(looksMistypedDomain(email), email);
  }
  for (const email of ["a@gmail.com", "a@ymail.com", "a@college.ac.in", "a@dvij.com"]) {
    assert.ok(!looksMistypedDomain(email), email);
  }
});
