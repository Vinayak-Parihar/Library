// Admin: what students have suggested
import React, { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Lightbulb } from "lucide-react";
import { SUGGESTION_TYPES, fetchSuggestions, setSuggestionStatus } from "../api/suggestions";
import { errorMessage, formatDate } from "../api/library";
import useDebouncedValue from "../hooks/useDebouncedValue";
import { Pagination } from "./ProfileRequests";

import PageHeader from "./ui/PageHeader";
import Tabs from "./ui/Tabs";
import SearchBox from "./ui/SearchBox";
import EmptyState from "./ui/EmptyState";
import Button from "./ui/Button";
const TABS = [["all", "All"], ["new", "New"], ["seen", "Seen"], ["done", "Done"]];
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
    <div className="page min-h-full bg-cream">
      <PageHeader title="Suggestions" subtitle="What students want added, changed or fixed" />

      <Tabs
        label="Suggestion status"
        className="mb-4"
        value={status}
        onChange={(id) => {
          setStatus(id);
          setPage(1);
        }}
        items={TABS.map(([id, label]) => ({ key: id, label, count: result ? result.counts[id] : undefined }))}
      />

      <SearchBox value={query} onChange={setQuery} placeholder="Search name, library no, email or words…" label="Search suggestions" className="mb-4 max-w-md" />

      {!result?.suggestions.length ? (
        <div className="card border-dashed">
          {!result ? (
            <p role="status" className="m-0 py-16 text-center text-sm text-ink-soft">Loading…</p>
          ) : (
            <EmptyState
              icon={Lightbulb}
              title={search ? "No suggestions match your search" : "No suggestions here yet"}
              description={search ? "Try a different name or word." : "Ideas from students will be listed here."}
            />
          )}
        </div>
      ) : (
        <>
          <ul className="m-0 p-0 list-none grid grid-cols-1 xl:grid-cols-2 gap-4">
            {result.suggestions.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 min-w-0 bg-white border-[1.5px] border-line rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="m-0 text-sm font-bold text-ink" style={{ fontFamily: "var(--font-serif)" }}>{item.student.name}</p>
                    <p className="m-0 text-[12px] text-ink-soft [overflow-wrap:anywhere]">
                      {[item.student.libraryNo && `Lib no ${item.student.libraryNo}`, item.student.course, item.student.className, item.student.email].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold uppercase ${BADGE[item.status]}`}>{item.status}</span>
                </div>
                <p className="m-0 text-[14px] text-ink whitespace-pre-wrap [overflow-wrap:anywhere]">{item.message}</p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] text-ink-soft">{SUGGESTION_TYPES[item.type]} · {formatDate(item.createdAt.slice(0, 10))}</span>
                  <span className="flex gap-2">
                    {ACTIONS[item.status].map(([next, label]) => (
                      <Button key={next} variant="outline" size="sm" onClick={() => mark(item, next)}>{label}</Button>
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
    </div>
  );
};

export default SuggestionInbox;
