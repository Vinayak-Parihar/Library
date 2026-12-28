// Admin: the weekly opening hours, and the popup that changes them
import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Clock, Pencil, X } from "lucide-react";
import { DAY_NAMES, WEEK, errorMessage, hoursText, updateHours } from "../api/library";

const TIME_INPUT = "h-9 px-2 rounded-lg bg-[#faf6f0] border border-[#e8ddd0] text-[12px] text-[#2d1f0e] outline-none focus:border-orange-400";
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
      className="m-auto w-[calc(100%-24px)] max-w-md max-h-[90dvh] p-0 rounded-2xl border border-[#e8ddd0] bg-white backdrop:bg-black/50"
    >
      <form onSubmit={save} className="p-5" noValidate>
        <div className="flex items-center justify-between gap-3 mb-1">
          <h2 className="m-0 text-base font-extrabold text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>Opening hours</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-[#a89070] hover:text-[#2d1f0e]">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-0 mb-4 text-[11px] text-[#a89070]">
          Untick a day to close it. Students still inside after the new closing time are checked out when you save.
        </p>

        <ul className="m-0 p-0 list-none space-y-2">
          {days.map((row) => (
            <li key={row.day}>
              <div className="flex flex-wrap items-center gap-2 min-h-9">
                <label className="flex items-center gap-2 w-28 text-[12px] font-bold text-[#2d1f0e] cursor-pointer">
                  <input type="checkbox" checked={row.isOpen} onChange={(e) => change(row.day, { isOpen: e.target.checked })} className="w-4 h-4 accent-orange-500" />
                  {DAY_NAMES[row.day]}
                </label>
                {row.isOpen ? (
                  <div className="flex items-center gap-2">
                    <input type="time" value={row.open} onChange={(e) => change(row.day, { open: e.target.value })} aria-label={`${DAY_NAMES[row.day]} opens`} className={TIME_INPUT} />
                    <span className="text-[11px] text-[#a89070]">to</span>
                    <input type="time" value={row.close} onChange={(e) => change(row.day, { close: e.target.value })} aria-label={`${DAY_NAMES[row.day]} closes`} className={TIME_INPUT} />
                  </div>
                ) : (
                  <span className="text-[12px] font-semibold text-red-500">Closed</span>
                )}
              </div>
              {rowError(row) && <p className="m-0 mt-1 text-[11px] text-red-600">{rowError(row)}</p>}
            </li>
          ))}
        </ul>

        {error && <p className="mt-3 mb-0 text-[12px] font-bold text-red-600" role="alert">{error}</p>}

        <div className="flex justify-end gap-2 mt-5">
          <button type="button" onClick={onClose} className="h-10 px-4 rounded-xl border border-[#e8ddd0] text-[12px] font-bold text-[#a89070]">
            Cancel
          </button>
          <button type="submit" disabled={saving || invalid} className="h-10 px-5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white text-[12px] font-bold">
            {saving ? "Saving…" : "Save hours"}
          </button>
        </div>
      </form>
    </dialog>
  );
};

const LibraryHours = ({ schedule, onSaved }) => {
  const [editing, setEditing] = useState(false);

  return (
    <div className="rounded-2xl bg-white border-[1.5px] border-[#e8ddd0] p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <p className="m-0 flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] uppercase text-[#a89070]">
          <Clock className="w-3.5 h-3.5" /> Opening hours
        </p>
        <button type="button" onClick={() => setEditing(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e8ddd0] text-[11px] font-bold text-[#2d1f0e] hover:border-orange-400">
          <Pencil className="w-3 h-3" /> Edit
        </button>
      </div>
      <ul className="m-0 p-0 list-none space-y-1 text-[11px]">
        {WEEK.map((day) => (
          <li key={day} className="flex justify-between gap-2">
            <span className="text-[#a89070]">{DAY_NAMES[day]}</span>
            <span className={schedule[day] ? "text-[#2d1f0e] font-semibold" : "text-red-500 font-semibold"}>
              {schedule[day] ? hoursText(schedule[day]) : "Closed"}
            </span>
          </li>
        ))}
      </ul>
      {editing && <HoursEditor schedule={schedule} onClose={() => setEditing(false)} onSaved={onSaved} />}
    </div>
  );
};

export default LibraryHours;
