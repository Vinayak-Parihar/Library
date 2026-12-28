// Admin dashboard: what is happening in the library today
import React, { useState } from "react";
import toast from "react-hot-toast";
import { ArrowRight, Clock, DoorOpen, LogIn, LogOut, Timer, Users } from "lucide-react";
import { checkoutVisit, errorMessage, formatDuration, formatTime, hoursText, to12h } from "../api/library";

const CARD = "rounded-2xl bg-white border-[1.5px] border-[#e8ddd0]";
const LABEL = "text-[10px] font-bold tracking-[0.2em] uppercase text-[#a89070]";
const SHOWN_INSIDE = 8;
const SHOWN_ACTIVITY = 6;

const averageStay = (visits) => {
  const done = visits.filter((v) => v.checkOutAt);
  if (!done.length) return "–";
  const total = done.reduce((sum, v) => sum + (new Date(v.checkOutAt) - new Date(v.checkInAt)), 0);
  return formatDuration(new Date(0), new Date(total / done.length));
};

// The newest check-ins and check-outs, newest first
const activity = (visits) =>
  visits
    .flatMap((v) => [
      { key: `in-${v.id}`, name: v.user.name, at: v.checkInAt, in: true },
      ...(v.checkOutAt
        ? [{ key: `out-${v.id}`, name: v.user.name, at: v.checkOutAt, note: { auto: "automatic", admin: "by admin" }[v.checkOutMethod] }]
        : []),
    ])
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, SHOWN_ACTIVITY);

const stateText = (status) => {
  if (status.holiday) return `Closed · ${status.holiday.reason}`;
  if (status.closedEarly) return `Closed early at ${to12h(status.closedEarly)}`;
  if (!status.hours) return "Closed today";
  return `${status.open ? "Open" : "Closed"} · ${hoursText(status.hours)}`;
};

const LibraryToday = ({ data, reload, onOpenVisits }) => {
  const [leaving, setLeaving] = useState(null); // id of the visit being checked out
  const visits = data?.visits ?? [];
  const inside = visits.filter((v) => v.inside);
  const out = visits.length - inside.length;
  const automatic = data?.summary.autoCheckouts ?? 0;
  const recent = activity(visits);

  const checkout = async (visit) => {
    setLeaving(visit.id);
    try {
      toast.success((await checkoutVisit(visit.id)).message);
    } catch (e) {
      toast.error(errorMessage(e, "Could not check the student out"));
    }
    await reload();
    setLeaving(null);
  };

  const tiles = [
    { label: "Inside now", value: data?.summary.insideNow, Icon: DoorOpen, dark: true },
    { label: "Visits today", value: data?.summary.visits, Icon: LogIn },
    { label: "Students today", value: data?.summary.students, Icon: Users },
    { label: "Checked out", value: data && out, Icon: LogOut, note: automatic ? `${automatic} automatic` : "" },
    { label: "Average stay", value: data && averageStay(visits), Icon: Timer },
  ];

  return (
    <section aria-label="Library today" className="mb-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="m-0 text-base font-extrabold text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>Library today</h2>
          {data && (
            <span className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold ${data.status.open ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-600"}`}>
              {stateText(data.status)}
            </span>
          )}
        </div>
        <button type="button" onClick={onOpenVisits} className="flex items-center gap-1.5 text-[11px] font-bold text-orange-600 hover:text-orange-700">
          All visits and history <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-3">
        {tiles.map((tile) => (
          <div key={tile.label} className={`rounded-2xl border-[1.5px] p-4 ${tile.dark ? "bg-[#1a1612] border-[#1a1612] col-span-2 md:col-span-1" : "bg-white border-[#e8ddd0]"}`}>
            <p className={`m-0 flex items-center gap-1.5 text-[9px] font-bold tracking-[0.18em] uppercase ${tile.dark ? "text-orange-400" : "text-[#a89070]"}`}>
              <tile.Icon className="w-3.5 h-3.5 shrink-0" /> {tile.label}
            </p>
            <p className={`m-0 mt-2 text-[26px] font-black leading-none ${tile.dark ? "text-white" : "text-[#2d1f0e]"}`} style={{ fontFamily: "Georgia, serif" }}>
              {tile.value ?? "–"}
            </p>
            {tile.note && <p className="m-0 mt-1.5 text-[10px] text-[#a89070]">{tile.note}</p>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-3 items-start">
        <div className={`${CARD} p-5 min-w-0`}>
          <p className={`${LABEL} m-0 mb-3`}>Students inside now</p>
          {!inside.length ? (
            <p className="m-0 py-4 text-center text-[12px] text-[#a89070]">{data ? "Nobody is inside right now" : "Loading…"}</p>
          ) : (
            <ul className="m-0 p-0 list-none">
              {inside.slice(0, SHOWN_INSIDE).map((visit) => (
                <li key={visit.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 border-t first:border-t-0 border-[#f0e8dd]">
                  <div className="flex-1 min-w-40">
                    <p className="m-0 text-[13px] font-bold text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>{visit.user.name}</p>
                    <p className="m-0 text-[10px] text-[#a89070]">
                      {[visit.user.libraryNo && `Lib no ${visit.user.libraryNo}`, visit.user.course, visit.user.className].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <p className="m-0 flex items-center gap-1.5 text-[11px] text-[#6b563c]">
                    <Clock className="w-3.5 h-3.5 text-[#c4a882]" />
                    Since {formatTime(visit.checkInAt)} · {formatDuration(visit.checkInAt)}
                  </p>
                  <button
                    type="button"
                    onClick={() => checkout(visit)}
                    disabled={leaving === visit.id}
                    aria-label={`Check out ${visit.user.name}`}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e8ddd0] text-[11px] font-bold text-[#2d1f0e] hover:border-orange-400 disabled:opacity-50"
                  >
                    <LogOut className="w-3 h-3" /> Check out
                  </button>
                </li>
              ))}
            </ul>
          )}
          {inside.length > SHOWN_INSIDE && (
            <button type="button" onClick={onOpenVisits} className="mt-2 text-[11px] font-bold text-orange-600">
              {inside.length - SHOWN_INSIDE} more inside. See everyone
            </button>
          )}
        </div>

        <div className={`${CARD} p-5 min-w-0`}>
          <p className={`${LABEL} m-0 mb-3`}>Latest activity</p>
          {!recent.length ? (
            <p className="m-0 py-4 text-center text-[12px] text-[#a89070]">{data ? "No visits yet today" : "Loading…"}</p>
          ) : (
            <ul className="m-0 p-0 list-none space-y-2.5">
              {recent.map((event) => (
                <li key={event.key} className="flex items-start gap-2">
                  {event.in ? <LogIn className="w-3.5 h-3.5 mt-0.5 shrink-0 text-green-600" /> : <LogOut className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#a89070]" />}
                  <p className="m-0 flex-1 min-w-0 text-[11px] text-[#2d1f0e]">
                    <span className="font-bold">{event.name}</span> {event.in ? "checked in" : "checked out"}
                    {event.note && <span className="text-[#a89070]"> ({event.note})</span>}
                  </p>
                  <span className="text-[10px] text-[#a89070] whitespace-nowrap">{formatTime(event.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};

export default LibraryToday;
