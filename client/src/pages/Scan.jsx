import React, { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { LogIn, LogOut, AlertCircle, Loader2, ArrowRight } from "lucide-react";
import { canUseCamera, scanLibrary, errorMessage, formatTime, formatDuration } from "../api/library";
import Brand from "../components/Brand";
import ScanFlow from "../components/ScanFlow";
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

  // Coming back to the installed app later: show the camera, not the old result
  useEffect(() => {
    if (!token || !isInstalledApp()) return;
    const restart = () => document.visibilityState === "visible" && navigate("/scan", { replace: true });
    document.addEventListener("visibilitychange", restart);
    return () => document.removeEventListener("visibilitychange", restart);
  }, [token, navigate]);

  // Admins do not check in; the home screen app takes them to their dashboard
  if (!token && user?.role === "admin") return <Navigate to="/admin/dashboard" replace />;

  const checkedIn = state.action === "checked_in";
  const dashboard = user?.role === "admin" ? "/admin/dashboard" : "/dashboard";

  return (
    <div className="min-h-screen bg-[#faf6f0] flex flex-col items-center justify-center p-6" style={{ fontFamily: "system-ui, sans-serif" }}>
      <div className="mb-8" style={{ fontFamily: "Georgia, serif" }}>
        <Brand />
      </div>

      <div className="w-full max-w-sm bg-white border border-[#e8ddd0] rounded-3xl shadow-sm p-8 text-center">
        {!token &&
          (canUseCamera() ? (
            <ScanFlow restartOnReturn onDone={() => navigate(dashboard)} />
          ) : (
            <p className="m-0 text-sm text-[#a89070]">
              Open your phone's camera and point it at the QR code on the library door, then tap the link it shows.
            </p>
          ))}

        {token && state.phase === "loading" && (
          <>
            <Loader2 className="w-10 h-10 mx-auto text-orange-500 animate-spin mb-4" />
            <p className="text-sm text-[#a89070]">Recording your scan…</p>
          </>
        )}

        {token && state.phase === "done" && (
          <>
            <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-5 ${checkedIn ? "bg-green-100" : "bg-orange-100"}`}>
              {checkedIn ? <LogIn className="w-9 h-9 text-green-600" /> : <LogOut className="w-9 h-9 text-orange-600" />}
            </div>
            <h1 className="text-2xl font-bold text-[#2d1f0e] mb-1" style={{ fontFamily: "Georgia, serif" }}>
              {checkedIn ? "Checked in" : "Checked out"}
            </h1>
            <p className="text-sm text-[#a89070] mb-6">{state.message}</p>
            <div className="bg-[#faf6f0] rounded-2xl p-4 text-left space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-[#a89070]">Student</span><span className="font-semibold text-[#2d1f0e]">{user?.name}</span></div>
              {user?.libraryNo && <div className="flex justify-between"><span className="text-[#a89070]">Library No</span><span className="font-semibold text-[#2d1f0e]">{user.libraryNo}</span></div>}
              <div className="flex justify-between"><span className="text-[#a89070]">Check-in</span><span className="font-semibold text-[#2d1f0e]">{formatTime(state.visit.checkInAt)}</span></div>
              {!checkedIn && (
                <>
                  <div className="flex justify-between"><span className="text-[#a89070]">Check-out</span><span className="font-semibold text-[#2d1f0e]">{formatTime(state.visit.checkOutAt)}</span></div>
                  <div className="flex justify-between"><span className="text-[#a89070]">Time inside</span><span className="font-semibold text-[#2d1f0e]">{formatDuration(state.visit.checkInAt, state.visit.checkOutAt)}</span></div>
                </>
              )}
            </div>
            {checkedIn && <p className="text-xs text-[#c4a882] mt-4">Scan the same QR code again when you leave.</p>}
          </>
        )}

        {token && state.phase === "error" && (
          <>
            <AlertCircle className="w-12 h-12 mx-auto text-red-500 mb-4" />
            <h1 className="text-xl font-bold text-[#2d1f0e] mb-2" style={{ fontFamily: "Georgia, serif" }}>Scan not recorded</h1>
            <p className="text-sm text-[#a89070]">{state.message}</p>
          </>
        )}
      </div>

      <Link to={dashboard} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-orange-600 hover:text-orange-700">
        Go to dashboard <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
};

export default Scan;
