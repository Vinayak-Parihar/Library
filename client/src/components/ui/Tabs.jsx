import React from "react";

// A row of filter buttons where exactly one is chosen (All / Active / Overdue ...).
//   items: [{ key, label, count?, tone? }]   tone "danger" colours the count when that item is chosen
//   variant: "segmented" (boxed, for two or three choices) | "pills" (separate buttons)
// Buttons announce which one is selected with aria-pressed; the group has an accessible name.
const Tabs = ({ items, value, onChange, label, variant = "pills", className = "" }) => (
  <div
    role="group"
    aria-label={label}
    className={`flex flex-wrap gap-2 ${variant === "segmented" ? "gap-1 rounded-xl border-[1.5px] border-line bg-cream-deep p-1" : ""} ${className}`}
  >
    {items.map((item) => {
      const active = value === item.key;
      const danger = item.tone === "danger";
      return (
        <button
          key={item.key}
          type="button"
          aria-pressed={active}
          onClick={() => onChange(item.key)}
          className={`inline-flex min-h-10 items-center gap-2 rounded-lg border-[1.5px] px-3.5 text-[length:var(--fs-small)] transition-colors max-md:min-h-11 ${
            active
              ? `font-semibold bg-white shadow-sm ${danger ? "border-red-200 text-danger" : "border-orange-200 text-ink"}`
              : `font-medium border-transparent text-ink-soft hover:text-ink ${variant === "pills" ? "hover:bg-cream-deep" : ""}`
          } ${variant === "pills" && !active ? "border-line bg-white" : ""}`}
        >
          {item.label}
          {item.count !== undefined && (
            <span
              className={`rounded-md px-2 py-0.5 text-[length:var(--fs-caption)] font-semibold ${
                active ? (danger ? "bg-danger text-white" : "bg-brand-strong text-white") : "bg-line text-ink-strong"
              }`}
            >
              {item.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

export default Tabs;
