// A card beside a page's main content: title on the left, at most one button on the right
import React from "react";

const SideCard = ({ icon, title, action, children }) => {
  const Icon = icon;
  return (
    <div className="rounded-2xl bg-white border-[1.5px] border-line p-5">
      <div className="flex items-center justify-between gap-2 mb-4 min-h-9">
        <h2 className="m-0 flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] uppercase text-ink-soft">
          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {title}
        </h2>
        {action}
      </div>
      {children}
    </div>
  );
};

export default SideCard;
