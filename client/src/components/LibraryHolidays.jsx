// Admin: days the library is closed besides its weekly closed days
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CalendarOff, Plus, Trash2 } from "lucide-react";
import { addHoliday, deleteHoliday, errorMessage, fetchHolidays, formatDate, todayIST } from "../api/library";
import Modal from "../popups/Modal";

import Button from "./ui/Button";
import Field from "./ui/Field";
import SideCard from "./ui/SideCard";

const AddHoliday = ({ onClose, onAdded }) => {
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); // the browser has already checked that both fields are filled
    setSaving(true);
    try {
      const d = await addHoliday(date, reason);
      toast.success(d.message);
      onAdded();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, "Could not add holiday"));
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Add holiday"
      subtitle="Students cannot check in on this day"
      icon={<CalendarOff className="h-6 w-6" />}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="holiday-form" loading={saving}>Add holiday</Button>
        </>
      }
    >
      <form id="holiday-form" onSubmit={submit} className="space-y-4">
        <Field label="Date" type="date" required min={todayIST()} value={date} onChange={(e) => setDate(e.target.value)} />
        <Field label="Reason" type="text" required maxLength={100} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Diwali" />
      </form>
    </Modal>
  );
};

const LibraryHolidays = () => {
  const [holidays, setHolidays] = useState([]);
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    fetchHolidays()
      .then((d) => setHolidays(d.holidays))
      .catch((e) => toast.error(errorMessage(e, "Could not load holidays")));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (id) => {
    try {
      await deleteHoliday(id);
      setHolidays((list) => list.filter((h) => h.id !== id));
    } catch (err) {
      toast.error(errorMessage(err, "Could not remove holiday"));
    }
  };

  return (
    <SideCard
      icon={CalendarOff}
      title="Holidays"
      action={
        <Button variant="outline" size="sm" icon={Plus} onClick={() => setAdding(true)} aria-label="Add holiday">
          Add
        </Button>
      }
    >
      {holidays.length === 0 ? (
        <p className="m-0 text-[12px] text-ink-soft">No upcoming holidays</p>
      ) : (
        <ul className="m-0 p-0 list-none text-[12px]">
          {holidays.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-2 py-1.5 border-t first:border-t-0 border-line-soft">
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="block font-semibold text-ink">{h.reason}</span>
                <span className="block text-ink-soft">{formatDate(h.date)}</span>
              </span>
              <button type="button" onClick={() => remove(h.id)} aria-label={`Remove ${h.reason}`} className="btn btn-ghost btn-icon btn-sm shrink-0 hover:!text-danger">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {adding && <AddHoliday onClose={() => setAdding(false)} onAdded={load} />}
    </SideCard>
  );
};

export default LibraryHolidays;
