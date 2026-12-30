import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

// The one dialog for the whole app: same header, spacing, radius, shadow and footer everywhere.
//
//   <Modal title="Add Book" subtitle="..." icon={<BookPlus />} onClose={close} size="md" footer={<>buttons</>}>
//     body
//   </Modal>
//
// What it does for keyboard and screen reader users:
//   - role="dialog", aria-modal and a label taken from the title
//   - focus moves inside when it opens, Tab and Shift+Tab stay inside, Escape closes it
//   - the rest of the app is made inert (cannot be clicked, tabbed to or read) while it is open
//   - focus goes back to the button that opened it when it closes
//   - the page behind does not scroll
const SIZES = { sm: "sm:max-w-[440px]", md: "sm:max-w-[560px]", lg: "sm:max-w-[720px]", xl: "sm:max-w-[860px]" };
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let openDialogs = 0;
let savedOverflow = "";

const Modal = ({ title, subtitle, icon, onClose, size = "md", footer, dismissOnBackdrop = false, children }) => {
  const titleId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    const appRoot = document.getElementById("root");
    if (openDialogs === 0) savedOverflow = document.body.style.overflow;
    openDialogs += 1;
    if (appRoot) appRoot.inert = true;
    document.body.style.overflow = "hidden";

    const panel = panelRef.current;
    const first =
      panel.querySelector("[data-autofocus]") ||
      panel.querySelector('input:not([type="hidden"]):not([type="file"]), select, textarea') ||
      panel.querySelector("[data-modal-body] a[href], [data-modal-body] button, footer button");
    (first || panel).focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== "Tab") return;
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) {
        event.preventDefault();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === firstItem || document.activeElement === panel)) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      openDialogs -= 1;
      if (openDialogs === 0) {
        if (appRoot) appRoot.inert = false;
        document.body.style.overflow = savedOverflow;
      }
      // Hand focus back to what opened the dialog
      if (opener && opener !== document.body && document.contains(opener)) opener.focus();
    };
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-dark/60 p-4 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (dismissOnBackdrop && event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`flex max-h-[92dvh] w-full ${SIZES[size] || SIZES.md} flex-col rounded-3xl border border-line bg-white shadow-[var(--shadow-modal)] outline-none`}
      >
        <header className="flex items-start gap-3 border-b border-line px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
          {icon && (
            <div className="shrink-0 rounded-xl bg-brand-tint p-2 text-brand-strong" aria-hidden="true">
              {icon}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="m-0 font-serif text-[length:var(--fs-h2)] font-bold leading-tight text-ink">
              {title}
            </h2>
            {subtitle && <p className="m-0 mt-1 text-[length:var(--fs-caption)] text-ink-soft">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="btn btn-ghost btn-icon btn-sm -mr-2 -mt-1">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div data-modal-body className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {children}
        </div>

        {footer && (
          <footer className="flex flex-col-reverse gap-3 rounded-b-3xl border-t border-line bg-cream/60 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body
  );
};

export default Modal;
