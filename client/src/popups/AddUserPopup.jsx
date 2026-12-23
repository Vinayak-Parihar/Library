import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { UserPlus, Mail, Lock, IdCard, X, Loader2 } from "lucide-react";
import { addNewUser } from "../store/slices/userSlice";
import { COURSES, GENDERS, classesFor, LIBRARY_NO_PATTERN } from "../constants/studentFields";

const inputClass =
  "w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all";
const selectClass =
  "w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-sm text-gray-900 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all invalid:text-gray-400";
const labelClass = "block text-[10px] uppercase tracking-[0.2em] text-gray-500 font-bold mb-1.5";

const emptyForm = { name: "", email: "", password: "", libraryNo: "", course: "", className: "", gender: "" };

// Admin form for adding a student. The account is verified at once (no OTP).
const AddUserPopup = ({ onClose }) => {
  const dispatch = useDispatch();
  const { adding } = useSelector((state) => state.users);
  const [form, setForm] = useState(emptyForm);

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
    if (adding) return;
    const ok = await dispatch(addNewUser(form));
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm p-5 flex items-center justify-center z-[100]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full md:w-[520px] max-h-full overflow-y-auto bg-white rounded-3xl shadow-2xl border border-gray-100">
        <div className="p-8">
          <header className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-xl text-orange-600">
                <UserPlus className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 tracking-tight">Add New User</h3>
                <p className="text-xs text-gray-400">Student account, verified without OTP</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </header>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className={labelClass}>Full name</label>
              <div className="relative">
                <UserPlus className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input type="text" required value={form.name} onChange={set("name")} placeholder="e.g. Riya Sharma" className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Library number</label>
                <div className="relative">
                  <IdCard className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    required
                    pattern={LIBRARY_NO_PATTERN}
                    title="Letters, digits, / and - only (max 20)"
                    value={form.libraryNo}
                    onChange={set("libraryNo")}
                    placeholder="e.g. 2481"
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Gender</label>
                <select required value={form.gender} onChange={set("gender")} className={selectClass}>
                  <option value="" disabled>Select</option>
                  {GENDERS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Course</label>
                <select required value={form.course} onChange={handleCourse} className={selectClass}>
                  <option value="" disabled>Select</option>
                  {COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className={labelClass}>Class</label>
                <select required value={form.className} onChange={set("className")} className={selectClass}>
                  <option value="" disabled>Select</option>
                  {classesFor(form.course).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className={labelClass}>Email address</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input type="email" required value={form.email} onChange={set("email")} placeholder="student@example.com" className={inputClass} />
              </div>
            </div>

            <div>
              <label className={labelClass}>Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={set("password")}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                  className={inputClass}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={adding}
              className="w-full py-4 mt-2 bg-black text-white rounded-2xl font-bold uppercase text-xs tracking-[0.2em] hover:bg-orange-600 transition-all shadow-lg shadow-black/10 active:scale-[0.98] disabled:bg-gray-300 flex items-center justify-center gap-2"
            >
              {adding ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Adding…
                </>
              ) : (
                "Add User"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AddUserPopup;
