// Admin: close the library early today (checks everyone out), or reopen it
import React, { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { DoorClosed, DoorOpen } from "lucide-react";
import { closeLibrary, errorMessage, fetchVisits, reopenLibrary, to12h } from "../api/library";

const BUTTON = "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl text-[12px] font-bold disabled:cursor-not-allowed";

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
      className="m-auto w-[calc(100%-24px)] max-w-sm p-5 rounded-2xl border border-[#e8ddd0] bg-white backdrop:bg-black/50"
    >
      <h2 className="m-0 mb-2 text-base font-extrabold text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>Close the library now?</h2>
      <p className="m-0 text-[12px] leading-relaxed text-[#6b563c]">
        <strong>{inside === 0 ? "No one is inside now." : `${inside} student${inside === 1 ? "" : "s"} inside will be checked out.`}</strong>{" "}
        Students cannot check in again today unless you reopen.
      </p>
      <div className="flex justify-end gap-2 mt-5">
        <button type="button" onClick={onCancel} className={`${BUTTON} border border-[#e8ddd0] text-[#a89070]`}>Cancel</button>
        <button type="button" onClick={onConfirm} disabled={busy} className={`${BUTTON} bg-red-600 hover:bg-red-700 text-white disabled:bg-gray-300`}>
          {busy ? "Closing…" : "Close library"}
        </button>
      </div>
    </dialog>
  );
};

const CloseLibraryButton = () => {
  const [library, setLibrary] = useState(null); // { status, inside }
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      fetchVisits()
        .then((data) => {
          setLibrary({ status: data.status, inside: data.summary.insideNow });
          return true;
        })
        .catch((e) => {
          toast.error(errorMessage(e, "Could not check whether the library is open"));
          return false;
        }),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action) => {
    setBusy(true);
    try {
      toast.success((await action()).message);
    } catch (e) {
      toast.error(errorMessage(e, "That did not work. Please try again."));
    }
    await load();
    setBusy(false);
    setConfirming(false);
  };

  // Fresh numbers before asking, the dashboard may have been open for hours
  const ask = async () => {
    setBusy(true);
    if (await load()) setConfirming(true);
    setBusy(false);
  };

  if (!library) return null;
  const { status, inside } = library;
  const { closedEarly, over } = status;
  const note = over
    ? status.holiday ? `Holiday: ${status.holiday.reason}` : "Closed for today"
    : closedEarly
    ? `Closed early at ${to12h(closedEarly)}`
    : `${inside} student${inside === 1 ? "" : "s"} inside now`;

  return (
    <div className="flex flex-col items-start sm:items-end gap-1.5">
      {closedEarly && !over ? (
        <button type="button" onClick={() => run(reopenLibrary)} disabled={busy} className={`${BUTTON} bg-green-600 hover:bg-green-700 text-white`}>
          <DoorOpen className="w-4 h-4" /> Reopen library
        </button>
      ) : (
        <button type="button" onClick={ask} disabled={busy || over} className={`${BUTTON} bg-red-600 hover:bg-red-700 text-white disabled:bg-gray-300`}>
          <DoorClosed className="w-4 h-4" /> Close library now
        </button>
      )}
      <p className="m-0 text-[11px] text-[#a89070]">{note}</p>
      {confirming && !over && !closedEarly && (
        <ConfirmClose inside={inside} busy={busy} onCancel={() => setConfirming(false)} onConfirm={() => run(closeLibrary)} />
      )}
    </div>
  );
};

export default CloseLibraryButton;
