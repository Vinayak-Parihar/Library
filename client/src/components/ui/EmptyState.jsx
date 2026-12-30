import React, { createElement } from "react";

// One empty state for the whole app: icon, clear heading, helpful sentence, optional action.
//   compact: smaller padding, for use inside a card next to other content
const EmptyState = ({ icon: Icon, title, description, action, compact = false, as: headingTag, className = "" }) => (
  <div className={`flex flex-col items-center justify-center text-center ${compact ? "px-4 py-8" : "px-6 py-14"} ${className}`}>
    {Icon && (
      <div
        className={`flex items-center justify-center rounded-xl bg-cream-deep text-ink-soft ${compact ? "mb-2.5 h-10 w-10" : "mb-3.5 h-12 w-12"}`}
        aria-hidden="true"
      >
        <Icon className={compact ? "h-4 w-4" : "h-5 w-5"} />
      </div>
    )}
    {createElement(headingTag || (compact ? "p" : "h2"), { className: "m-0 font-serif text-[length:var(--fs-h4)] font-bold text-ink" }, title)}
    {description && <p className="m-0 mt-1 max-w-sm text-[length:var(--fs-small)] text-ink-soft">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export default EmptyState;
