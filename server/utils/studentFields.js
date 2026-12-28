// Rules for a student record, used by the admin form and the file import.
// Values follow the college's student report (LIB.NO, COURSE, CLASS, ...).
// Keep the option lists in sync with client/src/constants/studentFields.js.

export const COURSES = ["B SC", "M SC", "BBA", "BCA", "B Com CA", "MCA"];
export const PG_COURSES = ["M SC", "MCA"]; // two-year courses: FY and SY only
export const CLASSES = ["FY", "SY", "TY"];
export const GENDERS = ["Male", "Female"];
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const MIN_AGE = 15;
export const MAX_AGE = 60;

export const classesFor = (course) => (PG_COURSES.includes(course) ? ["FY", "SY"] : CLASSES);

export const LIBRARY_NO_PATTERN = /^[A-Za-z0-9/-]{1,20}$/;
const EMAIL_PATTERN =
  /^[a-z0-9_%+'-]+(\.[a-z0-9_%+'-]+)*@[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,}$/;

// Strips control characters and joins line breaks / repeated spaces
const clean = (value) =>
  String(value ?? "")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const lettersOnly = (value) => value.toUpperCase().replace(/[^A-Z]/g, "");

export const normalizeCourse = (value) => {
  const key = lettersOnly(clean(value));
  return COURSES.find((course) => lettersOnly(course) === key) || null;
};

const normalizeGender = (value) => {
  const key = clean(value).toUpperCase();
  if (key === "MALE" || key === "M") return "Male";
  if (key === "FEMALE" || key === "F") return "Female";
  return null;
};

// "O POSITIVE (O+)", "O+", "o positive" and "O +ve" all mean O+
export const normalizeBloodGroup = (value) => {
  const text = clean(value).toUpperCase();
  const bracket = text.match(/\(([^)]*)\)/);
  const key = (bracket ? bracket[1] : text)
    .replace(/POSITIVE|\+\s*VE/g, "+")
    .replace(/NEGATIVE|-\s*VE/g, "-")
    .replace(/\s+/g, "");
  return BLOOD_GROUPS.includes(key) ? key : null;
};

// The export writes these when no value was chosen
const isNotChosen = (value) => ["", "0", "NULL", "--SELECT--", "SELECT", "NA", "N/A", "-"].includes(value.toUpperCase());

export const normalizeMobile = (value) => {
  let digits = clean(value).replace(/[\s().-]/g, "");
  if (/^\+91\d{10}$/.test(digits)) digits = digits.slice(3);
  else if (/^(91|0)\d{10}$/.test(digits) && digits.length > 10) digits = digits.slice(-10);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
};

const isoDate = (year, month, day) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  const exists = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return exists ? date.toISOString().slice(0, 10) : null;
};

// Accepts YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, a Date (from .xlsx) or an Excel
// day number. Returns "YYYY-MM-DD" or null.
export const parseDate = (value) => {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return isoDate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
  }
  const text = clean(value);
  let match = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/);
  if (match) return isoDate(Number(match[1]), Number(match[2]), Number(match[3]));
  match = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (match) return isoDate(Number(match[3]), Number(match[2]), Number(match[1]));
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    // Excel counts days from 1899-12-30
    const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(text)) * 86400000);
    return date.toISOString().slice(0, 10);
  }
  return null;
};

export const ageOn = (isoBirthDate, today = new Date()) => {
  const [year, month, day] = isoBirthDate.split("-").map(Number);
  let age = today.getUTCFullYear() - year;
  const monthNow = today.getUTCMonth() + 1;
  if (monthNow < month || (monthNow === month && today.getUTCDate() < day)) age -= 1;
  return age;
};

const oneTypoAway = (a, b) => {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    const swapped = a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
    return swapped || a.slice(i + 1) === b.slice(i + 1);
  }
  const [longer, shorter] = a.length > b.length ? [a, b] : [b, a];
  return longer.slice(i + 1) === shorter.slice(i);
};

export const looksMistypedDomain = (email) => {
  const domain = email.split("@")[1] || "";
  if (["gmail.com", "yahoo.com", "ymail.com", "mail.com", "email.com"].includes(domain)) return false;
  if (["gmail.co", "gmail.in", "gmail.con", "yahoo.con", "gamil.co"].includes(domain)) return true;
  return ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com"].some((real) => oneTypoAway(domain, real));
};

// What a student may ask to change. The Library Number is fixed by the library.
export const EDITABLE_FIELDS = ["name", "course", "className", "dob", "gender", "bloodGroup", "mobile", "address", "email"];

// Keep in sync with PROFILE_FIELD_LABELS in client/src/constants/studentFields.js
export const FIELD_LABELS = {
  name: "Full Name",
  course: "Course",
  className: "Class",
  dob: "Date of Birth",
  gender: "Gender",
  bloodGroup: "Blood Group",
  mobile: "Mobile Number",
  address: "Address",
  email: "Email Address",
};

/**
 * Compares a student's edit with their record, checking only what they changed:
 * a gap elsewhere in an old record must not block the edit.
 *
 * Returns { changes: { field: newValue }, errors: string[] }.
 */
export const validateProfileEdit = (current, input, { today = new Date() } = {}) => {
  const edited = EDITABLE_FIELDS.filter(
    (field) => typeof input[field] === "string" && clean(input[field]) !== clean(current[field])
  );

  // Start from a record that passes every rule, so only edited fields can fail
  const candidate = {
    libraryNo: "0",
    name: "Sample Name",
    course: "BCA",
    className: "FY",
    dob: `${today.getUTCFullYear() - 20}-01-01`,
    email: "sample@example.com",
    gender: "Male",
    bloodGroup: "O+",
    mobile: "9000000000",
    address: "Sample",
  };
  for (const field of edited) candidate[field] = input[field];
  // A class only makes sense together with its course
  if (edited.includes("course") || edited.includes("className")) {
    candidate.course = edited.includes("course") ? input.course : current.course;
    candidate.className = edited.includes("className") ? input.className : current.className;
  }

  const { values, errors } = validateStudent(candidate, { strict: true, today });
  const changes = {};
  if (!errors.length) {
    for (const field of edited) {
      if (values[field] !== (current[field] ?? null)) changes[field] = values[field];
    }
  }
  return { changes, errors };
};

/**
 * Checks and tidies one student record.
 *
 * strict = true  (admin form): every field is required and every problem is an error.
 * strict = false (file import): Library Number, name, course, class, date of birth
 *   and email must be right. Blood group, gender, address and mobile problems are
 *   warnings, so the row can still be imported.
 *
 * Returns { values, errors: string[], warnings: string[] }.
 */
export const validateStudent = (input, { strict = true, today = new Date() } = {}) => {
  const errors = [];
  const warnings = [];
  const minor = strict ? errors : warnings;
  const values = {};

  const libraryNo = clean(input.libraryNo);
  if (!libraryNo || libraryNo.toUpperCase() === "NULL") errors.push("Library Number is missing");
  else if (!LIBRARY_NO_PATTERN.test(libraryNo)) {
    errors.push("Library Number may contain only letters, digits, / and - (max 20)");
  }
  values.libraryNo = libraryNo;

  const name = clean(input.name);
  if (!name) errors.push("Full Name is missing");
  else if (name.length < 2 || name.length > 100 || !/\p{L}/u.test(name) || /[<>{}]/.test(name)) {
    errors.push("Full Name must be 2 to 100 characters and contain letters");
  }
  values.name = name;

  const course = normalizeCourse(input.course);
  if (!course) errors.push(clean(input.course) ? `Unknown course "${clean(input.course).slice(0, 30)}"` : "Course is missing");
  values.course = course;

  const className = clean(input.className).toUpperCase();
  if (!CLASSES.includes(className)) errors.push(className ? `Unknown class "${className.slice(0, 10)}"` : "Class is missing");
  else if (course && !classesFor(course).includes(className)) errors.push(`${course} has no ${className} class`);
  values.className = className;

  const dobBlank = !(input.dob instanceof Date) && !clean(input.dob);
  const dob = dobBlank ? null : parseDate(input.dob);
  if (dobBlank) errors.push("Date of Birth is missing");
  else if (!dob) errors.push("Date of Birth is not a valid date (use YYYY-MM-DD or DD-MM-YYYY)");
  else {
    const age = ageOn(dob, today);
    if (age < MIN_AGE || age > MAX_AGE) errors.push(`Date of Birth gives an age outside ${MIN_AGE} to ${MAX_AGE}`);
  }
  values.dob = dob;

  const email = clean(input.email).toLowerCase();
  if (!email) errors.push("Email is missing");
  else if (email.length > 254 || !EMAIL_PATTERN.test(email)) errors.push("Email address is not valid");
  else if (looksMistypedDomain(email)) warnings.push(`Check the email domain "${email.split("@")[1]}"`);
  values.email = email;

  const gender = normalizeGender(input.gender);
  if (!gender) minor.push(isNotChosen(clean(input.gender)) ? "Gender is missing" : "Gender must be Male or Female");
  values.gender = gender;

  const bloodGroup = normalizeBloodGroup(input.bloodGroup);
  if (!bloodGroup) {
    minor.push(isNotChosen(clean(input.bloodGroup)) ? "Blood Group is missing" : "Blood Group is not recognised");
  }
  values.bloodGroup = bloodGroup;

  const rawMobile = clean(input.mobile);
  let mobile = normalizeMobile(rawMobile);
  if (!mobile) {
    minor.push(rawMobile ? "Mobile Number should be 10 digits starting 6 to 9" : "Mobile Number is missing");
    // Import keeps a number as written so it can be corrected later
    if (!strict && /^\+?[\d\s-]{5,15}$/.test(rawMobile)) mobile = rawMobile;
  }
  values.mobile = mobile;

  const address = clean(input.address);
  if (!address) minor.push("Address is missing");
  else if (address.length > 500) minor.push("Address is longer than 500 characters");
  values.address = address ? address.slice(0, 500) : null;

  return { values, errors, warnings };
};
