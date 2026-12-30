// Admin: the weekly opening hours, and the popup that changes them
import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Clock, Pencil, X } from "lucide-react";
import { DAY_NAMES, WEEK, errorMessage, updateHours } from "../api/library";
import HoursRow from "./HoursRow";

import Button from "./ui/Button";
import SideCard from "./ui/SideCard";

const TIME_INPUT = "h-9 px-2 rounded-lg bg-cream border border-line text-[13px] text-ink outline-none focus:border-orange-400";
const rowError = ({ isOpen, open, close }) => {
  if (!isOpen) return "";
  if (!open || !close) return "Enter both times";
  return open >= close ? "Closing time must be after opening time" : "";
};

const HoursEditor = ({ schedule, onClose, onSaved }) => {
  const dialog = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [days, setDays] = useState(() =>
    WEEK.map((day) => ({ day, isOpen: !!schedule[day], open: schedule[day]?.open ?? "10:00", close: schedule[day]?.close ?? "17:00" }))
  );
  const invalid = days.some(rowError);

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
  }, []);

  const change = (day, values) => setDays((list) => list.map((row) => (row.day === day ? { ...row, ...values } : row)));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const open = days.filter((row) => row.isOpen).map((row) => [row.day, { open: row.open, close: row.close }]);
      const data = await updateHours(Object.fromEntries(open));
      toast.success(data.message);
      onSaved();
      onClose();
    } catch (failure) {
      setError(errorMessage(failure, "Could not save the opening hours"));
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label="Edit opening hours"
      className="m-auto w-[calc(100%-24px)] max-w-md max-h-[90dvh] p-0 rounded-3xl border border-line bg-white shadow-[var(--shadow-modal)] backdrop:bg-dark/60"
    >
      <form onSubmit={save} className="p-5" noValidate>
        <div className="flex items-center justify-between gap-3 mb-1">
          <h2 className="m-0 text-[length:var(--fs-h3)] font-bold text-ink" style={{ fontFamily: "var(--font-serif)" }}>Opening hours</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="btn btn-ghost btn-icon btn-sm">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-0 mb-4 text-[12px] text-ink-soft">
          Untick a day to close it. Students still inside after the new closing time are checked out when you save.
        </p>

        <ul className="m-0 p-0 list-none space-y-2">
          {days.map((row) => (
            <li key={row.day}>
              <div className="flex flex-wrap items-center gap-2 min-h-9">
                <label className="flex items-center gap-2 w-28 text-[13px] font-semibold text-ink cursor-pointer">
                  <input type="checkbox" checked={row.isOpen} onChange={(e) => change(row.day, { isOpen: e.target.checked })} className="w-4 h-4 accent-orange-500" />
                  {DAY_NAMES[row.day]}
                </label>
                {row.isOpen ? (
                  <div className="flex items-center gap-2">
                    <input type="time" value={row.open} onChange={(e) => change(row.day, { open: e.target.value })} aria-label={`${DAY_NAMES[row.day]} opens`} className={TIME_INPUT} />
                    <span className="text-[12px] text-ink-soft">to</span>
                    <input type="time" value={row.close} onChange={(e) => change(row.day, { close: e.target.value })} aria-label={`${DAY_NAMES[row.day]} closes`} className={TIME_INPUT} />
                  </div>
                ) : (
                  <span className="text-[13px] font-semibold text-red-700">Closed</span>
                )}
              </div>
              {rowError(row) && <p className="m-0 mt-1 text-[12px] text-red-700">{rowError(row)}</p>}
            </li>
          ))}
        </ul>

        {error && <p className="mt-3 mb-0 text-[13px] font-semibold text-red-700" role="alert">{error}</p>}

        <div className="flex justify-end gap-2 mt-5">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={invalid} loading={saving}>
            {saving ? "Saving…" : "Save hours"}
          </Button>
        </div>
      </form>
    </dialog>
  );
};

const LibraryHours = ({ schedule, onSaved }) => {
  const [editing, setEditing] = useState(false);

  return (
    <SideCard
      icon={Clock}
      title="Opening hours"
      action={
        <Button variant="outline" size="sm" icon={Pencil} onClick={() => setEditing(true)}>
          Edit
        </Button>
      }
    >
      <ul className="m-0 p-0 list-none space-y-1 text-[12px]">
        {WEEK.map((day) => (
          <HoursRow key={day} day={day} hours={schedule[day]} />
        ))}
      </ul>
      {editing && <HoursEditor schedule={schedule} onClose={() => setEditing(false)} onSaved={onSaved} />}
    </SideCard>
  );
};

export default LibraryHours;
