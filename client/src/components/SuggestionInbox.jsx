// Admin: what students have suggested
import React, { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Search, X } from "lucide-react";
import { SUGGESTION_TYPES, fetchSuggestions, setSuggestionStatus } from "../api/suggestions";
import { errorMessage, formatDate } from "../api/library";
import useDebouncedValue from "../hooks/useDebouncedValue";
import { Pagination } from "./ProfileRequests";

const TABS = [["all", "All"], ["new", "New"], ["seen", "Seen"], ["done", "Done"]];
const BUTTON = "h-8 px-3 rounded-lg border border-[#e8ddd0] bg-white text-[11px] font-bold text-[#2d1f0e] hover:border-orange-400";
const BADGE = { new: "bg-orange-50 border-orange-200 text-orange-700", seen: "bg-blue-50 border-blue-200 text-blue-700", done: "bg-green-50 border-green-200 text-green-700" };
// The next steps offered for each status
const ACTIONS = { new: [["seen", "Mark seen"], ["done", "Mark done"]], seen: [["done", "Mark done"]], done: [["seen", "Reopen"]] };

const SuggestionInbox = () => {
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query).trim();
  const [searched, setSearched] = useState(search);
  const [page, setPage] = useState(1);
  if (search !== searched) {
    setSearched(search);
    setPage(1); // a new search starts at its first page
  }
  const [limit, setLimit] = useState(10);
  const [result, setResult] = useState(null);
  const latest = useRef(0);

  const load = useCallback(() => {
    const call = ++latest.current; // a slow answer to an earlier question is ignored
    return fetchSuggestions({ status, page, limit, search })
      .then((data) => {
        if (call === latest.current) setResult(data);
      })
      .catch((e) => toast.error(errorMessage(e, "Could not load the suggestions"), { id: "suggestions" }));
  }, [status, page, limit, search]);

  useEffect(() => {
    load();
  }, [load]);

  const mark = async (item, next) => {
    try {
      toast.success((await setSuggestionStatus(item.id, next)).message);
    } catch (e) {
      toast.error(errorMessage(e, "Could not save that"));
    }
    load();
  };

  return (
    <main className="min-h-screen bg-[#faf6f0] p-7" style={{ fontFamily: "system-ui, sans-serif" }}>
      <p className="m-0 mb-1.5 text-[9px] font-extrabold uppercase tracking-[0.28em] text-orange-500">Admin Panel</p>
      <h1 className="m-0 text-[22px] font-black text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>Suggestions</h1>
      <p className="m-0 mt-1 mb-6 text-[11px] text-[#a89070]">What students want added, changed or fixed</p>

      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Suggestion status">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={status === id}
            onClick={() => {
              setStatus(id);
              setPage(1);
            }}
            className={`px-4 py-2 rounded-lg border text-xs font-bold ${status === id ? "bg-[#1a1612] border-[#1a1612] text-white" : "bg-white border-[#e8ddd0] text-[#a89070] hover:text-[#2d1f0e]"}`}
          >
            {label}{result ? ` (${result.counts[id]})` : ""}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 max-w-md mb-4 px-3 py-2 rounded-xl bg-white border-[1.5px] border-[#e8ddd0] focus-within:border-orange-400">
        <Search className="w-4 h-4 shrink-0 text-[#c4a882]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search suggestions"
          placeholder="Search name, library no, email or words…"
          className="flex-1 min-w-0 bg-transparent outline-none text-sm text-[#2d1f0e]"
        />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-[#a89070] hover:text-[#2d1f0e]">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!result?.suggestions.length ? (
        <p className="m-0 py-16 text-center text-sm text-[#a89070] border border-dashed border-[#e8ddd0] rounded-2xl">
          {!result ? "Loading…" : search ? "No suggestions match your search" : "No suggestions here yet"}
        </p>
      ) : (
        <>
          <ul className="m-0 p-0 list-none grid grid-cols-1 xl:grid-cols-2 gap-4">
            {result.suggestions.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 min-w-0 bg-white border-[1.5px] border-[#e8ddd0] rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="m-0 text-sm font-extrabold text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>{item.student.name}</p>
                    <p className="m-0 text-[11px] text-[#a89070] [overflow-wrap:anywhere]">
                      {[item.student.libraryNo && `Lib no ${item.student.libraryNo}`, item.student.course, item.student.className, item.student.email].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold uppercase ${BADGE[item.status]}`}>{item.status}</span>
                </div>
                <p className="m-0 text-[13px] text-[#2d1f0e] whitespace-pre-wrap [overflow-wrap:anywhere]">{item.message}</p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#a89070]">{SUGGESTION_TYPES[item.type]} · {formatDate(item.createdAt.slice(0, 10))}</span>
                  <span className="flex gap-2">
                    {ACTIONS[item.status].map(([next, label]) => (
                      <button key={next} type="button" onClick={() => mark(item, next)} className={BUTTON}>{label}</button>
                    ))}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <Pagination
            page={result.page}
            limit={limit}
            total={result.total}
            onPage={setPage}
            onLimit={(size) => {
              setLimit(size);
              setPage(1);
            }}
          />
        </>
      )}
    </main>
  );
};

export default SuggestionInbox;
