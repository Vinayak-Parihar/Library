import React, { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { LogIn, LogOut, AlertCircle, Loader2, LayoutDashboard, Smartphone } from "lucide-react";
import { canUseCamera, scanLibrary, errorMessage, formatTime, formatDuration } from "../api/library";
import Brand from "../components/Brand";
import ScanFlow from "../components/ScanFlow";
import ScanStatus from "../components/ScanStatus";
import { isInstalledApp } from "../utils/install";

// Two ways in. The phone camera on the door QR opens /scan?t=<token>, which checks the
// student in, or out if they are already inside. The home screen app opens /scan, which
// shows the camera.
const Scan = () => {
  const [params] = useSearchParams();
  const token = params.get("t");
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const [state, setState] = useState({ phase: "loading" });
  const sent = useRef(false); // StrictMode runs effects twice; send the scan once

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    scanLibrary(token)
      .then((data) => {
        // Drop the token from the address, so a reload cannot record a second scan.
        // The router is not told, so this result stays on screen.
        window.history.replaceState(window.history.state, "", "/scan");
        setState({ phase: "done", ...data });
      })
      .catch((e) => setState({ phase: "error", message: errorMessage(e, "Scan failed. Try again.") }));
  }, [token]);

  // Download the dashboard while the student is here, so "Go to dashboard" opens at once.
  // If this fails, opening the dashboard shows the usual "could not be loaded" page.
  useEffect(() => {
    import("./Home").catch(() => {});
    import("../components/UserDashboard").catch(() => {});
  }, []);

  // Coming back to the installed app later: show the camera, not the old result
  useEffect(() => {
    if (!token || !isInstalledApp()) return;
    const restart = () => document.visibilityState === "visible" && navigate("/scan", { replace: true });
    document.addEventListener("visibilitychange", restart);
    return () => document.removeEventListener("visibilitychange", restart);
  }, [token, navigate]);

  // The camera screen is dark, so the phone's status bar turns dark with it
  const live = !token && canUseCamera();
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!live || !meta) return;
    const before = meta.content;
    meta.content = "#1a1612";
    return () => (meta.content = before);
  }, [live]);

  // Admins do not check in; the home screen app takes them to their dashboard
  if (!token && user?.role === "admin") return <Navigate to="/admin/dashboard" replace />;

  const checkedIn = state.action === "checked_in";
  const dashboard = user?.role === "admin" ? "/admin/dashboard" : "/dashboard";

  return (
    <div className={`scan-screen ${live ? "scan-live bg-dark" : "bg-cream"}`} style={{ fontFamily: "var(--font-sans)" }}>
      <header className={`scan-head text-white ${live ? "" : "bg-dark"}`}>
        <Brand dark size={40} />
        <p className="mt-5 mb-0 text-[13px] text-white/70">Hello,</p>
        <h1 className="m-0 text-2xl font-bold text-white break-words" style={{ fontFamily: "var(--font-serif)" }}>
          {user?.name}
        </h1>
        {!token && <ScanStatus />}
      </header>

      <main className={`scan-card text-center ${live ? "" : "bg-white border border-line rounded-3xl shadow-lg p-5"}`}>
        {!token &&
          (live ? (
            <ScanFlow fullScreen restartOnReturn onDone={() => navigate(dashboard)} />
          ) : (
            <>
              <Smartphone className="w-10 h-10 mx-auto mb-3 text-orange-700" aria-hidden="true" />
              <p className="m-0 text-sm text-ink-soft">
                Open your phone's camera and point it at the QR code on the library door, then tap the link it shows.
              </p>
            </>
          ))}

        {token && state.phase === "loading" && (
          <>
            <Loader2 className="w-10 h-10 mx-auto text-orange-700 animate-spin mb-4" />
            <p className="text-sm text-ink-soft">Recording your scan…</p>
          </>
        )}

        {token && state.phase === "done" && (
          <>
            <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-5 ${checkedIn ? "bg-green-100" : "bg-orange-100"}`}>
              {checkedIn ? <LogIn className="w-9 h-9 text-green-600" /> : <LogOut className="w-9 h-9 text-orange-700" />}
            </div>
            <h2 className="text-[length:var(--fs-h1)] font-bold text-ink mb-1" style={{ fontFamily: "var(--font-serif)" }}>
              {checkedIn ? "Checked in" : "Checked out"}
            </h2>
            <p className="text-sm text-ink-soft mb-6">{state.message}</p>
            <div className="bg-cream rounded-2xl p-4 text-left space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-ink-soft">Student</span><span className="font-semibold text-ink">{user?.name}</span></div>
              {user?.libraryNo && <div className="flex justify-between"><span className="text-ink-soft">Library No</span><span className="font-semibold text-ink">{user.libraryNo}</span></div>}
              <div className="flex justify-between"><span className="text-ink-soft">Check-in</span><span className="font-semibold text-ink">{formatTime(state.visit.checkInAt)}</span></div>
              {!checkedIn && (
                <>
                  <div className="flex justify-between"><span className="text-ink-soft">Check-out</span><span className="font-semibold text-ink">{formatTime(state.visit.checkOutAt)}</span></div>
                  <div className="flex justify-between"><span className="text-ink-soft">Time inside</span><span className="font-semibold text-ink">{formatDuration(state.visit.checkInAt, state.visit.checkOutAt)}</span></div>
                </>
              )}
            </div>
            {checkedIn && <p className="text-xs text-ink-soft mt-4">Scan the same QR code again when you leave.</p>}
          </>
        )}

        {token && state.phase === "error" && (
          <>
            <AlertCircle className="w-12 h-12 mx-auto text-red-700 mb-4" />
            <h2 className="text-[length:var(--fs-h2)] font-bold text-ink mb-2" style={{ fontFamily: "var(--font-serif)" }}>Scan not recorded</h2>
            <p className="text-sm text-ink-soft">{state.message}</p>
          </>
        )}
      </main>

      <nav className="scan-foot" aria-label="Main">
        <Link to={dashboard} className={`btn btn-lg btn-block no-underline ${live ? "btn-on-dark bg-white/15 backdrop-blur-md" : "btn-outline"}`}>
          <LayoutDashboard size={18} aria-hidden="true" /> Go to dashboard
        </Link>
      </nav>
    </div>
  );
};

export default Scan;
