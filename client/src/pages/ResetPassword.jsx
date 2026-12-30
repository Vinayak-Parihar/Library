import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, Navigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import { Lock, ArrowRight } from "lucide-react";

import { resetPassword, resetAuthSlice } from "../store/slices/authSlice";
import { AuthShell, AuthHeading, AuthField, authLink } from "../components/auth/AuthShell";
import Button from "../components/ui/Button";

const ResetPassword = () => {
  const { token } = useParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const dispatch = useDispatch();
  const { loading, error, message, isAuthenticated } = useSelector((state) => state.auth);

  const handleResetPassword = (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      return toast.error("Passwords do not match");
    }
    dispatch(resetPassword(token, { password, confirmPassword }));
  };

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(resetAuthSlice());
    }
    if (message) {
      toast.success(message);
      dispatch(resetAuthSlice());
    }
  }, [dispatch, error, message]);

  if (isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AuthShell
      eyebrow="Account Security"
      headline={
        <>
          Almost<br />back to your<br />
          <span className="italic text-orange-400">library.</span>
        </>
      }
      description="Choose a strong password you have not used before to keep your library account secure."
      points={["Use 6 to 20 characters", "Mix letters, numbers and symbols", "Do not reuse a password from another site"]}
    >
      <AuthHeading title="Reset your password">Choose a strong password you have not used before.</AuthHeading>

      <form onSubmit={handleResetPassword} className="space-y-4">
        <AuthField
          label="New password"
          icon={Lock}
          reveal
          required
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password"
        />
        <AuthField
          label="Confirm password"
          icon={Lock}
          reveal
          required
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Type it again"
        />
        <Button type="submit" size="lg" block loading={loading}>
          {loading ? "Updating…" : <>Update password <ArrowRight size={16} aria-hidden="true" /></>}
        </Button>
      </form>

      <p className="m-0 mt-8 border-t border-line pt-6 text-center text-[14px] text-ink-soft">
        Remembered it?{" "}
        <Link to="/login" className={authLink}>
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
};

export default ResetPassword;
