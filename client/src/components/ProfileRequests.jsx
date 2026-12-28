// Admin: changes students have asked for: waiting, approved and rejected
import React, { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, ArrowRight, Check, ChevronLeft, ChevronRight, Loader2, RefreshCw, Search, X } from "lucide-react";
import { approveProfileRequest, fetchProfileRequests, rejectProfileRequest } from "../api/students";
import { PROFILE_FIELD_LABELS, formatDate } from "../constants/studentFields";
import useDebouncedValue from "../hooks/useDebouncedValue";

const TABS = [
  { id: "pending", label: "Pending", empty: "No requests are waiting" },
  { id: "approved", label: "Approved", empty: "No approved requests yet" },
  { id: "rejected", label: "Rejected", empty: "No rejected requests yet" },
];

const shortDate = (value) =>
  new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const display = (field, value) => (field === "dob" ? formatDate(value) : value) || "Not added";
const errorText = (error, fallback) => error.response?.data?.message || fallback;

// A card shows this much; anything more is opened with "view full request"
const MAX_FIELDS = 2;
const MAX_CHARS = 50;
const shorten = (value) => (value.length > MAX_CHARS ? `${value.slice(0, MAX_CHARS).trimEnd()}…` : value);
const isLong = ({ changes, note }) =>
  changes.length > MAX_FIELDS ||
  (note?.length ?? 0) > MAX_CHARS ||
  changes.some(({ field, current, requested }) =>
    [current, requested].some((value) => value !== undefined && display(field, value).length > MAX_CHARS)
  );

const RequestHeader = ({ request }) => (
  <header className="flex items-start justify-between gap-3">
    <div className="min-w-0">
      <h2 className="m-0 text-base leading-6 font-extrabold text-[#2d1f0e] break-words" style={{ fontFamily: "Georgia, serif" }}>{request.student.name}</h2>
      <p className="m-0 text-xs leading-5 text-[#a89070] [overflow-wrap:anywhere]">Library No {request.student.libraryNo || "not set"} · {request.student.email}</p>
    </div>
    <p className="m-0 shrink-0 text-[11px] leading-6 text-[#a89070]">{shortDate(request.createdAt)}</p>
  </header>
);

const ChangeList = ({ changes, format = (value) => value }) => (
  <dl className="m-0 flex flex-col gap-2">
    {changes.map(({ field, current, requested }) => (
      <div key={field} className="rounded-xl bg-[#faf6f0] border border-[#e8ddd0] px-3 py-2">
        <dt className="text-[10px] font-bold uppercase tracking-widest text-[#a89070]">{PROFILE_FIELD_LABELS[field]}</dt>
        <dd className="m-0 mt-1 flex flex-wrap items-center gap-2 text-sm break-words">
          {current !== undefined && (
            <>
              <span className="min-w-0 text-[#a89070] line-through">{format(display(field, current))}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#c4a882]" aria-label="changes to" />
            </>
          )}
          <span className="min-w-0 font-bold text-[#2d1f0e]">{format(display(field, requested))}</span>
        </dd>
      </div>
    ))}
  </dl>
);

const EmailWarning = ({ request }) =>
  request.status === "pending" && request.changes.some((change) => change.field === "email") ? (
    <p className="m-0 flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
      <AlertTriangle className="w-4 h-4 shrink-0" />
      After approval the student signs in with the new email address. Check that it is theirs.
    </p>
  ) : null;

// The bottom of a card: the buttons while waiting, the outcome afterwards
const Decision = ({ request, onDone, full = false }) => {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const decide = async (action) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await action();
      toast.success(data.message);
      onDone();
    } catch (failure) {
      const message = errorText(failure, "Could not save the decision");
      toast.error(message);
      setError(message); // also shown here: the full view covers the pop-up message
      setBusy(false);
      if (failure.response?.status === 404) onDone(); // decided or withdrawn meanwhile
    }
  };

  if (request.status !== "pending") {
    return (
      <div className="flex flex-wrap items-center gap-2 min-h-9 text-xs">
        <span className={`px-2.5 py-1 rounded-full font-bold ${request.status === "approved" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>
          {request.status === "approved" ? "Approved" : "Rejected"} {shortDate(request.reviewedAt)}
        </span>
        {request.note && <span className="text-[#a89070] break-words min-w-0">Reason: {full ? request.note : shorten(request.note)}</span>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {error && <p className="m-0 text-xs font-bold text-red-600" role="alert">{error}</p>}
      {rejecting ? (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            decide(() => rejectProfileRequest(request.id, note));
          }}
        >
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={255}
            aria-label="Reason for rejecting"
            placeholder="Reason (optional, the student sees it)"
            className="flex-1 min-w-[180px] h-9 px-3 rounded-lg border border-[#e8ddd0] text-sm outline-none focus:border-orange-400"
          />
          <button type="submit" disabled={busy} className="h-9 px-4 rounded-lg bg-red-600 text-white text-xs font-bold disabled:opacity-50">
            Confirm reject
          </button>
          <button type="button" onClick={() => setRejecting(false)} className="h-9 px-4 rounded-lg border border-[#e8ddd0] text-xs font-bold text-[#a89070]">
            Back
          </button>
        </form>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => decide(() => approveProfileRequest(request.id))}
            className="flex items-center justify-center gap-2 h-9 w-28 rounded-lg bg-[#1a1612] text-white text-xs font-bold hover:bg-orange-600 transition-colors disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Approve
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setRejecting(true)}
            className="flex items-center justify-center gap-2 h-9 w-28 rounded-lg border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
            Reject
          </button>
        </div>
      )}
    </div>
  );
};

// Everything in one request, uncut, over the page. <dialog> handles focus and the Esc key
const FullRequest = ({ request, onDone, onClose }) => {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()} // the dimmed area
      aria-label={`Full change request from ${request.student.name}`}
      className="m-auto w-[calc(100%-24px)] max-w-xl max-h-[90dvh] p-0 rounded-2xl border border-[#e8ddd0] bg-white backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex justify-end -mb-2">
          <button type="button" onClick={() => dialog.current.close()} aria-label="Close" className="text-[#a89070] hover:text-[#2d1f0e]">
            <X className="w-5 h-5" />
          </button>
        </div>
        <RequestHeader request={request} />
        <ChangeList changes={request.changes} />
        <EmailWarning request={request} />
        <Decision request={request} onDone={onDone} full />
      </div>
    </dialog>
  );
};

const RequestCard = ({ request, onDone }) => {
  const [open, setOpen] = useState(false);
  const { student, changes } = request;
  const hidden = changes.slice(MAX_FIELDS).map(({ field }) => PROFILE_FIELD_LABELS[field]);

  return (
    <article className="flex flex-col gap-3 min-w-0 bg-white border-[1.5px] border-[#e8ddd0] rounded-2xl p-5" aria-label={`Change request from ${student.name}`}>
      <RequestHeader request={request} />
      <ChangeList changes={changes.slice(0, MAX_FIELDS)} format={shorten} />

      {isLong(request) && (
        <button type="button" onClick={() => setOpen(true)} className="self-start text-left text-xs font-bold text-orange-600 hover:underline">
          Click to view full request
          {/* Named, so nothing is approved without knowing it is there */}
          {hidden.length > 0 && ` (also changes: ${hidden.join(", ")})`}
        </button>
      )}
      <EmailWarning request={request} />

      {/* mt-auto keeps the buttons on the bottom edge of cards of any length */}
      <div className="mt-auto pt-1">
        <Decision request={request} onDone={onDone} />
      </div>
      {open && <FullRequest request={request} onDone={onDone} onClose={() => setOpen(false)} />}
    </article>
  );
};

const PAGE_SIZES = [5, 10, 25, 50, 100];
const PAGE_SIZE_KEY = "requestsPerPage";
const PAGE_BUTTON = "h-9 px-3 flex items-center gap-1 rounded-lg border border-[#e8ddd0] bg-white text-xs font-bold text-[#2d1f0e] hover:border-orange-400 disabled:opacity-40 disabled:hover:border-[#e8ddd0]";

export const Pagination = ({ page, limit, total, onPage, onLimit }) => {
  const [wanted, setWanted] = useState("");
  const pages = Math.max(Math.ceil(total / limit), 1);

  const go = (e) => {
    e.preventDefault();
    if (!wanted) return;
    onPage(Math.min(Math.max(Math.trunc(Number(wanted)) || 1, 1), pages));
    setWanted("");
  };

  return (
    // Stays at the bottom of the window on larger screens
    <nav aria-label="Pages" className="md:sticky md:bottom-0 z-10 mt-4 -mx-7 px-7 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#faf6f0] border-t border-[#e8ddd0]">
      <p className="m-0 text-xs text-[#a89070]">
        Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
      </p>
      <label className="flex items-center gap-2 text-xs text-[#a89070]">
        Per page
        <select value={limit} onChange={(e) => onLimit(Number(e.target.value))} className="h-9 px-2 rounded-lg border border-[#e8ddd0] bg-white text-xs font-bold text-[#2d1f0e]">
          {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>
      <div className="flex items-center gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className={PAGE_BUTTON}>
          <ChevronLeft className="w-4 h-4" />
          Previous
        </button>
        <span className="text-xs font-bold text-[#2d1f0e] whitespace-nowrap">Page {page} of {pages}</span>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className={PAGE_BUTTON}>
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      <form onSubmit={go} className="flex items-center gap-2" noValidate>
        <input
          type="number"
          min={1}
          max={pages}
          value={wanted}
          onChange={(e) => setWanted(e.target.value)}
          aria-label="Page number"
          placeholder="Page"
          className="h-9 w-20 px-2 rounded-lg border border-[#e8ddd0] bg-white text-xs text-[#2d1f0e] outline-none focus:border-orange-400"
        />
        <button type="submit" disabled={!wanted} className={PAGE_BUTTON}>Go</button>
      </form>
    </nav>
  );
};

const ProfileRequests = ({ initialStatus = "pending" }) => {
  const [status, setStatus] = useState(initialStatus);
  const [result, setResult] = useState(null); // the last answer, with the status it is for
  const latest = useRef(0);
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query).trim(); // what is asked of the server
  const [searched, setSearched] = useState(search);
  const [page, setPage] = useState(1);
  // A new search starts at its first page (set while rendering, before anything is asked)
  if (search !== searched) {
    setSearched(search);
    setPage(1);
  }
  const [limit, setLimit] = useState(() => {
    const saved = Number(localStorage.getItem(PAGE_SIZE_KEY));
    return PAGE_SIZES.includes(saved) ? saved : 10;
  });
  const top = useRef(null);

  const key = JSON.stringify([status, page, limit, search]);
  const requests = result?.status === status ? result.requests : null; // null while first loading
  const loading = result?.key !== key; // the previous page stays, dimmed, meanwhile
  const counts = result?.counts;
  const tab = TABS.find(({ id }) => id === status);

  const load = useCallback(() => {
    const call = ++latest.current; // a slow answer to an earlier question is ignored
    return fetchProfileRequests({ status, page, limit, search })
      .then((data) => {
        if (call !== latest.current) return;
        // The server moves back a page when the one asked for has emptied
        const shownKey = JSON.stringify([status, data.page, limit, search]);
        setPage(data.page);
        setResult({ key: shownKey, status, requests: data.requests, total: data.total, counts: data.counts });
      })
      .catch((error) => {
        if (call !== latest.current) return;
        toast.error(errorText(error, "Could not load the requests"));
        setResult((previous) => ({ key, status, requests: [], total: 0, counts: previous?.counts }));
      });
  }, [status, page, limit, search, key]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <main className="min-h-screen bg-[#faf6f0] p-7" style={{ fontFamily: "system-ui, sans-serif" }}>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <p className="m-0 mb-1.5 text-[9px] font-extrabold uppercase tracking-[0.28em] text-orange-500">Admin Panel</p>
          <h1 className="m-0 text-[22px] font-black text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>Change Requests</h1>
          <p className="m-0 mt-1 text-[11px] text-[#a89070]">Students' details change only after you approve them</p>
        </div>
        <button type="button" onClick={load} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#e8ddd0] bg-white text-xs font-bold text-[#a89070] hover:text-[#2d1f0e]">
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <div ref={top} className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Request status">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={status === id}
            onClick={() => {
              setStatus(id);
              setPage(1);
            }}
            className={`px-4 py-2 rounded-lg border text-xs font-bold transition-colors ${status === id ? "bg-[#1a1612] border-[#1a1612] text-white" : "bg-white border-[#e8ddd0] text-[#a89070] hover:text-[#2d1f0e]"}`}
          >
            {label}{counts ? ` (${counts[id]})` : ""}
          </button>
        ))}
      </div>

      {(counts?.[status] > 0 || query) && (
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md px-3 py-2 rounded-xl bg-white border-[1.5px] border-[#e8ddd0] focus-within:border-orange-400">
            <Search className="w-4 h-4 shrink-0 text-[#c4a882]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search change requests"
              placeholder="Search name, library no, email or change…"
              className="flex-1 min-w-0 bg-transparent outline-none text-sm text-[#2d1f0e]"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-[#a89070] hover:text-[#2d1f0e]">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="m-0 text-xs text-[#a89070]" role="status">
            {loading
              ? "Loading…"
              : search
                ? `${result.total} of ${counts[status]} requests`
                : `${result.total} ${status === "pending" ? "waiting" : status}`}
          </p>
        </div>
      )}

      {requests === null ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-orange-500" /></div>
      ) : requests.length === 0 ? (
        <p className="m-0 py-16 text-center text-sm text-[#a89070] border border-dashed border-[#e8ddd0] rounded-2xl">
          {search ? "No requests match your search" : tab.empty}
        </p>
      ) : (
        <>
          <div className={`grid grid-cols-1 xl:grid-cols-2 gap-4 ${loading ? "opacity-50" : ""}`} aria-busy={loading}>
            {requests.map((request) => (
              <RequestCard key={request.id} request={request} onDone={load} />
            ))}
          </div>
          <Pagination
            page={page}
            limit={limit}
            total={result.total}
            onPage={(next) => {
              setPage(next);
              // Start the new page from its top
              top.current.closest(".overflow-y-auto")?.scrollTo({ top: 0 });
            }}
            onLimit={(size) => {
              localStorage.setItem(PAGE_SIZE_KEY, String(size));
              setLimit(size);
              setPage(1);
            }}
          />
        </>
      )}
    </main>
  );
};

export default ProfileRequests;
