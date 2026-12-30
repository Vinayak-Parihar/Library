import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import axios from "../api/http.js";
import { ArrowRight, CheckCircle2, Lock } from "lucide-react";
import { API_BASE } from "../config.js";
import { AuthShell, AuthHeading, AuthField, authLink } from "../components/auth/AuthShell";
import Button from "../components/ui/Button";

// A new student's first password, opened from the emailed link
const SetPassword = () => {
  const { token } = useParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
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

  const passwordProps = { icon: Lock, reveal: true, required: true, minLength: 6, maxLength: 20, autoComplete: "new-password", placeholder: "••••••••" };

  return (
    <AuthShell
      eyebrow="New student"
      headline={<>Welcome to<br />your <span className="italic text-orange-400">library.</span></>}
      description="Create a password once, then sign in with your email address."
    >
      {done ? (
        <div role="status">
          <CheckCircle2 className="mb-4 h-10 w-10 text-success" aria-hidden="true" />
          <AuthHeading title="Password created">Your account is ready. Sign in with your email address and new password.</AuthHeading>
          <Link to="/login" className="btn btn-primary btn-lg btn-block">
            Go to Sign In <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          <AuthHeading title="Create your password">Welcome to the college library. Choose a password of 6 to 20 characters.</AuthHeading>
          <form onSubmit={submit} className="space-y-4">
            <AuthField label="New password" value={password} onChange={(e) => setPassword(e.target.value)} {...passwordProps} />
            <AuthField label="Confirm password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} {...passwordProps} />
            <Button type="submit" size="lg" block loading={saving}>
              {saving ? "Saving…" : <>Create password <ArrowRight size={16} aria-hidden="true" /></>}
            </Button>
          </form>
          <p className="m-0 mt-6 text-[13px] text-ink-soft">
            Link not working? Ask the library to send it again, or use{" "}
            <Link to="/password/forgot" className={authLink}>Forgot password</Link>.
          </p>
        </>
      )}
    </AuthShell>
  );
};

export default SetPassword;
