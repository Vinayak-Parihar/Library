import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ScanLine, LogIn, Clock, CalendarOff, DoorOpen, DoorClosed, Smartphone } from "lucide-react";
import ScanModal from "./ScanModal";
import HoursRow from "./HoursRow";
import PageHeader from "./ui/PageHeader";
import Button from "./ui/Button";
import EmptyState from "./ui/EmptyState";
import Spinner from "./ui/Spinner";
import {
  LIBRARY_SCANNED,
  canUseCamera,
  fetchMyLibrary,
  errorMessage,
  to12h,
  formatTime,
  formatDate,
  formatDuration,
  hoursText,
} from "../api/library";

const METHOD_LABEL = { scan: "Scanned", auto: "Auto (closing)", admin: "By admin" };

// Student view: am I inside, scan in/out, opening hours, holidays and my visit history
const LibraryCheckIn = () => {
  const [data, setData] = useState(null);
  const [scanning, setScanning] = useState(false);

  const load = useCallback(() => {
    fetchMyLibrary()
      .then(setData)
      .catch((e) => toast.error(errorMessage(e, "Could not load library status")));
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(LIBRARY_SCANNED, load);
    return () => window.removeEventListener(LIBRARY_SCANNED, load);
  }, [load]);

  const cameraReady = canUseCamera();

  if (!data) {
    return (
      <div className="p-8 flex justify-center">
        <Spinner className="py-0" />
      </div>
    );
  }

  const { status, current, visits, holidays } = data;

  return (
    <div className="page min-h-full bg-cream">
      <PageHeader
        eyebrow="Student"
        title="Check-in"
        subtitle="Scan the QR code on the library door when you enter and again when you leave."
      />

      <div className="grid gap-4 lg:grid-cols-3 mb-6">
        {/* Current state + scan */}
        <div className={`lg:col-span-2 rounded-2xl p-6 border-[1.5px] ${current ? "bg-green-50 border-green-200" : "bg-white border-line"}`}>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-ink-soft mb-2">Your status</p>
              {current ? (
                <>
                  <p className="text-2xl font-bold text-green-700" style={{ fontFamily: "var(--font-serif)" }}>Inside the library</p>
                  <p className="text-sm text-green-700/80 mt-1">
                    Checked in at {formatTime(current.checkInAt)} · {formatDuration(current.checkInAt)} so far
                  </p>
                </>
              ) : (
                <>
                  <p className="text-2xl font-bold text-ink" style={{ fontFamily: "var(--font-serif)" }}>Not checked in</p>
                  <p className="text-sm text-ink-soft mt-1">Scan the door QR code to check in.</p>
                </>
              )}
            </div>
            {cameraReady && (
              <Button size="lg" icon={ScanLine} onClick={() => setScanning(true)}>
                {current ? "Scan to check out" : "Scan to check in"}
              </Button>
            )}
          </div>
          {!cameraReady && (
            <div className="mt-5 flex items-start gap-3 rounded-xl bg-cream border border-line p-4 text-[13px] text-ink-soft">
              <Smartphone className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
              <span>
                Open your phone's camera and point it at the QR code on the library door, then tap the link it shows.
                {" "}(Scanning inside the app needs a secure https:// address.)
              </span>
            </div>
          )}
        </div>

        {/* Library open / closed */}
        <div className="rounded-2xl p-6 bg-white border-[1.5px] border-line">
          <div className="flex items-center gap-2 mb-3">
            {status.open ? <DoorOpen className="w-5 h-5 text-green-600" /> : <DoorClosed className="w-5 h-5 text-red-700" />}
            <span className={`text-sm font-bold ${status.open ? "text-green-700" : "text-red-700"}`}>
              {status.open ? "Open now" : "Closed now"}
            </span>
          </div>
          <p className="text-[13px] text-ink-soft mb-4">
            {status.holiday
              ? `Holiday today: ${status.holiday.reason}`
              : status.closedEarly
              ? `Closed early today, at ${to12h(status.closedEarly)}`
              : status.hours
              ? `Today: ${hoursText(status.hours, " to ")}`
              : "Closed today"}
          </p>
          <ul className="space-y-1 text-[12px]">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <HoursRow key={d} day={d} hours={status.schedule[d]} />
            ))}
          </ul>
        </div>
      </div>

      {holidays.length > 0 && (
        <div className="rounded-2xl p-5 bg-white border-[1.5px] border-line mb-6">
          <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] uppercase text-ink-soft mb-3">
            <CalendarOff className="w-3.5 h-3.5" /> Upcoming holidays
          </p>
          <div className="flex flex-wrap gap-2">
            {holidays.map((h) => (
              <span key={h.id} className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-100 text-[12px] text-red-700">
                <b>{formatDate(h.date)}</b> · {h.reason}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* History */}
      <div className="rounded-2xl bg-white border-[1.5px] border-line overflow-hidden">
        <p className="flex items-center gap-2 px-5 py-4 text-[11px] font-semibold tracking-[0.14em] uppercase text-ink-soft border-b border-line">
          <Clock className="w-3.5 h-3.5" /> My recent visits
        </p>
        {visits.length === 0 ? (
          <EmptyState compact icon={DoorOpen} title="No visits yet" description="Your check-ins and check-outs will be listed here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="rtable-cards w-full text-[13px]">
              <thead className="bg-cream-deep text-[11px] font-semibold tracking-[0.14em] uppercase text-ink-soft">
                <tr>
                  {["Date", "Check-in", "Check-out", "Time inside", "Checked out"].map((h) => (
                    <th key={h} className="text-left px-5 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visits.map((v) => (
                  <tr key={v.id} className="border-t border-line">
                    <td data-label="Date" data-primary className="px-5 py-3 whitespace-nowrap font-semibold text-ink">{formatDate(v.visitDate)}</td>
                    <td data-label="Check-in" className="px-5 py-3 whitespace-nowrap text-ink">
                      <span className="inline-flex items-center gap-1"><LogIn className="w-3 h-3 text-green-600" />{formatTime(v.checkInAt)}</span>
                    </td>
                    <td data-label="Check-out" className="px-5 py-3 whitespace-nowrap text-ink">{v.checkOutAt ? formatTime(v.checkOutAt) : <span className="text-green-600 font-bold">Inside</span>}</td>
                    <td data-label="Time inside" className="px-5 py-3 whitespace-nowrap text-ink-soft">{formatDuration(v.checkInAt, v.checkOutAt)}</td>
                    <td data-label="Checked out by" className="px-5 py-3 whitespace-nowrap text-ink-soft">{v.checkOutMethod ? METHOD_LABEL[v.checkOutMethod] : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {scanning && <ScanModal onClose={() => setScanning(false)} />}
    </div>
  );
};

export default LibraryCheckIn;
