// Admin: changes students have asked for: waiting, approved and rejected
import React, { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, ArrowRight, Check, ChevronLeft, ChevronRight, RefreshCw, X, ClipboardCheck } from "lucide-react";
import { approveProfileRequest, fetchProfileRequests, rejectProfileRequest } from "../api/students";
import { PROFILE_FIELD_LABELS, formatDate } from "../constants/studentFields";
import useDebouncedValue from "../hooks/useDebouncedValue";

import PageHeader from "./ui/PageHeader";
import Button from "./ui/Button";
import Tabs from "./ui/Tabs";
import SearchBox from "./ui/SearchBox";
import EmptyState from "./ui/EmptyState";
import Spinner from "./ui/Spinner";
import { PAGE_SIZES } from "../constants/paging";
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
      <h2 className="m-0 text-[length:var(--fs-h3)] leading-6 font-bold text-ink break-words" style={{ fontFamily: "var(--font-serif)" }}>{request.student.name}</h2>
      <p className="m-0 text-xs leading-5 text-ink-soft [overflow-wrap:anywhere]">Library No {request.student.libraryNo || "not set"} · {request.student.email}</p>
    </div>
    <p className="m-0 shrink-0 text-[12px] leading-6 text-ink-soft">{shortDate(request.createdAt)}</p>
  </header>
);

const ChangeList = ({ changes, format = (value) => value }) => (
  <dl className="m-0 flex flex-col gap-2">
    {changes.map(({ field, current, requested }) => (
      <div key={field} className="rounded-xl bg-cream border border-line px-3 py-2">
        <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">{PROFILE_FIELD_LABELS[field]}</dt>
        <dd className="m-0 mt-1 flex flex-wrap items-center gap-2 text-sm break-words">
          {current !== undefined && (
            <>
              <span className="min-w-0 text-ink-soft line-through">{format(display(field, current))}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 text-ink-soft" aria-label="changes to" />
            </>
          )}
          <span className="min-w-0 font-bold text-ink">{format(display(field, requested))}</span>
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
        <span className={`px-2.5 py-1 rounded-full font-bold ${request.status === "approved" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {request.status === "approved" ? "Approved" : "Rejected"} {shortDate(request.reviewedAt)}
        </span>
        {request.note && <span className="text-ink-soft break-words min-w-0">Reason: {full ? request.note : shorten(request.note)}</span>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {error && <p className="m-0 text-xs font-semibold text-red-700" role="alert">{error}</p>}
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
            className="field-input min-w-[180px] flex-1"
          />
          <Button type="submit" variant="danger" size="sm" loading={busy}>Confirm reject</Button>
          <Button variant="outline" size="sm" onClick={() => setRejecting(false)}>Back</Button>
        </form>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" icon={Check} loading={busy} onClick={() => decide(() => approveProfileRequest(request.id))}>
            Approve
          </Button>
          <Button variant="outline" size="sm" icon={X} disabled={busy} onClick={() => setRejecting(true)} className="!border-red-200 !text-danger hover:!bg-danger-tint">
            Reject
          </Button>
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
      className="m-auto w-[calc(100%-24px)] max-w-xl max-h-[90dvh] p-0 rounded-2xl border border-line bg-white backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex justify-end -mb-2">
          <button type="button" onClick={() => dialog.current.close()} aria-label="Close" className="btn btn-ghost btn-icon btn-sm text-ink-soft hover:text-ink">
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
    <article className="flex flex-col gap-3 min-w-0 bg-white border-[1.5px] border-line rounded-2xl p-5" aria-label={`Change request from ${student.name}`}>
      <RequestHeader request={request} />
      <ChangeList changes={changes.slice(0, MAX_FIELDS)} format={shorten} />

      {isLong(request) && (
        <button type="button" onClick={() => setOpen(true)} className="self-start text-left text-xs font-semibold text-orange-700 hover:underline">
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

const PAGE_SIZE_KEY = "requestsPerPage";

// By default the bar spans the page and stays at the bottom of the window on larger
// screens. `className` replaces that, for a pager that sits inside a card.
const PAGE_BAR = "md:sticky md:bottom-0 z-10 mt-4 -mx-[var(--page-pad-x)] px-[var(--page-pad-x)] bg-cream border-t border-line";
// The same bar as a white box of its own, for under a grid of cards
const PAGE_CARD = "md:sticky md:bottom-3 z-10 mt-4 px-4 rounded-2xl bg-white border-[1.5px] border-line md:shadow-sm";

export const Pagination = ({ page, limit, total, onPage, onLimit, className = PAGE_BAR }) => {
  const [wanted, setWanted] = useState("");
  const pages = Math.max(Math.ceil(total / limit), 1);

  const go = (e) => {
    e.preventDefault();
    if (!wanted) return;
    onPage(Math.min(Math.max(Math.trunc(Number(wanted)) || 1, 1), pages));
    setWanted("");
  };

  return (
    <nav aria-label="Pages" className={`${className} py-3 flex flex-wrap items-center justify-between gap-3`}>
      <p className="m-0 text-xs text-ink-soft">
        Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
      </p>
      <label className="flex items-center gap-2 text-xs text-ink-soft">
        Per page
        <select value={limit} onChange={(e) => onLimit(Number(e.target.value))} className="h-9 px-2 rounded-lg border border-line bg-white text-xs font-semibold text-ink max-md:h-11">
          {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <span className="text-xs font-semibold text-ink whitespace-nowrap">Page {page} of {pages}</span>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <ChevronRight size={16} aria-hidden="true" /></Button>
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
          className="h-9 w-20 px-2 rounded-lg border border-line bg-white text-xs text-ink focus:border-orange-400 max-md:h-11"
        />
        <Button type="submit" variant="outline" size="sm" disabled={!wanted}>Go</Button>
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
    <div className="page min-h-full bg-cream">
      <PageHeader
        title="Change Requests"
        subtitle="Students' details change only after you approve them"
        actions={
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div ref={top} className="mb-4">
        <Tabs
          label="Request status"
          value={status}
          onChange={(id) => {
            setStatus(id);
            setPage(1);
          }}
          items={TABS.map(({ id, label }) => ({ key: id, label, count: counts ? counts[id] : undefined }))}
        />
      </div>

      {(counts?.[status] > 0 || query) && (
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <SearchBox value={query} onChange={setQuery} placeholder="Search name, library no, email or change…" label="Search change requests" className="min-w-[220px] max-w-md flex-1" />
          <p className="m-0 text-xs text-ink-soft" role="status">
            {loading
              ? "Loading…"
              : search
                ? `${result.total} of ${counts[status]} requests`
                : `${result.total} ${status === "pending" ? "waiting" : status}`}
          </p>
        </div>
      )}

      {requests === null ? (
        <Spinner className="py-16" />
      ) : requests.length === 0 ? (
        <div className="card border-dashed">
          <EmptyState
            icon={ClipboardCheck}
            title={search ? "No requests match your search" : tab.empty}
            description={search ? "Try a different name or word." : "Requests from students will appear here."}
          />
        </div>
      ) : (
        <>
          <div className={`grid grid-cols-1 xl:grid-cols-2 gap-4 ${loading ? "opacity-50" : ""}`} aria-busy={loading}>
            {requests.map((request) => (
              <RequestCard key={request.id} request={request} onDone={load} />
            ))}
          </div>
          <Pagination
            className={PAGE_CARD}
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
    </div>
  );
};

export default ProfileRequests;
