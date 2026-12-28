// Student profile options. Keep in sync with server/utils/studentFields.js.
export const COURSES = ["B SC", "M SC", "BBA", "BCA", "B Com CA", "MCA"];
const PG_COURSES = ["M SC", "MCA"]; // two-year courses: FY and SY only
export const CLASSES = ["FY", "SY", "TY"];
export const GENDERS = ["Male", "Female"];
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export const classesFor = (course) => (PG_COURSES.includes(course) ? ["FY", "SY"] : CLASSES);

// Escaped for the "v" regex flag browsers use for the pattern attribute
export const LIBRARY_NO_PATTERN = "[A-Za-z0-9\\/\\-]{1,20}";
export const MOBILE_PATTERN = "[6-9][0-9]{9}";

// How long an emailed password setup link works (server: SETUP_LINK_HOURS)
export const SETUP_LINK_HOURS = 72;
