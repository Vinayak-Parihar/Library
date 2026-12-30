import React from "react";

// Same top of every page: small section label, serif page title, one line of help, actions on the right.
// Eyebrow wording: "Admin" on admin pages and "Student" on student pages, so people always know which side they are on.
const PageHeader = ({ eyebrow = "Admin", title, subtitle, actions, className = "" }) => (
  <div className={`mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 ${className}`}>
    <div className="min-w-0">
      {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
      <h1 className="m-0 font-serif text-[length:var(--fs-h1)] font-bold leading-tight text-ink">{title}</h1>
      {subtitle && <p className="m-0 mt-1.5 max-w-2xl text-[length:var(--fs-small)] text-ink-soft">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export default PageHeader;
