// Camera scan of the door QR code, then the result. Used by the popup and the /scan page
import React, { lazy, useCallback, useEffect, useState } from "react";
import { LogIn, LogOut, XCircle } from "lucide-react";
import LoadBoundary from "./LoadBoundary";
import { LIBRARY_SCANNED, errorMessage, formatTime, scanLibrary, tokenFromQr } from "../api/library";

import Button from "./ui/Button";
// The tick draws itself inside a ring that ripples outwards; the words then rise into place
const ANIMATION = `
  @keyframes scan-pop { 0% { transform: scale(0.4); opacity: 0 } 60% { transform: scale(1.12); opacity: 1 } 100% { transform: scale(1) } }
  @keyframes scan-ripple { 0% { transform: scale(1); opacity: 0.6 } 100% { transform: scale(1.9); opacity: 0 } }
  @keyframes scan-draw { to { stroke-dashoffset: 0 } }
  @keyframes scan-rise { from { transform: translateY(10px); opacity: 0 } to { transform: none; opacity: 1 } }
  .scan-pop { animation: scan-pop 0.5s ease-out both }
  .scan-ripple { animation: scan-ripple 1.2s ease-out 0.3s 2 both }
  .scan-tick { stroke-dasharray: 48; stroke-dashoffset: 48; animation: scan-draw 0.45s ease-out 0.35s forwards }
  .scan-rise { animation: scan-rise 0.4s ease-out 0.55s both }
  @media (prefers-reduced-motion: reduce) {
    .scan-pop, .scan-rise, .scan-ripple { animation: none }
    .scan-ripple { opacity: 0 }
    .scan-tick { animation: none; stroke-dashoffset: 0 }
  }
`;

// The camera and QR reading code is only needed once someone scans
const QrScanner = lazy(() => import("./QrScanner"));


const Success = ({ entered, time, onDone }) => {
  const Icon = entered ? LogIn : LogOut;
  return (
    <div className="flex flex-col items-center text-center py-4" role="status">
      <style>{ANIMATION}</style>
      <div className="relative w-24 h-24 mb-5">
        <span className="scan-ripple absolute inset-0 rounded-full bg-green-400" />
        <span className="scan-pop absolute inset-0 rounded-full bg-green-500 flex items-center justify-center shadow-lg shadow-green-500/40">
          <svg viewBox="0 0 48 48" className="w-14 h-14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path className="scan-tick" d="M11 25l9 9 17-19" />
          </svg>
        </span>
      </div>
      <div className="scan-rise flex flex-col items-center">
        <p className="m-0 text-xl font-bold text-ink" style={{ fontFamily: "var(--font-serif)" }}>
          {entered ? "You are in the library" : "You have left the library"}
        </p>
        <p className="mt-2 mb-5 flex items-center gap-2 text-sm text-ink-soft">
          <Icon className="w-4 h-4" />
          {entered ? "Checked in" : "Checked out"} at {formatTime(time)}
        </p>
        <Button autoFocus onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
};

// restartOnReturn: an installed app stays open in the background for hours, so go back
// to a fresh camera instead of showing an old result or a frozen picture.
// fullScreen: the camera fills the screen, so words are white and results sit on a white card
const ScanFlow = ({ onDone, restartOnReturn = false, titleClass = "text-center", fullScreen = false }) => {
  const [result, setResult] = useState({ step: "camera" }); // then saving, then done or failed
  const [run, setRun] = useState(0); // a new number remounts the camera

  useEffect(() => {
    if (!restartOnReturn) return;
    const restart = () => {
      if (document.visibilityState !== "visible") return;
      setResult((current) => (current.step === "saving" ? current : { step: "camera" }));
      setRun((n) => n + 1);
    };
    document.addEventListener("visibilitychange", restart);
    return () => document.removeEventListener("visibilitychange", restart);
  }, [restartOnReturn]);

  // Stays the same function: QrScanner restarts the camera when it changes
  const handleResult = useCallback(async (text) => {
    const token = tokenFromQr(text);
    if (!token) {
      setResult({ step: "failed", message: "That is not the library QR code" });
      return;
    }
    setResult({ step: "saving" }); // removes QrScanner, which turns the camera off
    try {
      const { action, visit } = await scanLibrary(token);
      const entered = action === "checked_in";
      window.dispatchEvent(new Event(LIBRARY_SCANNED));
      setResult({ step: "done", entered, time: entered ? visit.checkInAt : visit.checkOutAt });
    } catch (error) {
      // The login has ended: scanning again cannot work until the student signs in
      if (error.response?.status === 401) {
        window.location.assign("/login?next=%2Fscan");
        return;
      }
      setResult({ step: "failed", message: errorMessage(error, "Scan failed") });
    }
  }, []);

  const outcome = (
    <>
      {result.step === "saving" && (
        <div className="flex flex-col items-center gap-3 py-10" role="status">
          <div className="w-10 h-10 border-4 border-line border-t-orange-500 rounded-full animate-spin" />
          <p className="m-0 text-sm text-ink-soft">Checking…</p>
        </div>
      )}

      {result.step === "done" && <Success entered={result.entered} time={result.time} onDone={onDone} />}

      {result.step === "failed" && (
        <div className="flex flex-col items-center text-center py-4" role="alert">
          <XCircle className="w-16 h-16 text-red-700 mb-4" />
          <p className="mt-0 mb-5 text-sm font-semibold text-ink">{result.message}</p>
          <Button autoFocus onClick={() => setResult({ step: "camera" })}>
            Scan again
          </Button>
        </div>
      )}
    </>
  );

  return (
    <>
      {result.step === "camera" && (
        <p className={`m-0 min-h-5 text-sm font-bold ${fullScreen ? "relative z-10 mb-4 text-white drop-shadow" : "mb-3 text-ink"} ${titleClass}`}>
          Scan the QR code on the library door
        </p>
      )}

      {result.step === "camera" && (
        <LoadBoundary key={run} className="py-10">
          <QrScanner onResult={handleResult} full={fullScreen} />
        </LoadBoundary>
      )}

      {result.step !== "camera" &&
        (fullScreen ? <div className="rounded-3xl bg-white p-5 shadow-lg">{outcome}</div> : outcome)}
    </>
  );
};

export default ScanFlow;
