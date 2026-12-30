// Admin dashboard: what is happening in the library today
import React, { useState } from "react";
import toast from "react-hot-toast";
import { ArrowRight, Clock, DoorOpen, LogIn, LogOut, Timer, Users } from "lucide-react";
import { checkoutVisit, errorMessage, formatDuration, formatTime, hoursText, to12h } from "../api/library";

import Button from "./ui/Button";
import EmptyState from "./ui/EmptyState";
import CheckInsByHour from "./CheckInsByHour";

const CARD = "rounded-2xl bg-white border-[1.5px] border-line";
const LABEL = "text-[11px] font-semibold tracking-[0.14em] uppercase text-ink-soft";
const SHOWN_INSIDE = 3;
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
          <h2 className="m-0 text-[length:var(--fs-h3)] font-bold text-ink" style={{ fontFamily: "var(--font-serif)" }}>Library today</h2>
          {data && (
            <span className={`px-2.5 py-1 rounded-lg border text-[12px] font-semibold ${data.status.open ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-700"}`}>
              {stateText(data.status)}
            </span>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={onOpenVisits} className="!normal-case !tracking-normal !text-brand-strong">
          All visits and history <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-3">
        {tiles.map((tile) => (
          <div key={tile.label} className={`rounded-2xl border-[1.5px] p-4 ${tile.dark ? "col-span-2 border-orange-200 bg-brand-tint md:col-span-1" : "border-line bg-white"}`}>
            <p className={`m-0 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase ${tile.dark ? "text-brand-strong" : "text-ink-soft"}`}>
              <tile.Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {tile.label}
            </p>
            <p className="m-0 mt-2 font-serif text-[26px] font-bold leading-none text-ink">
              {tile.value ?? "–"}
            </p>
            {tile.note && <p className="m-0 mt-1.5 text-[12px] text-ink-soft">{tile.note}</p>}
          </div>
        ))}
      </div>

      {/* key: a new day starts again at its own busiest hour */}
      <CheckInsByHour key={data?.date} visits={visits} />

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-3 items-start">
        <div className={`${CARD} p-5 min-w-0`}>
          <h3 className={`${LABEL} m-0 mb-3`}>Students inside now</h3>
          {!inside.length ? (
            data ? <EmptyState compact icon={Users} title="Nobody is inside right now" description="Students appear here when they scan the door QR code." /> : <p className="m-0 py-4 text-center text-[13px] text-ink-soft">Loading…</p>
          ) : (
            <ul className="m-0 p-0 list-none">
              {inside.slice(0, SHOWN_INSIDE).map((visit) => (
                <li key={visit.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 border-t first:border-t-0 border-line-soft">
                  <div className="flex-1 min-w-40">
                    <p className="m-0 text-[14px] font-semibold text-ink" style={{ fontFamily: "var(--font-serif)" }}>{visit.user.name}</p>
                    <p className="m-0 text-[12px] text-ink-soft">
                      {[visit.user.libraryNo && `Lib no ${visit.user.libraryNo}`, visit.user.course, visit.user.className].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <p className="m-0 flex items-center gap-1.5 text-[12px] text-ink-strong">
                    <Clock className="w-3.5 h-3.5 text-ink-soft" />
                    Since {formatTime(visit.checkInAt)} · {formatDuration(visit.checkInAt)}
                  </p>
                  <Button variant="outline" size="sm" icon={LogOut} onClick={() => checkout(visit)} loading={leaving === visit.id} aria-label={`Check out ${visit.user.name}`}>
                    Check out
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {inside.length > SHOWN_INSIDE && (
            <Button variant="ghost" size="sm" onClick={onOpenVisits} className="mt-2 !normal-case !tracking-normal !text-brand-strong">
              {inside.length - SHOWN_INSIDE} more inside. See everyone
            </Button>
          )}
        </div>

        <div className={`${CARD} p-5 min-w-0`}>
          <h3 className={`${LABEL} m-0 mb-3`}>Latest activity</h3>
          {!recent.length ? (
            data ? <EmptyState compact icon={LogIn} title="No visits yet today" description="Check-ins and check-outs will be listed here." /> : <p className="m-0 py-4 text-center text-[13px] text-ink-soft">Loading…</p>
          ) : (
            <ul className="m-0 p-0 list-none space-y-2.5">
              {recent.map((event) => (
                <li key={event.key} className="flex items-start gap-2">
                  {event.in ? <LogIn className="w-3.5 h-3.5 mt-0.5 shrink-0 text-green-600" /> : <LogOut className="w-3.5 h-3.5 mt-0.5 shrink-0 text-ink-soft" />}
                  <p className="m-0 flex-1 min-w-0 text-[12px] text-ink">
                    <span className="font-bold">{event.name}</span> {event.in ? "checked in" : "checked out"}
                    {event.note && <span className="text-ink-soft"> ({event.note})</span>}
                  </p>
                  <span className="text-[12px] text-ink-soft whitespace-nowrap">{formatTime(event.at)}</span>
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
