import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Mail, Lock, ArrowRight } from "lucide-react";
import { loginUser, clearAllErrors } from "../store/slices/authSlice";
import { AuthShell, AuthHeading, AuthField, authLink } from "../components/auth/AuthShell";
import Button from "../components/ui/Button";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);

  // GuestRoute (App.jsx) redirects once the login succeeds, honouring ?next=
  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    const data = await dispatch(loginUser({ email, password }));
    if (data?.user) {
      toast.success(data.message || "Logged in successfully!");
    }
  };

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(clearAllErrors());
    }
  }, [dispatch, error]);

  return (
    <AuthShell
      eyebrow="Library Management"
      headline={
        <>
          Every great<br />library starts<br />with <span className="italic text-orange-400">order.</span>
        </>
      }
      description="Your books, visits and due dates in one place, kept by the library for Panchavati College students and staff."
      points={[
        "Scan the QR code at the library door to check in and out",
        "Search the catalogue and see what you have borrowed",
        "Get an email reminder before a book is due",
      ]}
    >
      <AuthHeading title="Sign in to your library">Enter your credentials to continue.</AuthHeading>

      <form onSubmit={handleLogin} className="space-y-4">
        <AuthField
          label="Email address"
          icon={Mail}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <AuthField
          label="Password"
          icon={Lock}
          reveal
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Your password"
        />

        <div className="flex justify-end">
          <Link to="/password/forgot" className={`${authLink} inline-flex min-h-11 items-center text-[13px]`}>
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" block loading={loading}>
          {loading ? "Signing in…" : <>Sign in <ArrowRight size={16} aria-hidden="true" /></>}
        </Button>
      </form>

      <p className="m-0 mt-8 border-t border-line pt-6 text-center text-[14px] leading-relaxed text-ink-soft">
        New student? The library creates your account. Use the link in your email to set a password, or choose “Forgot
        password”.
      </p>
    </AuthShell>
  );
};

export default Login;
