// Student profile options. Keep in sync with server/utils/studentFields.js.
export const COURSES = ["B SC", "M SC", "BBA", "BCA", "B Com CA", "MCA"];
const PG_COURSES = ["M SC", "MCA"]; // two-year courses: FY and SY only
export const CLASSES = ["FY", "SY", "TY"];
export const GENDERS = ["Male", "Female", "Other"];

export const classesFor = (course) => (PG_COURSES.includes(course) ? ["FY", "SY"] : CLASSES);

// Escaped for the "v" regex flag browsers use for the pattern attribute
export const LIBRARY_NO_PATTERN = "[A-Za-z0-9\\/\\-]{1,20}";
