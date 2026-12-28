// Reads a student file (.xlsx, .csv or the college's HTML ".xls") and decides
// which rows can be imported. No database access here.
import { readSheet } from "read-excel-file/node";
import { validateStudent } from "./studentFields.js";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ROWS = 5000;

// A problem with the whole file (the message is shown to the Admin)
export class ImportFileError extends Error {}

// Column titles are compared without spaces or punctuation: "LIB.NO" -> "LIBNO"
export const COLUMNS = [
  { field: "libraryNo", title: "LIB.NO", aliases: ["LIBNO", "LIBRARYNO", "LIBRARYNUMBER"], required: true },
  { field: "name", title: "FULL NAME", aliases: ["FULLNAME", "NAME", "STUDENTNAME"], required: true },
  { field: "course", title: "COURSE", aliases: ["COURSE"], required: true },
  { field: "className", title: "CLASS", aliases: ["CLASS"], required: true },
  { field: "dob", title: "DOB", aliases: ["DOB", "DATEOFBIRTH", "BIRTHDATE"], required: true },
  { field: "gender", title: "GENDER", aliases: ["GENDER", "SEX"] },
  { field: "bloodGroup", title: "B-GROUP", aliases: ["BGROUP", "BLOODGROUP"] },
  { field: "mobile", title: "MOB. NO", aliases: ["MOBNO", "MOBILE", "MOBILENO", "MOBILENUMBER", "CONTACTNO"] },
  { field: "address", title: "ADDRESS", aliases: ["ADDRESS"] },
  { field: "email", title: "EMAIL", aliases: ["EMAIL", "EMAILID", "EMAILADDRESS"], required: true },
];
const SERIAL_ALIASES = ["SRNO", "SNO", "SERIALNO"];
const titleKey = (value) => String(value ?? "").toUpperCase().replace(/[^A-Z]/g, "");

const decodeText = (buffer) => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
};

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodeEntities = (text) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole;
    const number = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : whole;
  });

// Splitting on the opening tags keeps this fast even for badly formed files
export const parseHtmlTable = (html) => {
  const rows = [];
  for (const part of html.split(/<tr\b[^>]*>/i).slice(1)) {
    const row = part.split(/<\/tr\s*>|<\/table\s*>/i)[0];
    const cells = row
      .split(/<t[dh]\b[^>]*>/i)
      .slice(1)
      .map((cell) =>
        decodeEntities(cell.split(/<\/t[dh]\s*>/i)[0].replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "")).trim()
      );
    if (cells.length) rows.push(cells);
    if (rows.length > MAX_ROWS + 20) break;
  }
  return rows;
};

// CSV with quoted fields (which may hold commas, quotes and line breaks)
export const parseCsv = (text) => {
  const firstLine = text.slice(0, text.search(/\r|\n|$/));
  const delimiter = [",", ";", "\t"].reduce((best, d) =>
    firstLine.split(d).length > firstLine.split(best).length ? d : best
  );
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && cell === "") quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      if (rows.length > MAX_ROWS + 20) return rows;
    } else cell += char;
  }
  if (quoted) throw new ImportFileError("The CSV file has a quote that is never closed");
  if (cell !== "" || row.length) rows.push([...row, cell]);
  return rows;
};

const readTable = async (buffer, fileName) => {
  if (buffer[0] === 0x50 && buffer[1] === 0x4b) {
    try {
      return await readSheet(buffer);
    } catch {
      throw new ImportFileError("This Excel file could not be read. Save it again as .xlsx and retry.");
    }
  }
  if (buffer[0] === 0xd0 && buffer[1] === 0xcf) {
    throw new ImportFileError("Old Excel (.xls) files are not supported. Open the file and save it as .xlsx.");
  }
  const text = decodeText(buffer).replace(/^\ufeff/, "");
  if (/^\s*</.test(text) && /<table\b/i.test(text)) return parseHtmlTable(text);
  if (/\.(csv|txt)$/i.test(fileName)) return parseCsv(text);
  throw new ImportFileError("Upload an .xlsx or .csv file, or the college student report (.xls)");
};

// Returns the data rows as [{ row, serial, data: { libraryNo, name, ... } }].
// `row` is the line number counting the column titles' line as it appears.
export const readStudentFile = async (buffer, fileName) => {
  if (!buffer?.length) throw new ImportFileError("The file is empty");
  if (buffer.length > MAX_FILE_BYTES) throw new ImportFileError("The file is larger than 5 MB");

  const table = await readTable(buffer, fileName);

  // The column titles are in one of the first rows
  const headerIndex = table.slice(0, 20).findIndex((cells) => {
    const keys = cells.map(titleKey);
    return COLUMNS.filter((c) => c.required && c.aliases.some((a) => keys.includes(a))).length >= 3;
  });
  if (headerIndex === -1) {
    throw new ImportFileError(`Column titles not found. The file needs: ${COLUMNS.map((c) => c.title).join(", ")}`);
  }

  const keys = table[headerIndex].map(titleKey);
  const columnOf = (aliases) => keys.findIndex((key) => aliases.includes(key));
  const missing = COLUMNS.filter((c) => c.required && columnOf(c.aliases) === -1).map((c) => c.title);
  if (missing.length) throw new ImportFileError(`Missing column(s): ${missing.join(", ")}`);

  const serialColumn = columnOf(SERIAL_ALIASES);
  const columns = COLUMNS.map((c) => [c.field, columnOf(c.aliases)]);
  const isBlank = (value) => value === null || value === undefined || String(value).trim() === "";

  const rows = [];
  table.slice(headerIndex + 1).forEach((cells, i) => {
    if (cells.every(isBlank)) return;
    const data = Object.fromEntries(columns.map(([field, index]) => [field, index === -1 ? "" : cells[index] ?? ""]));
    rows.push({
      row: headerIndex + i + 2,
      serial: serialColumn === -1 ? "" : String(cells[serialColumn] ?? "").trim(),
      data,
    });
  });

  if (!rows.length) throw new ImportFileError("The file has no student rows");
  if (rows.length > MAX_ROWS) throw new ImportFileError(`The file has more than ${MAX_ROWS} rows. Split it and retry.`);
  return rows;
};

const listRows = (rows) => {
  const numbers = rows.map((r) => r.row);
  return numbers.length > 6 ? `${numbers.slice(0, 6).join(", ")} and ${numbers.length - 6} more` : numbers.join(", ");
};

const groupBy = (items, key) => {
  const groups = new Map();
  for (const item of items) {
    const k = key(item);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(item);
  }
  return groups;
};

// Looks a row up among the accounts already in the database.
// existing: [{ email, libraryNo, role, accountVerified }]
export const indexExisting = (existing) => {
  const byEmail = new Map();
  const byLibraryNo = new Map();
  for (const user of existing) {
    byEmail.set(user.email.toLowerCase(), user);
    // Unfinished old sign-ups do not reserve a library number
    if (user.accountVerified && user.libraryNo) byLibraryNo.set(user.libraryNo.toLowerCase(), user);
  }

  // Returns null when the row is free to import
  return ({ email, libraryNo }) => {
    const sameEmail = byEmail.get(email);
    const sameLibraryNo = byLibraryNo.get(libraryNo.toLowerCase());
    if (sameEmail?.role === "admin") return { status: "failed", message: "This email belongs to an admin account" };
    if (sameEmail?.accountVerified) {
      return String(sameEmail.libraryNo ?? "").toLowerCase() === libraryNo.toLowerCase()
        ? { status: "duplicate", message: "Already in the system (skipped)" }
        : { status: "duplicate", message: `Email is already used by Library Number ${sameEmail.libraryNo || "(none)"}` };
    }
    if (sameLibraryNo) {
      return { status: "duplicate", message: `Library Number ${libraryNo} already belongs to another account` };
    }
    return null;
  };
};

/**
 * Gives every row a status: "ready", "failed" (invalid) or "duplicate".
 * Rows that share a Library Number or email but differ are all rejected, so the
 * college decides which one is right. Exact repeats keep the first.
 */
export const classifyRows = (rows, existing, { today = new Date() } = {}) => {
  const checked = rows.map(({ row, serial, data }) => {
    const { values, errors, warnings } = validateStudent(data, { strict: false, today });
    // What the file said, kept so that failed rows can be downloaded and fixed
    const original = Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? "")])
    );
    return { row, serial, values, original, errors, warnings, status: errors.length ? "failed" : "ready" };
  });

  const valid = () => checked.filter((r) => r.status === "ready");

  const firstSeen = new Map();
  for (const item of valid()) {
    const signature = JSON.stringify(Object.values(item.values)).toLowerCase();
    const first = firstSeen.get(signature);
    if (first) {
      item.status = "duplicate";
      item.errors = [`Same as row ${first.row}`];
    } else firstSeen.set(signature, item);
  }

  const unique = valid();
  const conflicts = new Map(); // item -> messages
  for (const [label, key] of [
    ["Library Number", (r) => r.values.libraryNo.toLowerCase()],
    ["Email", (r) => r.values.email],
  ]) {
    for (const group of groupBy(unique, key).values()) {
      if (group.length < 2) continue;
      for (const item of group) {
        const others = group.filter((other) => other !== item);
        const value = label === "Email" ? item.values.email : item.values.libraryNo;
        if (!conflicts.has(item)) conflicts.set(item, []);
        conflicts.get(item).push(`${label} ${value} is also in row ${listRows(others)}`);
      }
    }
  }
  for (const [item, messages] of conflicts) {
    item.status = "duplicate";
    item.errors = messages;
  }

  const lookUp = indexExisting(existing);
  for (const item of valid()) {
    const found = lookUp(item.values);
    if (found) {
      item.status = found.status;
      item.errors = [found.message];
    }
  }

  return checked;
};

export const countRows = (rows) => {
  const count = (status) => rows.filter((r) => r.status === status).length;
  return {
    totalRows: rows.length,
    readyCount: count("ready"),
    importedCount: count("imported"),
    failedCount: count("failed"),
    duplicateCount: count("duplicate"),
  };
};
