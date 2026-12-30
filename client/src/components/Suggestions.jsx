// Student: ask the library for a new feature, a change or a fix
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Lightbulb } from "lucide-react";
import { SUGGESTION_TYPES, fetchMySuggestions, sendSuggestion } from "../api/suggestions";
import { errorMessage, formatDate } from "../api/library";

import PageHeader from "./ui/PageHeader";
import Tabs from "./ui/Tabs";
import Field from "./ui/Field";
import FoldSend from "./reactbits/FoldSend";
import EmptyState from "./ui/EmptyState";

const SENT_SHOWN_FOR = 1700; // how long the button says "Sent", in milliseconds
const CARD = "rounded-2xl bg-white border-[1.5px] border-line p-5";
const LABEL = "text-[11px] font-semibold tracking-[0.14em] uppercase text-ink-soft";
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

  // FoldSend animates from the press until it is ready again, and `sending` keeps it
  // lit for that whole time, although the message box is already empty by then
  const send = async () => {
    setSending(true);
    const { message: reply } = await sendSuggestion(type, message); // a failure shows "Try again"
    toast.success(reply);
    setMessage("");
    load();
  };

  const sendFailed = (error) => {
    setSending(false);
    toast.error(errorMessage(error, "Could not send your suggestion"));
  };

  return (
    <div className="page min-h-full bg-cream">
      <PageHeader eyebrow="Student" title="Suggestions" subtitle="Tell the library what to add, change or fix." />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <form onSubmit={(e) => e.preventDefault()} className={CARD} noValidate>
          <p className={`${LABEL} m-0 mb-2`}>What is it about?</p>
          <Tabs
            label="What is it about?"
            className="mb-4"
            value={type}
            onChange={setType}
            items={Object.entries(SUGGESTION_TYPES).map(([id, label]) => ({ key: id, label }))}
          />
          <Field
            label="Your suggestion"
            as="textarea"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={1000}
            rows={6}
            placeholder="For example: please keep the library open until 6 PM during exams."
            hint={length < 10 ? "At least 10 characters" : `${length} of 1000`}
          />
          <div className="mt-3 flex justify-end">
            <FoldSend
              onSend={send}
              onSuccess={() => setTimeout(() => setSending(false), SENT_SHOWN_FOR)}
              onError={sendFailed}
              resetDelay={SENT_SHOWN_FOR}
              disabled={!sending && length < 10}
              label="Send"
              background="var(--color-brand-strong)"
              color="#fff"
              successColor="#fff"
              errorColor="#fff"
              radius={12}
            />
          </div>
        </form>

        <section className={CARD} aria-label="Your suggestions">
          <p className={`${LABEL} m-0 mb-3`}>Your suggestions</p>
          {!mine?.length ? (
            mine ? <EmptyState compact icon={Lightbulb} title="You have not sent any yet" description="Your ideas and their status will be listed here." /> : <p className="m-0 py-8 text-center text-[13px] text-ink-soft">Loading…</p>
          ) : (
            <ul className="m-0 p-0 list-none">
              {mine.map((item) => (
                <li key={item.id} className="py-3 border-t first:border-t-0 border-line-soft">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-ink">
                      {SUGGESTION_TYPES[item.type]}
                      <span className="font-normal text-ink-soft"> · {formatDate(item.createdAt.slice(0, 10))}</span>
                    </span>
                    <span className={`px-2 py-0.5 rounded-lg border text-[12px] font-semibold ${STATUS[item.status][1]}`}>{STATUS[item.status][0]}</span>
                  </div>
                  <p className="m-0 mt-1.5 text-[14px] text-ink-strong whitespace-pre-wrap [overflow-wrap:anywhere]">{item.message}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default Suggestions;
