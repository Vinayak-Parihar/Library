import React, { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import QRCode from "qrcode";
import {
  Check, LogOut, RefreshCw, Download, Printer, QrCode, DoorOpen, DoorClosed,
} from "lucide-react";
import {
  fetchVisits, checkoutVisit, fetchQrToken, rotateQrToken,
  errorMessage, formatTime, formatDate, formatDuration, scanUrl, hoursText, groupHours, dayRange, closedText, to12h,
} from "../api/library";
import useDebouncedValue from "../hooks/useDebouncedValue";
import LibraryHours from "./LibraryHours";
import LibraryHolidays from "./LibraryHolidays";
import Modal from "../popups/Modal";
import { Pagination } from "./ProfileRequests";
import { PAGE_SIZES } from "../constants/paging";

import PageHeader from "./ui/PageHeader";
import Button from "./ui/Button";
import Tabs from "./ui/Tabs";
import SearchBox from "./ui/SearchBox";
import EmptyState from "./ui/EmptyState";
import SideCard from "./ui/SideCard";
import Spinner from "./ui/Spinner";
const METHOD_BADGE = {
  scan: { label: "Scanned", cls: "bg-cream-deep text-ink-soft border-line" },
  auto: { label: "Auto", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  admin: { label: "By admin", cls: "bg-dark text-white border-dark" },
};

const card = "rounded-2xl bg-white border-[1.5px] border-line";

// Canvas text does not wait for web fonts: it would draw with a fallback font if Figtree
// (or Gelasio, the Georgia stand-in on devices without Georgia) were still downloading.
const POSTER_FONT_SAMPLE = "P C M C S   L I B R A R Y Library Check-in / Check-out Scan with your phone Library hours Mon to Sat 10:00 AM 5:00 PM Not checked out by closing time? You are checked out automatically.";

// True when the device has this font installed (its width differs from every generic fallback)
const hasSystemFont = (name) => {
  const ctx = document.createElement("canvas").getContext("2d");
  const width = (stack) => {
    ctx.font = `72px ${stack}`;
    return ctx.measureText("mmmmmmmmmmlliWQ0123").width;
  };
  return ["monospace", "serif", "sans-serif"].some((base) => width(`"${name}", ${base}`) !== width(base));
};

const loadPosterFonts = async () => {
  if (!document.fonts) return;
  const wanted = ["700 34px Figtree", "400 26px Figtree"];
  // Gelasio only stands in for Georgia, so skip it where Georgia exists
  if (!hasSystemFont("Georgia")) wanted.push("700 40px Gelasio", "400 32px Gelasio");
  try {
    await Promise.all(wanted.map((font) => document.fonts.load(font, POSTER_FONT_SAMPLE)));
    await document.fonts.ready;
  } catch {
    // The stack still ends in system fonts, so the poster is drawn either way
  }
};

// A4 poster (150 dpi) with the QR, title and opening hours. Download and Print
// both use this image, so the file and the printout look the same.
const buildPoster = async (link, schedule) => {
  await loadPosterFonts();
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
  ctx.fillStyle = "#c2410c";
  ctx.font = "bold 34px Figtree, system-ui, sans-serif";
  ctx.fillText("P C M C S   L I B R A R Y", W / 2, 150);

  ctx.fillStyle = "#2d1f0e";
  ctx.font = "bold 76px Georgia, Gelasio, serif";
  ctx.fillText("Library Check-in / Check-out", W / 2, 260);

  ctx.fillStyle = "#555555";
  ctx.font = "36px Georgia, Gelasio, serif";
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
  ctx.font = "bold 40px Georgia, Gelasio, serif";
  ctx.fillText("Library hours", W / 2, 1400);
  ctx.fillStyle = "#555555";
  ctx.font = "32px Georgia, Gelasio, serif";
  const open = groupHours(schedule)
    .filter((group) => group.text)
    .map((group) => `${dayRange(group, true)} ${group.text.replace(" – ", " to ")}`);
  // Two groups to a line: at most four lines
  const lines = [];
  for (let i = 0; i < open.length; i += 2) lines.push(open.slice(i, i + 2).join("  ·  "));
  if (!lines.length) lines.push("Closed until further notice");
  lines.push(closedText(schedule));
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 1452 + i * 44, W - 80));

  ctx.fillStyle = "#7a6650";
  ctx.font = "26px Figtree, system-ui, sans-serif";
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
    <SideCard
      icon={QrCode}
      title="Door QR"
      action={
        <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => setConfirming(true)}>
          New code
        </Button>
      }
    >
      {image ? (
        <img src={image} alt="Library door QR code" className="w-48 h-48 mx-auto rounded-xl border border-line" />
      ) : (
        <div className="w-48 h-48 mx-auto rounded-xl bg-cream-deep animate-pulse" />
      )}
      <p className="m-0 mt-3 text-[12px] text-ink-soft text-center break-all">{url}</p>
      {url.includes("localhost") && (
        <p className="m-0 mt-3 text-[12px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">
          This QR points to localhost, which phones cannot open. Open this page from the address phones use (for example your computer's Wi-Fi IP) before printing.
        </p>
      )}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <a
          href={poster || undefined}
          download="pcmcs-library-qr.png"
          aria-disabled={!poster}
          className="btn btn-outline btn-sm"
        >
          <Download className="h-4 w-4" aria-hidden="true" /> Download
        </a>
        <Button variant="outline" size="sm" icon={Printer} onClick={print} disabled={!poster}>
          Print
        </Button>
      </div>
      {confirming && (
        <Modal
          title="Create a new QR code?"
          icon={<QrCode className="h-6 w-6" />}
          onClose={() => setConfirming(false)}
          size="sm"
          footer={
            <>
              <Button variant="outline" data-autofocus onClick={() => setConfirming(false)}>Cancel</Button>
              <Button variant="danger" onClick={rotate}>Create new code</Button>
            </>
          }
        >
          <p className="m-0 text-[14px] text-ink">
            The QR code printed on the door will stop working. Print the new one and put it up in its place.
          </p>
        </Modal>
      )}
    </SideCard>
  );
};

const PAGE_SIZE_KEY = "visitsPerPage";

// ─── Page ───────────────────────────────────────────────────────────────────
const LibraryVisits = () => {
  // "" means today as the server sees it (IST), so a wrong PC clock does not matter
  const [date, setDate] = useState("");
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const [refreshing, setRefreshing] = useState(false);
  const [paging, setPaging] = useState({ list: "", page: 1 });
  const [limit, setLimit] = useState(() => {
    const saved = Number(localStorage.getItem(PAGE_SIZE_KEY));
    return PAGE_SIZES.includes(saved) ? saved : 10;
  });
  const tableTop = useRef(null);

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
  const canCheckOut = filter !== "students" && shown.some((v) => v.inside); // keeps the button in view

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

  // Another day, filter or search is another list, so it starts at page 1 (set while
  // rendering). The page also moves back if the list shrinks under it, as when the last
  // "Inside" student leaves.
  const list = `${date}|${filter}|${q}`;
  if (paging.list !== list) setPaging({ list, page: 1 });
  const page = Math.min(paging.list === list ? paging.page : 1, Math.max(1, Math.ceil(rowCount / limit)));
  const onThisPage = (rows) => rows.slice((page - 1) * limit, page * limit);

  const goToPage = (next) => {
    setPaging({ list, page: next });
    tableTop.current?.scrollIntoView({ block: "nearest" });
  };
  const changeLimit = (size) => {
    localStorage.setItem(PAGE_SIZE_KEY, String(size));
    setLimit(size);
    setPaging({ list, page: 1 });
  };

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
    <div className="page min-h-full bg-cream">
      <PageHeader
        title="Library Visits"
        subtitle="QR check-ins and check-outs. Students still inside are checked out automatically at closing time."
        actions={
          <>
            <input
              type="date"
              aria-label="Show visits for this date"
              value={shownDate}
              max={today}
              onChange={(e) => e.target.value && setDate(e.target.value === today ? "" : e.target.value)}
              className="field-input !w-auto"
            />
            <Button variant="outline" iconOnly onClick={refresh} aria-label="Refresh visits">
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            </Button>
          </>
        }
      />

      {/* Summary chips */}
      <div className="flex flex-wrap gap-2.5 mb-6">
        {status && (
          <div className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border-[1.5px] ${status.open ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-700"}`}>
            {status.open ? <DoorOpen className="w-4 h-4" /> : <DoorClosed className="w-4 h-4" />}
            <span className="text-[12px] font-semibold">
              {status.open ? "Open" : "Closed"}
              <span className="font-normal">
                {" · "}
                {status.holiday ? status.holiday.reason : status.closedEarly ? `closed early at ${to12h(status.closedEarly)}` : status.hours ? `today ${hoursText(status.hours)}` : "today"}
              </span>
            </span>
          </div>
        )}
        {[
          { key: "inside", label: "Inside now", value: data?.summary.insideNow ?? "–" },
          { key: "all", label: "Visits", value: data?.summary.visits ?? "–" },
          { key: "students", label: "Students", value: data?.summary.students ?? "–" },
          { key: "auto", label: "Auto checkouts", value: data?.summary.autoCheckouts ?? "–" },
        ].map((c) => {
          const active = filter === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => pickChip(c.key)}
              aria-pressed={active}
              title={active && c.key !== "all" ? "Click again to show all visits" : `Show ${c.label.toLowerCase()}`}
              className={`flex min-h-11 items-center gap-2.5 rounded-xl border-[1.5px] px-4 py-2.5 transition-colors ${
                active
                  ? "border-dark bg-dark text-white shadow-md"
                  : "border-line bg-white text-ink hover:border-brand-strong"
              }`}
            >
              <span className="font-serif text-base font-bold">{c.value}</span>
              <span className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${active ? "text-white/80" : "text-ink-soft"}`}>{c.label}</span>
              {active && <Check className="h-4 w-4 text-orange-400" aria-hidden="true" />}
              {active && <span className="sr-only">(selected)</span>}
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_280px]">
        {/* Visits table */}
        <div ref={tableTop} className={`${card} overflow-hidden self-start scroll-mt-4`}>
          <div className="flex items-center justify-between gap-3 flex-wrap px-4 py-3 border-b border-line">
            <Tabs
              label="Filter visits"
              value={filter}
              onChange={setFilter}
              items={[
                { key: "all", label: "All", count: visits.length },
                { key: "inside", label: "Inside", count: insideOnDate },
                { key: "out", label: "Checked out", count: visits.length - insideOnDate },
                { key: "auto", label: "Auto", count: visits.filter((v) => v.checkOutMethod === "auto").length },
                { key: "students", label: "Students", count: new Set(visits.map((v) => v.user.id)).size },
              ]}
            />
            <SearchBox value={query} onChange={setQuery} placeholder="Name, lib no, course…" label="Search visits" className="w-full sm:w-60" />
          </div>

          <div className="relative overflow-x-auto">
            <table className="rtable-cards w-full text-[13px]">
              <thead className="bg-cream-deep text-[11px] font-semibold tracking-[0.14em] uppercase text-ink-soft">
                <tr>
                  {(filter === "students"
                    ? ["Student", "Lib No", "Course", "Visits", "First in", "Last out", "Total time"]
                    : ["Student", "Lib No", "Course", "Check-in", "Check-out", "Time inside", "Action"]
                  ).map((h, i) => (
                    <th key={i} className={`text-left px-4 py-3 whitespace-nowrap ${h === "Action" && canCheckOut ? "md:sticky md:right-0 md:bg-cream-deep md:shadow-[-1px_0_0_var(--color-line)]" : ""}`}>{h === "Action" ? <span className="sr-only">{h}</span> : h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {!data ? (
                  <tr><td colSpan={7} className="py-14 text-center"><Spinner className="py-0" /></td></tr>
                ) : rowCount === 0 ? (
                  <tr><td colSpan={7}>
                    <EmptyState
                      icon={DoorOpen}
                      compact
                      title={filter === "inside" ? "Nobody is inside right now" : visits.length ? "No visits match this filter" : `No visits on ${formatDate(shownDate)}`}
                      description={visits.length ? "Try another filter or search." : "Visits appear here when students scan the door QR code."}
                    />
                  </td></tr>
                ) : filter === "students" ? (
                  onThisPage(studentRows).map((r) => (
                    <tr key={r.user.id} className="border-t border-line hover:bg-cream">
                      <td data-label="Student" data-primary className="px-4 py-3">
                        <p className="font-bold text-ink whitespace-nowrap" style={{ fontFamily: "var(--font-serif)" }}>{r.user.name}</p>
                        <p className="text-[12px] text-ink-soft">{r.user.email}</p>
                      </td>
                      <td data-label="Lib no" className="px-4 py-3 font-medium text-ink whitespace-nowrap">{r.user.libraryNo || "—"}</td>
                      <td data-label="Course" className="px-4 py-3 text-ink-soft whitespace-nowrap">{r.user.course ? `${r.user.course} · ${r.user.className}` : "—"}</td>
                      <td data-label="Visits" className="px-4 py-3 font-medium text-ink">{r.count}</td>
                      <td data-label="First in" className="px-4 py-3 text-ink whitespace-nowrap">{formatTime(r.firstIn)}</td>
                      <td data-label="Last out" className="px-4 py-3 whitespace-nowrap">
                        {r.inside ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-green-50 border border-green-200 text-green-700 text-[11px] font-semibold tracking-[0.1em] uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Inside
                          </span>
                        ) : (
                          <span className="text-ink">{formatTime(r.lastOut)}</span>
                        )}
                      </td>
                      <td data-label="Total time" className="px-4 py-3 font-medium text-ink whitespace-nowrap">{minutesText(r.minutes)}</td>
                    </tr>
                  ))
                ) : (
                  onThisPage(shown).map((v) => (
                    <tr key={v.id} className="border-t border-line hover:bg-cream">
                      <td data-label="Student" data-primary className="px-4 py-3">
                        <p className="font-bold text-ink whitespace-nowrap" style={{ fontFamily: "var(--font-serif)" }}>{v.user.name}</p>
                        <p className="text-[12px] text-ink-soft">{v.user.email}</p>
                      </td>
                      <td data-label="Lib no" className="px-4 py-3 font-medium text-ink whitespace-nowrap">{v.user.libraryNo || "—"}</td>
                      <td data-label="Course" className="px-4 py-3 text-ink-soft whitespace-nowrap">{v.user.course ? `${v.user.course} · ${v.user.className}` : "—"}</td>
                      <td data-label="Check-in" className="px-4 py-3 text-ink whitespace-nowrap">{formatTime(v.checkInAt)}</td>
                      <td data-label="Check-out" className="px-4 py-3 whitespace-nowrap">
                        {v.inside ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-green-50 border border-green-200 text-green-700 text-[11px] font-semibold tracking-[0.1em] uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Inside
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2">
                            <span className="text-ink">{formatTime(v.checkOutAt)}</span>
                            <span className={`px-2 py-0.5 rounded-md border text-[12px] font-semibold ${METHOD_BADGE[v.checkOutMethod]?.cls}`}>
                              {METHOD_BADGE[v.checkOutMethod]?.label}
                            </span>
                          </span>
                        )}
                      </td>
                      <td data-label="Time inside" className="px-4 py-3 text-ink-soft whitespace-nowrap">{formatDuration(v.checkInAt, v.checkOutAt)}</td>
                      <td data-label="Action" data-actions className={`px-4 py-3 text-right ${canCheckOut ? "md:sticky md:right-0 md:bg-white md:shadow-[-1px_0_0_var(--color-line)]" : ""}`}>
                        {v.inside && (
                          <Button variant="outline" size="sm" icon={LogOut} onClick={() => checkout(v)} aria-label={`Check out ${v.user.name}`}>
                            Check out
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {rowCount > PAGE_SIZES[0] && (
            <Pagination page={page} limit={limit} total={rowCount} onPage={goToPage} onLimit={changeLimit} className="px-4 border-t border-line" />
          )}
        </div>

        <div className="space-y-5">
          {status && <LibraryHours schedule={status.schedule} onSaved={load} />}
          <DoorQr schedule={status?.schedule} />
          <LibraryHolidays />
        </div>
      </div>
    </div>
  );
};

export default LibraryVisits;
