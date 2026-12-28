// Student dashboard: today's check-ins and check-outs
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { DoorClosed, DoorOpen, LogIn, LogOut, Timer } from "lucide-react";
import {
  LIBRARY_SCANNED, errorMessage, fetchMyLibrary, formatDate, formatDuration, formatTime, hoursText, to12h,
} from "../api/library";
import InstallCard from "./InstallCard";

const CARD = "rounded-2xl bg-white border-[1.5px] border-[#e8ddd0]";
const LABEL = "text-[10px] font-bold tracking-[0.2em] uppercase text-[#a89070]";
const METHOD_LABEL = { scan: "Scanned", auto: "Automatic", admin: "By admin" };

const libraryText = (status) => {
  if (status.holiday) return `Library closed today: ${status.holiday.reason}`;
  if (status.closedEarly) return `Library closed early today, at ${to12h(status.closedEarly)}`;
  if (!status.hours) return "Library closed today";
  return `Library ${status.open ? "open" : "closed"} now · today ${hoursText(status.hours)}`;
};

const UserDashboard = () => {
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    fetchMyLibrary()
      .then(setData)
      .catch((e) => toast.error(errorMessage(e, "Could not load today's activity"), { id: "my-today" }));
  }, []);

  useEffect(() => {
    load();
    // The scan button in the header reloads at once; the timer catches automatic check-outs
    window.addEventListener(LIBRARY_SCANNED, load);
    const timer = setInterval(load, 60000);
    return () => {
      window.removeEventListener(LIBRARY_SCANNED, load);
      clearInterval(timer);
    };
  }, [load]);

  // Newest first, as the server sends them
  const today = data ? data.visits.filter((v) => v.visitDate === data.status.date) : [];
  const inside = data?.current;
  const firstIn = today.at(-1)?.checkInAt;
  const lastOut = today.find((v) => v.checkOutAt)?.checkOutAt;
  const spent = today.reduce((sum, v) => sum + ((v.checkOutAt ? new Date(v.checkOutAt) : new Date()) - new Date(v.checkInAt)), 0);

  const tiles = [
    { label: "First check-in", value: firstIn ? formatTime(firstIn) : "–", Icon: LogIn },
    { label: "Last check-out", value: lastOut ? formatTime(lastOut) : "–", Icon: LogOut },
    { label: "Time in library", value: today.length ? formatDuration(new Date(0), new Date(spent)) : "–", Icon: Timer },
  ];

  return (
    <main className="min-h-full bg-[#faf6f0] p-4 pb-10 sm:p-7" style={{ fontFamily: "system-ui, sans-serif" }}>
      <p className="text-[9px] font-extrabold tracking-[0.28em] uppercase text-orange-500 m-0 mb-1.5">Today</p>
      <h1 className="text-[22px] font-black text-[#2d1f0e] m-0" style={{ fontFamily: "Georgia, serif" }}>My Dashboard</h1>
      <p className="text-[11px] text-[#a89070] mt-1 mb-6">
        {data ? `${formatDate(data.status.date)} · ${libraryText(data.status)}` : "Loading…"}
      </p>

      <InstallCard />

      {data && (
        <div className={`rounded-2xl border-[1.5px] p-5 mb-4 flex items-center gap-4 ${inside ? "bg-green-50 border-green-200" : "bg-white border-[#e8ddd0]"}`}>
          {inside ? <DoorOpen className="w-8 h-8 shrink-0 text-green-600" /> : <DoorClosed className="w-8 h-8 shrink-0 text-[#c4a882]" />}
          <div>
            <p className={`m-0 text-lg font-black ${inside ? "text-green-700" : "text-[#2d1f0e]"}`} style={{ fontFamily: "Georgia, serif" }}>
              {inside ? "You are inside the library" : "You are not in the library"}
            </p>
            <p className="m-0 mt-0.5 text-[12px] text-[#6b563c]">
              {inside
                ? `Checked in at ${formatTime(inside.checkInAt)} · ${formatDuration(inside.checkInAt)} so far`
                : data.status.open
                ? "Scan the QR code on the library door to check in."
                : "You can check in when the library is open."}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        {tiles.map((tile) => (
          <div key={tile.label} className={`${CARD} p-4`}>
            <p className={`${LABEL} m-0 flex items-center gap-1.5`}>
              <tile.Icon className="w-3.5 h-3.5 shrink-0" /> {tile.label}
            </p>
            <p className="m-0 mt-2 text-2xl font-black text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>{tile.value}</p>
          </div>
        ))}
      </div>

      <section aria-label="Today's activity" className={`${CARD} p-5`}>
        <p className={`${LABEL} m-0 mb-3`}>Today's check-ins and check-outs</p>
        {!today.length ? (
          <p className="m-0 py-6 text-center text-[12px] text-[#a89070]">{data ? "No check-in yet today" : "Loading…"}</p>
        ) : (
          <ul className="m-0 p-0 list-none">
            {today.map((visit) => (
              <li key={visit.id} className="flex flex-wrap items-center gap-x-6 gap-y-1.5 py-3 border-t first:border-t-0 border-[#f0e8dd] text-[13px] text-[#2d1f0e]">
                <span className="flex items-center gap-2">
                  <LogIn className="w-4 h-4 text-green-600" /> Check-in <strong>{formatTime(visit.checkInAt)}</strong>
                </span>
                <span className="flex items-center gap-2">
                  <LogOut className="w-4 h-4 text-[#a89070]" /> Check-out{" "}
                  <strong className={visit.checkOutAt ? "" : "text-green-700"}>{visit.checkOutAt ? formatTime(visit.checkOutAt) : "Still inside"}</strong>
                  {visit.checkOutMethod && <span className="text-[10px] text-[#a89070]">({METHOD_LABEL[visit.checkOutMethod]})</span>}
                </span>
                <span className="sm:ml-auto text-[12px] text-[#a89070]">{formatDuration(visit.checkInAt, visit.checkOutAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
};

export default UserDashboard;
