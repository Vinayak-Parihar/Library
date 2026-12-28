// Student: ask the library for a new feature, a change or a fix
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Send } from "lucide-react";
import { SUGGESTION_TYPES, fetchMySuggestions, sendSuggestion } from "../api/suggestions";
import { errorMessage, formatDate } from "../api/library";

const CARD = "rounded-2xl bg-white border-[1.5px] border-[#e8ddd0] p-5";
const LABEL = "text-[10px] font-bold tracking-[0.2em] uppercase text-[#a89070]";
const STATUS = {
  new: ["Sent", "bg-orange-50 border-orange-200 text-orange-700"],
  seen: ["Seen by the library", "bg-blue-50 border-blue-200 text-blue-700"],
  done: ["Done", "bg-green-50 border-green-200 text-green-700"],
};

const Suggestions = () => {
  const [type, setType] = useState("feature");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [mine, setMine] = useState(null);
  const length = message.trim().length;

  const load = useCallback(() => {
    fetchMySuggestions()
      .then((data) => setMine(data.suggestions))
      .catch((e) => toast.error(errorMessage(e, "Could not load your suggestions"), { id: "suggestions" }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const send = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      toast.success((await sendSuggestion(type, message)).message);
      setMessage("");
      load();
    } catch (error) {
      toast.error(errorMessage(error, "Could not send your suggestion"));
    }
    setSending(false);
  };

  return (
    <main className="min-h-full bg-[#faf6f0] p-4 pb-10 sm:p-7" style={{ fontFamily: "system-ui, sans-serif" }}>
      <p className="text-[9px] font-extrabold tracking-[0.28em] uppercase text-orange-500 m-0 mb-1.5">Your ideas</p>
      <h1 className="text-[22px] font-black text-[#2d1f0e] m-0" style={{ fontFamily: "Georgia, serif" }}>Suggestions</h1>
      <p className="text-[11px] text-[#a89070] mt-1 mb-6">Tell the library what to add, change or fix.</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <form onSubmit={send} className={CARD} noValidate>
          <p className={`${LABEL} m-0 mb-2`}>What is it about?</p>
          <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="What is it about?">
            {Object.entries(SUGGESTION_TYPES).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={type === id}
                onClick={() => setType(id)}
                className={`px-3 py-2 rounded-lg border text-xs font-bold ${type === id ? "bg-[#1a1612] border-[#1a1612] text-white" : "bg-white border-[#e8ddd0] text-[#a89070] hover:text-[#2d1f0e]"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="block">
            <span className={`${LABEL} block mb-2`}>Your suggestion</span>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={1000}
              rows={6}
              placeholder="For example: please keep the library open until 6 PM during exams."
              className="w-full box-border p-3 rounded-xl bg-[#faf6f0] border border-[#e8ddd0] text-sm text-[#2d1f0e] outline-none focus:border-orange-400 resize-y"
            />
          </label>
          <div className="flex items-center justify-between gap-3 mt-2">
            <span className="text-[11px] text-[#a89070]">{length < 10 ? "At least 10 characters" : `${length} of 1000`}</span>
            <button
              type="submit"
              disabled={sending || length < 10}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white text-xs font-bold"
            >
              <Send className="w-3.5 h-3.5" /> {sending ? "Sending…" : "Send"}
            </button>
          </div>
        </form>

        <section className={CARD} aria-label="Your suggestions">
          <p className={`${LABEL} m-0 mb-3`}>Your suggestions</p>
          {!mine?.length ? (
            <p className="m-0 py-8 text-center text-[12px] text-[#a89070]">{mine ? "You have not sent any yet" : "Loading…"}</p>
          ) : (
            <ul className="m-0 p-0 list-none">
              {mine.map((item) => (
                <li key={item.id} className="py-3 border-t first:border-t-0 border-[#f0e8dd]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#2d1f0e]">
                      {SUGGESTION_TYPES[item.type]}
                      <span className="font-normal text-[#a89070]"> · {formatDate(item.createdAt.slice(0, 10))}</span>
                    </span>
                    <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${STATUS[item.status][1]}`}>{STATUS[item.status][0]}</span>
                  </div>
                  <p className="m-0 mt-1.5 text-[13px] text-[#6b563c] whitespace-pre-wrap [overflow-wrap:anywhere]">{item.message}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
};

export default Suggestions;
