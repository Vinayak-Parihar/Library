import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import axios from "axios";
import { ArrowRight, BookOpen, CheckCircle2, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { API_BASE } from "../config.js";

const inputClass =
  "w-full bg-white border border-gray-200 rounded-2xl pl-11 pr-12 py-3.5 text-[14px] text-gray-900 placeholder-gray-300 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all";
const buttonClass =
  "group w-full bg-gray-900 hover:bg-black disabled:bg-gray-400 text-white text-[11px] uppercase tracking-[0.2em] font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-black/10";

const PasswordField = ({ label, value, onChange, show }) => (
  <label className="block">
    <span className="block text-[10px] uppercase tracking-[0.2em] text-gray-500 font-bold mb-2">{label}</span>
    <span className="relative block">
      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
      <input
        type={show ? "text" : "password"}
        required
        minLength={6}
        maxLength={20}
        autoComplete="new-password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="••••••••"
        className={inputClass}
      />
    </span>
  </label>
);

// A new student's first password, opened from the emailed link
const SetPassword = () => {
  const { token } = useParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) return toast.error("Passwords do not match");
    setSaving(true);
    try {
      await axios.put(`${API_BASE}/auth/password/setup/${encodeURIComponent(token)}`, { password, confirmPassword });
      setDone(true);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not create the password");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fafaf8] flex flex-col" style={{ fontFamily: "'Georgia', serif" }}>
      <div className="flex items-center gap-2 p-6 border-b border-gray-100">
        <div className="w-7 h-7 bg-orange-500 rounded-lg flex items-center justify-center">
          <BookOpen className="w-3.5 h-3.5 text-white" />
        </div>
        <span className="text-gray-900 text-[16px] font-semibold">PCMCS</span>
      </div>

      <main className="flex-1 flex flex-col justify-center px-8 py-12">
        <div className="max-w-sm w-full mx-auto">
          {done ? (
            <div>
              <CheckCircle2 className="w-10 h-10 text-green-600 mb-4" />
              <h1 className="text-[32px] text-gray-900 leading-tight mb-2 font-normal">Password created</h1>
              <p className="text-gray-500 text-[13px] mb-8">
                Your account is ready. Sign in with your email address and new password.
              </p>
              <Link to="/login" className={buttonClass}>
                Go to Sign In <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-[32px] text-gray-900 leading-tight mb-2 font-normal">Create your password</h1>
              <p className="text-gray-500 text-[13px] mb-8">
                Welcome to the PCMCS library. Choose a password of 6 to 20 characters.
              </p>
              <form onSubmit={submit} className="space-y-4">
                <PasswordField label="New password" value={password} onChange={setPassword} show={show} />
                <PasswordField label="Confirm password" value={confirmPassword} onChange={setConfirmPassword} show={show} />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="flex items-center gap-2 text-[12px] text-gray-500 hover:text-gray-800"
                >
                  {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  {show ? "Hide passwords" : "Show passwords"}
                </button>
                <button type="submit" disabled={saving} className={buttonClass}>
                  {saving ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
                  ) : (
                    <>Create password <ArrowRight className="w-3.5 h-3.5" /></>
                  )}
                </button>
              </form>
              <p className="text-[12px] text-gray-400 mt-6">
                Link not working? Ask the library to send it again, or use{" "}
                <Link to="/password/forgot" className="text-orange-500 font-semibold">Forgot password</Link>.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default SetPassword;
