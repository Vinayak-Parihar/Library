// Popup that scans the door QR code, checks the student in or out, and says so
import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import ScanFlow from "./ScanFlow";

const ScanModal = ({ onClose }) => {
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
      aria-label="Scan library QR code"
      className="m-auto w-[calc(100%-32px)] max-w-sm max-h-[90dvh] p-0 rounded-2xl border border-line bg-white backdrop:bg-black/50"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <div className="relative p-5">
        <button type="button" onClick={() => dialog.current.close()} aria-label="Close" className="absolute top-5 right-5 text-ink-soft hover:text-ink">
          <X className="w-5 h-5" />
        </button>
        <ScanFlow titleClass="pr-8" onDone={() => dialog.current.close()} />
      </div>
    </dialog>
  );
};

export default ScanModal;
