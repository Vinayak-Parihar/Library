import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ScanLine, LogIn, Clock, CalendarOff, DoorOpen, DoorClosed, Smartphone } from "lucide-react";
import QrScanner from "./QrScanner";
import {
  fetchMyLibrary,
  scanLibrary,
  tokenFromQr,
  errorMessage,
  formatTime,
  formatDate,
  formatDuration,
  DAY_NAMES,
  hoursText,
} from "../api/library";

const METHOD_LABEL = { scan: "Scanned", auto: "Auto (closing)", admin: "By admin" };

// Student view: am I inside, scan in/out, opening hours, holidays and my visit history
const LibraryCheckIn = () => {
  const [data, setData] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchMyLibrary()
      .then(setData)
      .catch((e) => toast.error(errorMessage(e, "Could not load library status")));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleResult = useCallback(
    async (text) => {
      setScanning(false);
      const token = tokenFromQr(text);
      if (!token) {
        toast.error("That is not the library QR code");
        return;
      }
      setBusy(true);
      try {
        const res = await scanLibrary(token);
        toast.success(res.message);
        load();
      } catch (e) {
        toast.error(errorMessage(e, "Scan failed"));
      } finally {
        setBusy(false);
      }
    },
    [load]
  );

  if (!data) {
    return (
      <div className="p-8 flex justify-center">
        <div className="w-6 h-6 border-2 border-[#e8ddd0] border-t-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  const { status, current, visits, holidays } = data;
  const canUseCamera = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;

  return (
    <main className="p-7 pb-10 min-h-full bg-[#faf6f0]" style={{ fontFamily: "system-ui, sans-serif" }}>
      <p className="text-[9px] font-extrabold tracking-[0.28em] uppercase text-orange-500 mb-1.5">Library</p>
      <h1 className="text-[22px] font-black text-[#2d1f0e] m-0" style={{ fontFamily: "Georgia, serif" }}>Check-in</h1>
      <p className="text-[11px] text-[#a89070] mt-1 mb-6">Scan the QR code on the library door when you enter and again when you leave.</p>

      <div className="grid gap-4 lg:grid-cols-3 mb-6">
        {/* Current state + scan */}
        <div className={`lg:col-span-2 rounded-2xl p-6 border-[1.5px] ${current ? "bg-green-50 border-green-200" : "bg-white border-[#e8ddd0]"}`}>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#a89070] mb-2">Your status</p>
              {current ? (
                <>
                  <p className="text-2xl font-black text-green-700" style={{ fontFamily: "Georgia, serif" }}>Inside the library</p>
                  <p className="text-sm text-green-700/80 mt-1">
                    Checked in at {formatTime(current.checkInAt)} · {formatDuration(current.checkInAt)} so far
                  </p>
                </>
              ) : (
                <>
                  <p className="text-2xl font-black text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>Not checked in</p>
                  <p className="text-sm text-[#a89070] mt-1">Scan the door QR code to check in.</p>
                </>
              )}
            </div>
            {canUseCamera && (
              <button
                onClick={() => setScanning(true)}
                disabled={busy}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white text-[11px] font-extrabold tracking-[0.15em] uppercase shadow-lg shadow-orange-500/25"
              >
                <ScanLine className="w-4 h-4" />
                {current ? "Scan to check out" : "Scan to check in"}
              </button>
            )}
          </div>
          {!canUseCamera && (
            <div className="mt-5 flex items-start gap-3 rounded-xl bg-[#faf6f0] border border-[#e8ddd0] p-4 text-[12px] text-[#a89070]">
              <Smartphone className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
              <span>
                Open your phone's camera and point it at the QR code on the library door, then tap the link it shows.
                {" "}(Scanning inside the app needs a secure https:// address.)
              </span>
            </div>
          )}
        </div>

        {/* Library open / closed */}
        <div className="rounded-2xl p-6 bg-white border-[1.5px] border-[#e8ddd0]">
          <div className="flex items-center gap-2 mb-3">
            {status.open ? <DoorOpen className="w-5 h-5 text-green-600" /> : <DoorClosed className="w-5 h-5 text-red-500" />}
            <span className={`text-sm font-extrabold ${status.open ? "text-green-700" : "text-red-600"}`}>
              {status.open ? "Open now" : "Closed now"}
            </span>
          </div>
          <p className="text-[12px] text-[#a89070] mb-4">
            {status.holiday
              ? `Holiday today: ${status.holiday.reason}`
              : status.hours
              ? `Today: ${hoursText(status.hours, " to ")}`
              : "Closed today"}
          </p>
          <ul className="space-y-1 text-[11px]">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
              const h = status.schedule[d];
              return (
                <li key={d} className="flex justify-between">
                  <span className="text-[#a89070]">{DAY_NAMES[d]}</span>
                  <span className={h ? "text-[#2d1f0e] font-semibold" : "text-red-500 font-semibold"}>{h ? hoursText(h) : "Closed"}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {holidays.length > 0 && (
        <div className="rounded-2xl p-5 bg-white border-[1.5px] border-[#e8ddd0] mb-6">
          <p className="flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] uppercase text-[#a89070] mb-3">
            <CalendarOff className="w-3.5 h-3.5" /> Upcoming holidays
          </p>
          <div className="flex flex-wrap gap-2">
            {holidays.map((h) => (
              <span key={h.id} className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-100 text-[11px] text-red-700">
                <b>{formatDate(h.date)}</b> · {h.reason}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* History */}
      <div className="rounded-2xl bg-white border-[1.5px] border-[#e8ddd0] overflow-hidden">
        <p className="flex items-center gap-2 px-5 py-4 text-[10px] font-bold tracking-[0.2em] uppercase text-[#a89070] border-b border-[#e8ddd0]">
          <Clock className="w-3.5 h-3.5" /> My recent visits
        </p>
        {visits.length === 0 ? (
          <p className="p-8 text-center text-[12px] text-[#a89070]">No visits yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead className="bg-[#f5ede0] text-[8px] font-extrabold tracking-[0.22em] uppercase text-[#c4a882]">
                <tr>
                  {["Date", "Check-in", "Check-out", "Time inside", "Checked out"].map((h) => (
                    <th key={h} className="text-left px-5 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visits.map((v) => (
                  <tr key={v.id} className="border-t border-[#e8ddd0]">
                    <td className="px-5 py-3 whitespace-nowrap font-semibold text-[#2d1f0e]">{formatDate(v.visitDate)}</td>
                    <td className="px-5 py-3 whitespace-nowrap text-[#2d1f0e]">
                      <span className="inline-flex items-center gap-1"><LogIn className="w-3 h-3 text-green-600" />{formatTime(v.checkInAt)}</span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-[#2d1f0e]">{v.checkOutAt ? formatTime(v.checkOutAt) : <span className="text-green-600 font-bold">Inside</span>}</td>
                    <td className="px-5 py-3 whitespace-nowrap text-[#a89070]">{formatDuration(v.checkInAt, v.checkOutAt)}</td>
                    <td className="px-5 py-3 whitespace-nowrap text-[#a89070]">{v.checkOutMethod ? METHOD_LABEL[v.checkOutMethod] : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {scanning && <QrScanner onResult={handleResult} onClose={() => setScanning(false)} />}
    </main>
  );
};

export default LibraryCheckIn;
