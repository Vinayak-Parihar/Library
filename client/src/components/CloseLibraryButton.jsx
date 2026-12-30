// Admin: close the library early today (checks everyone out), or reopen it
import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { DoorClosed, DoorOpen } from "lucide-react";
import { closeLibrary, errorMessage, reopenLibrary, to12h } from "../api/library";

import Button from "./ui/Button";
const ConfirmClose = ({ inside, busy, onCancel, onConfirm }) => {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onCancel}
      aria-label="Close the library"
      className="m-auto w-[calc(100%-24px)] max-w-sm rounded-3xl border border-line bg-white p-6 shadow-[var(--shadow-modal)] backdrop:bg-dark/60"
    >
      <h2 className="m-0 mb-2 text-[length:var(--fs-h3)] font-bold text-ink" style={{ fontFamily: "var(--font-serif)" }}>Close the library now?</h2>
      <p className="m-0 text-[13px] leading-relaxed text-ink-strong">
        <strong>{inside === 0 ? "No one is inside now." : `${inside} student${inside === 1 ? "" : "s"} inside will be checked out.`}</strong>{" "}
        Students cannot check in again today unless you reopen.
      </p>
      <div className="flex justify-end gap-2 mt-5">
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm} loading={busy}>
          {busy ? "Closing…" : "Close library"}
        </Button>
      </div>
    </dialog>
  );
};

// `data` is today's visits answer; `reload` fetches it again and resolves to it, or null
const CloseLibraryButton = ({ data, reload }) => {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setBusy(true);
    try {
      toast.success((await action()).message);
    } catch (e) {
      toast.error(errorMessage(e, "That did not work. Please try again."));
    }
    await reload();
    setBusy(false);
    setConfirming(false);
  };

  // Fresh numbers before asking, the dashboard may have been open for hours
  const ask = async () => {
    setBusy(true);
    if (await reload()) setConfirming(true);
    setBusy(false);
  };

  if (!data) return null;
  const { status } = data;
  const inside = data.summary.insideNow;
  const { closedEarly, over } = status;
  const note = over
    ? status.holiday ? `Holiday: ${status.holiday.reason}` : "Closed for today"
    : closedEarly
    ? `Closed early at ${to12h(closedEarly)}`
    : `${inside} student${inside === 1 ? "" : "s"} inside now`;

  return (
    <div className="flex flex-col items-start sm:items-end gap-1.5">
      {closedEarly && !over ? (
        <Button onClick={() => run(reopenLibrary)} loading={busy} icon={DoorOpen}>
          Reopen library
        </Button>
      ) : (
        <Button variant="danger" onClick={ask} loading={busy} disabled={over} icon={DoorClosed}>
          Close library now
        </Button>
      )}
      <p className="m-0 text-[12px] text-ink-soft">{note}</p>
      {confirming && !over && !closedEarly && (
        <ConfirmClose inside={inside} busy={busy} onCancel={() => setConfirming(false)} onConfirm={() => run(closeLibrary)} />
      )}
    </div>
  );
};

export default CloseLibraryButton;
