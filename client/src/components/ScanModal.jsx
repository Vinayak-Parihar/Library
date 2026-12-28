// Popup that scans the door QR code, checks the student in or out, and says so
import React, { useCallback, useEffect, useRef, useState } from "react";
import { LogIn, LogOut, X, XCircle } from "lucide-react";
import QrScanner from "./QrScanner";
import { LIBRARY_SCANNED, errorMessage, formatTime, scanLibrary, tokenFromQr } from "../api/library";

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

const BUTTON = "h-10 px-6 rounded-xl text-xs font-extrabold uppercase tracking-widest";

const Success = ({ entered, time, onClose }) => {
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
        <p className="m-0 text-xl font-black text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>
          {entered ? "You are in the library" : "You have left the library"}
        </p>
        <p className="mt-2 mb-5 flex items-center gap-2 text-sm text-[#a89070]">
          <Icon className="w-4 h-4" />
          {entered ? "Checked in" : "Checked out"} at {formatTime(time)}
        </p>
        <button type="button" autoFocus onClick={onClose} className={`${BUTTON} bg-green-600 text-white hover:bg-green-700`}>
          Done
        </button>
      </div>
    </div>
  );
};

const ScanModal = ({ onClose }) => {
  const dialog = useRef(null);
  const [result, setResult] = useState({ step: "camera" }); // then saving, then done or failed

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
  }, []);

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
      setResult({ step: "failed", message: errorMessage(error, "Scan failed") });
    }
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()} // the dimmed area
      aria-label="Scan library QR code"
      className="m-auto w-[calc(100%-32px)] max-w-sm max-h-[90dvh] p-0 rounded-2xl border border-[#e8ddd0] bg-white backdrop:bg-black/50"
      style={{ fontFamily: "system-ui, sans-serif" }}
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <p className="m-0 text-sm font-extrabold text-[#2d1f0e]">
            {result.step === "camera" ? "Scan the QR code on the library door" : ""}
          </p>
          <button type="button" onClick={() => dialog.current.close()} aria-label="Close" className="text-[#a89070] hover:text-[#2d1f0e]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {result.step === "camera" && <QrScanner onResult={handleResult} />}

        {result.step === "saving" && (
          <div className="flex flex-col items-center gap-3 py-10" role="status">
            <div className="w-10 h-10 border-4 border-[#e8ddd0] border-t-orange-500 rounded-full animate-spin" />
            <p className="m-0 text-sm text-[#a89070]">Checking…</p>
          </div>
        )}

        {result.step === "done" && <Success entered={result.entered} time={result.time} onClose={() => dialog.current.close()} />}

        {result.step === "failed" && (
          <div className="flex flex-col items-center text-center py-4" role="alert">
            <XCircle className="w-16 h-16 text-red-500 mb-4" />
            <p className="mt-0 mb-5 text-sm font-semibold text-[#2d1f0e]">{result.message}</p>
            <button type="button" autoFocus onClick={() => setResult({ step: "camera" })} className={`${BUTTON} bg-orange-500 text-white hover:bg-orange-600`}>
              Scan again
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
};

export default ScanModal;
