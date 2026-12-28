import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { toast } from "react-hot-toast";
import { Loader2, Pencil, UserPlus } from "lucide-react";
import Modal from "./Modal";
import { userSaved } from "../store/slices/userSlice";
import { createStudent, fetchStudent, updateStudent } from "../api/students";
import {
  BLOOD_GROUPS,
  COURSES,
  GENDERS,
  LIBRARY_NO_PATTERN,
  MOBILE_PATTERN,
  classesFor,
} from "../constants/studentFields";

const inputClass =
  "w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all invalid:text-gray-500";
const labelClass = "block text-[10px] uppercase tracking-[0.2em] text-gray-500 font-bold mb-1.5";

const emptyForm = {
  name: "", libraryNo: "", course: "", className: "", dob: "",
  gender: "", bloodGroup: "", mobile: "", address: "", email: "",
};

const Field = ({ label, className = "", children }) => (
  <label className={`block ${className}`}>
    <span className={labelClass}>{label}</span>
    {children}
  </label>
);

const Options = ({ values }) => (
  <>
    <option value="" disabled>Select</option>
    {values.map((v) => <option key={v} value={v}>{v}</option>)}
  </>
);

// Admin form to create a student, or edit one when `studentId` is given.
// No password here: the student sets it from the emailed link.
const AddUserPopup = ({ studentId, onClose }) => {
  const dispatch = useDispatch();
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(Boolean(studentId));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!studentId) return;
    fetchStudent(studentId)
      .then(({ user }) => {
        setForm(Object.fromEntries(Object.keys(emptyForm).map((key) => [key, user[key] ?? ""])));
        setLoading(false);
      })
      .catch((error) => {
        toast.error(error.response?.data?.message || "Could not load the student");
        onClose();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per student
  }, [studentId]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleCourse = (e) => {
    const course = e.target.value;
    setForm((f) => ({
      ...f,
      course,
      className: classesFor(course).includes(f.className) ? f.className : "",
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const data = studentId ? await updateStudent(studentId, form) : await createStudent(form);
      dispatch(userSaved(data.user));
      toast.success(data.message);
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save the student");
      setSaving(false);
    }
  };

  return (
    <Modal
      title={studentId ? "Edit Student" : "Add Student"}
      subtitle={studentId ? "Update the student record" : "They get an email link to set their password"}
      icon={studentId ? <Pencil className="w-6 h-6" /> : <UserPlus className="w-6 h-6" />}
      onClose={onClose}
      width="md:w-[600px]"
    >
      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-orange-500" /></div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Library number">
              <input type="text" required pattern={LIBRARY_NO_PATTERN} title="Letters, digits, / and - only (max 20)"
                value={form.libraryNo} onChange={set("libraryNo")} placeholder="e.g. 2481" className={inputClass} />
            </Field>
            <Field label="Full name">
              <input type="text" required minLength={2} maxLength={100} value={form.name} onChange={set("name")}
                placeholder="e.g. Riya Sharma" className={inputClass} />
            </Field>
            <Field label="Course">
              <select required value={form.course} onChange={handleCourse} className={inputClass}>
                <Options values={COURSES} />
              </select>
            </Field>
            <Field label="Class">
              <select required value={form.className} onChange={set("className")} className={inputClass}>
                <Options values={classesFor(form.course)} />
              </select>
            </Field>
            <Field label="Date of birth">
              <input type="date" required value={form.dob} onChange={set("dob")} className={inputClass} />
            </Field>
            <Field label="Gender">
              <select required value={GENDERS.includes(form.gender) ? form.gender : ""} onChange={set("gender")} className={inputClass}>
                <Options values={GENDERS} />
              </select>
            </Field>
            <Field label="Blood group">
              <select required value={form.bloodGroup} onChange={set("bloodGroup")} className={inputClass}>
                <Options values={BLOOD_GROUPS} />
              </select>
            </Field>
            <Field label="Mobile number">
              <input type="tel" required pattern={MOBILE_PATTERN} title="10 digits starting with 6, 7, 8 or 9"
                maxLength={10} value={form.mobile} onChange={set("mobile")} placeholder="10 digits" className={inputClass} />
            </Field>
            <Field label="Email address" className="col-span-2">
              <input type="email" required maxLength={254} value={form.email} onChange={set("email")}
                placeholder="student@example.com" className={inputClass} />
            </Field>
            <Field label="Residential address" className="col-span-2">
              <textarea required rows={3} maxLength={500} value={form.address} onChange={set("address")}
                placeholder="Complete address" className={`${inputClass} resize-none`} />
            </Field>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-4 mt-2 bg-black text-white rounded-2xl font-bold uppercase text-xs tracking-[0.2em] hover:bg-orange-600 transition-all shadow-lg shadow-black/10 active:scale-[0.98] disabled:bg-gray-300 flex items-center justify-center gap-2"
          >
            {saving ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
            ) : studentId ? "Save Changes" : "Add Student"}
          </button>
        </form>
      )}
    </Modal>
  );
};

export default AddUserPopup;
