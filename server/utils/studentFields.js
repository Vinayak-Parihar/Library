// Student profile fields collected at registration. Values follow the college's
// student report (LIB.NO, COURSE, CLASS, GENDER). Keep in sync with
// client/src/constants/studentFields.js.
import ErrorHandler from "../middlewares/errorMiddleware.js";

export const COURSES = ["B SC", "M SC", "BBA", "BCA", "B Com CA", "MCA"];
export const PG_COURSES = ["M SC", "MCA"]; // two-year courses: FY and SY only
export const CLASSES = ["FY", "SY", "TY"];
export const GENDERS = ["Male", "Female", "Other"];

export const classesFor = (course) => (PG_COURSES.includes(course) ? ["FY", "SY"] : CLASSES);

// Returns { libraryNo, course, className, gender } or an ErrorHandler to pass to next()
export const parseStudentFields = (body) => {
  const libraryNo = String(body.libraryNo ?? "").trim();
  const course = String(body.course ?? "").trim();
  const className = String(body.className ?? "").trim();
  const gender = String(body.gender ?? "").trim();

  if (!libraryNo || !course || !className || !gender) {
    return { error: new ErrorHandler("Library number, course, class and gender are required", 400) };
  }
  if (!/^[A-Za-z0-9/-]{1,20}$/.test(libraryNo)) {
    return { error: new ErrorHandler("Library number may contain only letters, digits, / and - (max 20)", 400) };
  }
  if (!COURSES.includes(course)) {
    return { error: new ErrorHandler("Invalid course", 400) };
  }
  if (!classesFor(course).includes(className)) {
    return { error: new ErrorHandler(`Invalid class for ${course}`, 400) };
  }
  if (!GENDERS.includes(gender)) {
    return { error: new ErrorHandler("Invalid gender", 400) };
  }
  return { libraryNo, course, className, gender };
};
