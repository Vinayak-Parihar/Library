import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import QRCode from "qrcode";
import {
  Search, X, LogOut, RefreshCw, Download, Printer, QrCode, CalendarOff, Trash2, Plus, DoorOpen, DoorClosed,
} from "lucide-react";
import {
  fetchVisits, checkoutVisit, fetchQrToken, rotateQrToken, fetchHolidays, addHoliday, deleteHoliday,
  errorMessage, formatTime, formatDate, formatDuration, todayIST, scanUrl, hoursText, groupHours, dayRange, closedText, to12h,
} from "../api/library";
import useDebouncedValue from "../hooks/useDebouncedValue";
import LibraryHours from "./LibraryHours";

const METHOD_BADGE = {
  scan: { label: "Scanned", cls: "bg-[#f5ede0] text-[#a89070] border-[#e8ddd0]" },
  auto: { label: "Auto", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  admin: { label: "By admin", cls: "bg-[#1a1612] text-white border-[#1a1612]" },
};

const card = "rounded-2xl bg-white border-[1.5px] border-[#e8ddd0]";
const label = "text-[10px] font-bold tracking-[0.2em] uppercase text-[#a89070]";

// A4 poster (150 dpi) with the QR, title and opening hours. Download and Print
// both use this image, so the file and the printout look the same.
const buildPoster = async (link, schedule) => {
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#f97316";
  ctx.fillRect(0, 0, W, 24);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f97316";
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.fillText("P C M C S   L I B R A R Y", W / 2, 150);

  ctx.fillStyle = "#2d1f0e";
  ctx.font = "bold 76px Georgia, serif";
  ctx.fillText("Library Check-in / Check-out", W / 2, 260);

  ctx.fillStyle = "#555555";
  ctx.font = "36px Georgia, serif";
  ctx.fillText("Scan with your phone when you enter and when you leave", W / 2, 330);

  const qrSize = 860;
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, link, { width: qrSize, margin: 2, errorCorrectionLevel: "M" });
  const qrX = (W - qrSize) / 2;
  const qrY = 400;
  ctx.strokeStyle = "#e8ddd0";
  ctx.lineWidth = 4;
  ctx.strokeRect(qrX - 20, qrY - 20, qrSize + 40, qrSize + 40);
  ctx.drawImage(qr, qrX, qrY, qrSize, qrSize);

  ctx.fillStyle = "#2d1f0e";
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillText("Library hours", W / 2, 1400);
  ctx.fillStyle = "#555555";
  ctx.font = "32px Georgia, serif";
  const open = groupHours(schedule)
    .filter((group) => group.text)
    .map((group) => `${dayRange(group, true)} ${group.text.replace(" – ", " to ")}`);
  // Two groups to a line: at most four lines
  const lines = [];
  for (let i = 0; i < open.length; i += 2) lines.push(open.slice(i, i + 2).join("  ·  "));
  if (!lines.length) lines.push("Closed until further notice");
  lines.push(closedText(schedule));
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 1452 + i * 44, W - 80));

  ctx.fillStyle = "#a89070";
  ctx.font = "26px system-ui, sans-serif";
  ctx.fillText("Not checked out by closing time? You are checked out automatically.", W / 2, 1706);

  return canvas.toDataURL("image/png");
};

// ─── Door QR card ───────────────────────────────────────────────────────────
const DoorQr = ({ schedule }) => {
  const [token, setToken] = useState("");
  const [image, setImage] = useState("");
  const [poster, setPoster] = useState("");
  const [confirming, setConfirming] = useState(false);
  const url = token ? scanUrl(token) : "";
  // As text, so the poster is redrawn only when the hours really change
  const hours = schedule ? JSON.stringify(schedule) : "";

  useEffect(() => {
    fetchQrToken()
      .then((d) => setToken(d.token))
      .catch((e) => toast.error(errorMessage(e, "Could not load the QR code")));
  }, []);

  useEffect(() => {
    if (!url || !hours) return;
    let latest = true;
    Promise.all([
      QRCode.toDataURL(url, { width: 640, margin: 2, errorCorrectionLevel: "M" }),
      buildPoster(url, JSON.parse(hours)),
    ]).then(([qr, full]) => {
      if (!latest) return;
      setImage(qr);
      setPoster(full);
    });
    return () => {
      latest = false;
    };
  }, [url, hours]);

  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), 5000);
    return () => clearTimeout(t);
  }, [confirming]);

  const rotate = async () => {
    setConfirming(false);
    try {
      const d = await rotateQrToken();
      setToken(d.token);
      toast.success(d.message);
    } catch (e) {
      toast.error(errorMessage(e, "Could not create a new QR code"));
    }
  };

  const print = () => {
    const w = window.open("", "_blank", "width=700,height=900");
    if (!w) return toast.error("Allow pop-ups to print the QR code");
    w.document.write(`<!DOCTYPE html><html><head><title>Library QR</title>
      <style>@page{size:A4;margin:0}html,body{margin:0}img{display:block;width:100%;height:auto}</style></head>
      <body><img src="${poster}" alt="Library QR poster"/>
      <script>document.querySelector("img").onload=()=>{window.print()}</script></body></html>`);
    w.document.close();
  };

  return (
    <div className={`${card} p-5`}>
      <p className={`${label} flex items-center gap-2 mb-4`}><QrCode className="w-3.5 h-3.5" /> Door QR code</p>
      {image ? (
        <img src={image} alt="Library door QR code" className="w-48 h-48 mx-auto rounded-xl border border-[#e8ddd0]" />
      ) : (
        <div className="w-48 h-48 mx-auto rounded-xl bg-[#f5ede0] animate-pulse" />
      )}
      <p className="text-[10px] text-[#c4a882] text-center break-all mt-3">{url}</p>
      {url.includes("localhost") && (
        <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2 mt-2">
          This QR points to localhost, which phones cannot open. Open this page from the address phones use (for example your computer's Wi-Fi IP) before printing.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 mt-4">
        <a
          href={poster || undefined}
          download="pcmcs-library-qr.png"
          className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-[#e8ddd0] text-[11px] font-bold text-[#2d1f0e] hover:bg-[#faf6f0]"
        >
          <Download className="w-3.5 h-3.5" /> Download
        </a>
        <button
          onClick={print}
          disabled={!poster}
          className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-[#e8ddd0] text-[11px] font-bold text-[#2d1f0e] hover:bg-[#faf6f0]"
        >
          <Printer className="w-3.5 h-3.5" /> Print
        </button>
      </div>
      <button
        onClick={() => (confirming ? rotate() : setConfirming(true))}
        className={`w-full mt-2 py-2.5 rounded-xl text-[11px] font-bold transition-colors ${
          confirming ? "bg-red-600 text-white" : "bg-[#faf6f0] text-[#a89070] hover:text-[#2d1f0e]"
        }`}
      >
        {confirming ? "Click again: the printed QR will stop working" : "Create new QR code"}
      </button>
    </div>
  );
};

// ─── Holidays card ──────────────────────────────────────────────────────────
const Holidays = () => {
  const [holidays, setHolidays] = useState([]);
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    fetchHolidays()
      .then((d) => setHolidays(d.holidays))
      .catch((e) => toast.error(errorMessage(e, "Could not load holidays")));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const d = await addHoliday(date, reason);
      toast.success(d.message);
      setDate("");
      setReason("");
      load();
    } catch (err) {
      toast.error(errorMessage(err, "Could not add holiday"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    try {
      await deleteHoliday(id);
      setHolidays((list) => list.filter((h) => h.id !== id));
    } catch (err) {
      toast.error(errorMessage(err, "Could not remove holiday"));
    }
  };

  return (
    <div className={`${card} p-5`}>
      <p className={`${label} flex items-center gap-2 mb-4`}><CalendarOff className="w-3.5 h-3.5" /> Holidays</p>
      <form onSubmit={submit} className="space-y-2 mb-4">
        <input
          type="date"
          required
          min={todayIST()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-[#faf6f0] border border-[#e8ddd0] text-[12px] text-[#2d1f0e] outline-none focus:border-orange-400"
        />
        <div className="flex gap-2">
          <input
            type="text"
            required
            maxLength={100}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason, e.g. Diwali"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#faf6f0] border border-[#e8ddd0] text-[12px] text-[#2d1f0e] outline-none focus:border-orange-400"
          />
          <button
            type="submit"
            disabled={saving}
            aria-label="Add holiday"
            className="px-3 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </form>
      {holidays.length === 0 ? (
        <p className="text-[11px] text-[#c4a882] text-center py-2">No upcoming holidays.</p>
      ) : (
        <ul className="space-y-1.5">
          {holidays.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#faf6f0] text-[11px]">
              <span className="min-w-0">
                <b className="text-[#2d1f0e]">{formatDate(h.date)}</b>
                <span className="text-[#a89070]"> · {h.reason}</span>
              </span>
              <button onClick={() => remove(h.id)} aria-label={`Remove ${h.reason}`} className="text-[#c4a882] hover:text-red-600 shrink-0">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ─── Page ───────────────────────────────────────────────────────────────────
const LibraryVisits = () => {
  // "" means today as the server sees it (IST), so a wrong PC clock does not matter
  const [date, setDate] = useState("");
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () =>
      fetchVisits(date || undefined)
        .then(setData)
        .catch((e) => toast.error(errorMessage(e, "Could not load visits"))),
    [date]
  );

  const refresh = () => {
    setRefreshing(true);
    load().finally(() => setRefreshing(false));
  };

  useEffect(() => {
    load();
    // Keep "who is inside" current while looking at today
    if (date) return;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [date, load]);

  const checkout = async (visit) => {
    try {
      const d = await checkoutVisit(visit.id);
      toast.success(`${visit.user.name} checked out`);
      setData((cur) => ({
        ...cur,
        summary: { ...cur.summary, insideNow: Math.max(0, cur.summary.insideNow - 1) },
        visits: cur.visits.map((v) => (v.id === visit.id ? d.visit : v)),
      }));
    } catch (e) {
      toast.error(errorMessage(e, "Could not check out"));
      load();
    }
  };

  const visits = data?.visits || [];
  const q = debouncedQuery.trim().toLowerCase();
  const matchesQuery = (u) => !q || [u.name, u.email, u.libraryNo, u.course].some((x) => x?.toLowerCase().includes(q));
  const FILTERS = {
    all: () => true,
    inside: (v) => v.inside,
    out: (v) => !v.inside,
    auto: (v) => v.checkOutMethod === "auto",
    students: () => true,
  };
  const shown = visits.filter((v) => FILTERS[filter](v) && matchesQuery(v.user));

  // "Students" view: one row per student with their visits on this day added up
  const studentRows = Object.values(
    shown.reduce((acc, v) => {
      const row = (acc[v.user.id] ||= { user: v.user, count: 0, minutes: 0, firstIn: v.checkInAt, lastOut: v.checkOutAt, inside: false });
      row.count += 1;
      row.minutes += Math.max(0, Math.round(((v.checkOutAt ? new Date(v.checkOutAt) : new Date()) - new Date(v.checkInAt)) / 60000));
      if (v.checkInAt < row.firstIn) row.firstIn = v.checkInAt;
      if (v.inside) row.inside = true;
      else if (!row.lastOut || v.checkOutAt > row.lastOut) row.lastOut = v.checkOutAt;
      return acc;
    }, {})
  ).sort((a, b) => b.minutes - a.minutes);
  const minutesText = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
  const rowCount = filter === "students" ? studentRows.length : shown.length;

  // Summary chips double as filters. "Inside now" always means today.
  const pickChip = (key) => {
    if (key === "inside" && date) setDate("");
    setFilter((cur) => (cur === key && key !== "all" ? "all" : key));
  };
  const status = data?.status;
  const today = status?.date;
  const shownDate = date || data?.date || "";
  const insideOnDate = visits.filter((v) => v.inside).length;

  return (
    <main className="p-7 pb-10 min-h-full bg-[#faf6f0]" style={{ fontFamily: "system-ui, sans-serif" }}>
      <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
        <div>
          <p className="text-[9px] font-extrabold tracking-[0.28em] uppercase text-orange-500 mb-1.5">Management</p>
          <h1 className="text-[22px] font-black text-[#2d1f0e] m-0" style={{ fontFamily: "Georgia, serif" }}>Library Visits</h1>
          <p className="text-[11px] text-[#a89070] mt-1">QR check-ins and check-outs. Students still inside are checked out automatically at closing time.</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={shownDate}
            max={today}
            onChange={(e) => e.target.value && setDate(e.target.value === today ? "" : e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border-[1.5px] border-[#e8ddd0] text-[12px] text-[#2d1f0e] outline-none focus:border-orange-400"
          />
          <button onClick={refresh} aria-label="Refresh" className="p-2.5 rounded-xl bg-white border-[1.5px] border-[#e8ddd0] text-[#a89070] hover:text-orange-500">
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Summary chips */}
      <div className="flex flex-wrap gap-2.5 mb-6">
        {status && (
          <div className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border-[1.5px] ${status.open ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-600"}`}>
            {status.open ? <DoorOpen className="w-4 h-4" /> : <DoorClosed className="w-4 h-4" />}
            <span className="text-[11px] font-extrabold">
              {status.open ? "Open" : "Closed"}
              <span className="font-semibold opacity-70">
                {" · "}
                {status.holiday ? status.holiday.reason : status.closedEarly ? `closed early at ${to12h(status.closedEarly)}` : status.hours ? `today ${hoursText(status.hours)}` : "today"}
              </span>
            </span>
          </div>
        )}
        {[
          { key: "inside", label: "Inside now", value: data?.summary.insideNow ?? "–", dark: true },
          { key: "all", label: "Visits", value: data?.summary.visits ?? "–" },
          { key: "students", label: "Students", value: data?.summary.students ?? "–" },
          { key: "auto", label: "Auto checkouts", value: data?.summary.autoCheckouts ?? "–" },
        ].map((c) => {
          const active = filter === c.key;
          return (
            <button
              key={c.key}
              onClick={() => pickChip(c.key)}
              aria-pressed={active}
              title={active && c.key !== "all" ? "Click again to show all visits" : `Show ${c.label.toLowerCase()}`}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-[1.5px] cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md ${
                c.dark ? "bg-[#1a1612] border-[#1a1612]" : "bg-white border-[#e8ddd0]"
              } ${active ? "ring-2 ring-orange-500 ring-offset-2 ring-offset-[#faf6f0]" : ""}`}
            >
              <span className={`text-base font-black ${c.dark ? "text-white" : "text-[#2d1f0e]"}`} style={{ fontFamily: "Georgia, serif" }}>{c.value}</span>
              <span className={`text-[9px] font-bold tracking-[0.15em] uppercase ${c.dark ? "text-white/60" : "text-[#a89070]"}`}>{c.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_280px]">
        {/* Visits table */}
        <div className={`${card} overflow-hidden self-start`}>
          <div className="flex items-center justify-between gap-3 flex-wrap px-4 py-3 border-b border-[#e8ddd0]">
            <div className="flex gap-1 bg-[#faf6f0] p-1 rounded-xl">
              {[
                ["all", `All (${visits.length})`],
                ["inside", `Inside (${insideOnDate})`],
                ["out", `Checked out (${visits.length - insideOnDate})`],
                ["auto", `Auto (${visits.filter((v) => v.checkOutMethod === "auto").length})`],
                ["students", `Students (${new Set(visits.map((v) => v.user.id)).size})`],
              ].map(([key, text]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${filter === key ? "bg-white text-[#2d1f0e] shadow-sm" : "text-[#a89070] hover:text-[#2d1f0e]"}`}
                >
                  {text}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#faf6f0] border border-[#e8ddd0] min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#c4a882]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, lib no, course…"
                className="flex-1 bg-transparent outline-none text-[12px] text-[#2d1f0e]"
              />
              {query && (
                <button onClick={() => setQuery("")} aria-label="Clear search" className="text-[#c4a882]"><X className="w-3.5 h-3.5" /></button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead className="bg-[#f5ede0] text-[8px] font-extrabold tracking-[0.22em] uppercase text-[#c4a882]">
                <tr>
                  {(filter === "students"
                    ? ["Student", "Lib No", "Course", "Visits", "First in", "Last out", "Total time"]
                    : ["Student", "Lib No", "Course", "Check-in", "Check-out", "Time inside", ""]
                  ).map((h, i) => (
                    <th key={i} className="text-left px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {!data ? (
                  <tr><td colSpan={7} className="py-14 text-center"><div className="w-6 h-6 mx-auto border-2 border-[#e8ddd0] border-t-orange-500 rounded-full animate-spin" /></td></tr>
                ) : rowCount === 0 ? (
                  <tr><td colSpan={7} className="py-14 text-center text-[12px] text-[#a89070]">
                    {filter === "inside"
                      ? "Nobody is inside right now"
                      : visits.length
                      ? "No visits match this filter"
                      : `No visits on ${formatDate(shownDate)}`}
                  </td></tr>
                ) : filter === "students" ? (
                  studentRows.map((r) => (
                    <tr key={r.user.id} className="border-t border-[#e8ddd0] hover:bg-[#faf6f0]">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#2d1f0e] whitespace-nowrap" style={{ fontFamily: "Georgia, serif" }}>{r.user.name}</p>
                        <p className="text-[10px] text-[#c4a882]">{r.user.email}</p>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#2d1f0e] whitespace-nowrap">{r.user.libraryNo || "—"}</td>
                      <td className="px-4 py-3 text-[#a89070] whitespace-nowrap">{r.user.course ? `${r.user.course} · ${r.user.className}` : "—"}</td>
                      <td className="px-4 py-3 font-bold text-[#2d1f0e]">{r.count}</td>
                      <td className="px-4 py-3 text-[#2d1f0e] whitespace-nowrap">{formatTime(r.firstIn)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {r.inside ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-green-50 border border-green-200 text-green-700 text-[9px] font-extrabold tracking-[0.12em] uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Inside
                          </span>
                        ) : (
                          <span className="text-[#2d1f0e]">{formatTime(r.lastOut)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-bold text-[#2d1f0e] whitespace-nowrap">{minutesText(r.minutes)}</td>
                    </tr>
                  ))
                ) : (
                  shown.map((v) => (
                    <tr key={v.id} className="border-t border-[#e8ddd0] hover:bg-[#faf6f0]">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#2d1f0e] whitespace-nowrap" style={{ fontFamily: "Georgia, serif" }}>{v.user.name}</p>
                        <p className="text-[10px] text-[#c4a882]">{v.user.email}</p>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#2d1f0e] whitespace-nowrap">{v.user.libraryNo || "—"}</td>
                      <td className="px-4 py-3 text-[#a89070] whitespace-nowrap">{v.user.course ? `${v.user.course} · ${v.user.className}` : "—"}</td>
                      <td className="px-4 py-3 text-[#2d1f0e] whitespace-nowrap">{formatTime(v.checkInAt)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {v.inside ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-green-50 border border-green-200 text-green-700 text-[9px] font-extrabold tracking-[0.12em] uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Inside
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2">
                            <span className="text-[#2d1f0e]">{formatTime(v.checkOutAt)}</span>
                            <span className={`px-2 py-0.5 rounded-md border text-[9px] font-bold ${METHOD_BADGE[v.checkOutMethod]?.cls}`}>
                              {METHOD_BADGE[v.checkOutMethod]?.label}
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#a89070] whitespace-nowrap">{formatDuration(v.checkInAt, v.checkOutAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {v.inside && (
                          <button
                            onClick={() => checkout(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e8ddd0] text-[10px] font-bold text-[#a89070] hover:text-red-600 hover:border-red-200 whitespace-nowrap"
                          >
                            <LogOut className="w-3 h-3" /> Check out
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-5">
          {status && <LibraryHours schedule={status.schedule} onSaved={load} />}
          <DoorQr schedule={status?.schedule} />
          <Holidays />
        </div>
      </div>
    </main>
  );
};

export default LibraryVisits;
