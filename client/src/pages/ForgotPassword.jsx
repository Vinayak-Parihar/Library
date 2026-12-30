import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, Navigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { Mail, ArrowRight } from "lucide-react";

import { forgotPassword, resetAuthSlice } from "../store/slices/authSlice";
import { AuthShell, AuthHeading, AuthField, authLink } from "../components/auth/AuthShell";
import Button from "../components/ui/Button";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const dispatch = useDispatch();

  const { loading, error, message, isAuthenticated } = useSelector((state) => state.auth);

  const handleForgotPassword = (e) => {
    e.preventDefault();
    dispatch(forgotPassword(email));
  };

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(resetAuthSlice());
    }
  }, [dispatch, error]);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <AuthShell
      eyebrow="Account Recovery"
      headline={
        <>
          Back to your<br />library in just<br />
          <span className="italic text-orange-400">moments.</span>
        </>
      }
      description="Enter your registered email and we will send you a secure link to reset your password."
      points={["The link works once", "It expires after 10 minutes", "Check your spam folder if it does not arrive"]}
    >
      {message ? (
        <div>
          <AuthHeading title="Check your inbox">
            We sent a recovery link to <strong className="font-semibold text-ink">{email}</strong>. It expires in 10 minutes.
          </AuthHeading>

          <div className="mb-8 flex items-start gap-4 rounded-2xl border-[1.5px] border-line bg-white p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand-strong" aria-hidden="true">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h2 className="m-0 mb-1 font-sans text-[14px] font-semibold text-ink">Did not receive it?</h2>
              <p className="m-0 text-[14px] leading-relaxed text-ink-soft">
                Check your spam folder, or go back and enter your email address again.
              </p>
            </div>
          </div>

          <Link to="/login" onClick={() => dispatch(resetAuthSlice())} className="btn btn-primary btn-lg btn-block">
            Back to sign in <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          <AuthHeading title="Forgot your password?">Enter your email and we will send a recovery link.</AuthHeading>

          <form onSubmit={handleForgotPassword} className="space-y-4">
            <AuthField
              label="Registered email"
              icon={Mail}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <Button type="submit" size="lg" block loading={loading}>
              {loading ? "Sending link…" : <>Send recovery link <ArrowRight size={16} aria-hidden="true" /></>}
            </Button>
          </form>

          <p className="m-0 mt-8 border-t border-line pt-6 text-center text-[14px] text-ink-soft">
            Remember your password?{" "}
            <Link to="/login" className={authLink}>
              Sign in
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
};

export default ForgotPassword;
