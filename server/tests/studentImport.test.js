// Made-up students only.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { classifyRows, countRows, readStudentFile, ImportFileError } from "../utils/studentImport.js";

const today = new Date("2026-12-28T00:00:00Z");
const TITLES = ["SR.NO", "LIB.NO", "FULL NAME", "COURSE", "CLASS", "DOB", "GENDER", "B-GROUP", "MOB. NO", "ADDRESS", "EMAIL"];
const student = (n, changes = {}) => ({
  "SR.NO": n, "LIB.NO": `80${n}`, "FULL NAME": `Test Student ${n}`, COURSE: "BCA", CLASS: "SY",
  DOB: "2006-04-02", GENDER: "MALE", "B-GROUP": "B POSITIVE (B+)", "MOB. NO": "9000000000",
  ADDRESS: "Test Road", EMAIL: `student${n}@example.com`, ...changes,
});
const csv = (students) =>
  Buffer.from(
    [TITLES, ...students.map((s) => TITLES.map((t) => s[t]))]
      .map((cells) => cells.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\r\n")
  );
const read = (students) => readStudentFile(csv(students), "students.csv");

test("reads .xlsx, including real date and number cells", async () => {
  const rows = await readStudentFile(await fs.readFile(new URL("./fixtures/students.xlsx", import.meta.url)), "s.xlsx");
  const result = classifyRows(rows, [], { today });
  assert.deepEqual(result.map((r) => r.status), ["ready", "ready", "failed"]);
  assert.equal(result[0].values.dob, "2007-03-14");
  assert.equal(result[0].values.libraryNo, "9001");
  assert.equal(result[0].values.mobile, "9000000001");
  assert.equal(result[1].values.dob, "2003-11-05");
  assert.equal(result[1].values.email, "test.two@example.com");
  assert.deepEqual(result[2].errors, ["Library Number is missing"]);
});

test("reads CSV with commas, quotes and line breaks inside a cell", async () => {
  const rows = await read([student(1, { ADDRESS: 'Flat 2, "A" wing,\nPune' })]);
  assert.equal(rows[0].data.address, 'Flat 2, "A" wing,\nPune');
  assert.equal(rows[0].row, 2);
});

test("reads the college HTML report saved as .xls (Windows-1252)", async () => {
  const s = student(1, { "FULL NAME": "  Test Zo\u00eb &amp; Co ", ADDRESS: "1st Lane,<br/>Pune" });
  const html = `<html><head><meta charset=Windows-1252></head><body><h2>Student Report</h2>
    <table border='1'><tr>${TITLES.map((t) => `<th>${t}</th>`).join("")}</tr>
    <tr>${TITLES.map((t) => `<td>${s[t]}</td>`).join("")}</tr></table></body></html>`;
  const rows = await readStudentFile(Buffer.from(html, "latin1"), "Student_Report.xls");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].data.name, "Test Zo\u00eb & Co");
  assert.equal(rows[0].data.address, "1st Lane, Pune");
});

test("explains files that cannot be imported", async () => {
  const cases = [
    [Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), "old.xls", /save it as \.xlsx/],
    [Buffer.from("PK not a real workbook"), "bad.xlsx", /could not be read/],
    [Buffer.from("a,b\n1,2"), "wrong.csv", /Column titles not found/],
    [Buffer.from("LIB.NO,FULL NAME,COURSE,CLASS,DOB\n1,A,BCA,FY,2006-01-01"), "noemail.csv", /Missing column\(s\): EMAIL/],
    [Buffer.from(TITLES.join(",")), "empty.csv", /no student rows/],
    [Buffer.from("hello"), "notes.pdf", /Upload an \.xlsx or \.csv/],
  ];
  for (const [buffer, name, expected] of cases) {
    await assert.rejects(readStudentFile(buffer, name), (e) => e instanceof ImportFileError && expected.test(e.message), name);
  }
});

test("duplicates inside the file", async () => {
  const rows = await read([
    student(1),
    student(1), // exact repeat: the first is kept
    student(2),
    student(3, { "LIB.NO": "802" }), // same library number, different person
    student(4),
    student(5, { EMAIL: "STUDENT4@example.com" }), // same email
    student(6),
    student(7, { "LIB.NO": "806", EMAIL: "" }), // invalid row does not spoil row 6
  ]);
  const result = classifyRows(rows, [], { today });
  assert.deepEqual(result.map((r) => r.status), [
    "ready", "duplicate", "duplicate", "duplicate", "duplicate", "duplicate", "ready", "failed",
  ]);
  assert.equal(result[1].errors[0], "Same as row 2");
  assert.match(result[2].errors[0], /Library Number 802 is also in row 5/);
  assert.match(result[4].errors[0], /Email student4@example\.com is also in row 7/);
});

test("duplicates of accounts already in the system", async () => {
  const account = (changes) => ({ role: "user", accountVerified: true, ...changes });
  const existing = [
    account({ email: "student1@example.com", libraryNo: "801" }),
    account({ email: "student2@example.com", libraryNo: "999" }),
    account({ email: "other@example.com", libraryNo: "803" }),
    account({ email: "student4@example.com", libraryNo: null, role: "admin" }),
    account({ email: "student5@example.com", libraryNo: "805", accountVerified: false }),
  ];
  const result = classifyRows(await read([1, 2, 3, 4, 5].map((n) => student(n))), existing, { today });
  assert.deepEqual(result.map((r) => r.status), ["duplicate", "duplicate", "duplicate", "failed", "ready"]);
  assert.match(result[0].errors[0], /Already in the system/);
  assert.match(result[1].errors[0], /Library Number 999/);
  assert.match(result[2].errors[0], /Library Number 803 already belongs/);
  assert.match(result[3].errors[0], /admin account/);
  assert.deepEqual(countRows(result), {
    totalRows: 5, readyCount: 1, importedCount: 0, failedCount: 1, duplicateCount: 3,
  });
});
