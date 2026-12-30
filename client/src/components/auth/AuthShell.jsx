import React, { useId, useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import Brand from "../Brand";
import { COLLEGE_NAME } from "../../constants/college";

// Shared frame for the sign-in, forgot-password and reset-password pages:
// a photo panel with a short, true message on large screens, and the form centred on the right.
//   points: short factual lines about what the app does (no made-up statistics or quotes)
export const AuthShell = ({ eyebrow, headline, description, points = [], children }) => (
  <div className="flex min-h-screen">
    {/* Photo panel, large screens only */}
    <aside aria-label="About the library" className="relative hidden flex-col overflow-hidden bg-dark lg:flex lg:w-[52%]">
      <div
        className="absolute inset-0 bg-cover bg-center"
        // Self-hosted (public/images). If it cannot load, the dark panel colour shows instead
        style={{ backgroundImage: "url('/images/library-shelves.webp')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#0d0d0d]/92 via-[#1a0800]/82 to-[#0d0d0d]/75" />
      <div className="pointer-events-none absolute bottom-[-80px] left-[-80px] h-[500px] w-[500px] rounded-full bg-orange-600 opacity-[0.13] blur-[120px]" />
      <div className="relative flex h-full flex-col p-12">
        <Brand dark />
        <div className="flex flex-1 flex-col justify-center">
          <div className="mb-8 flex items-center gap-3">
            <div className="h-px w-8 bg-orange-500" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-orange-400">{eyebrow}</span>
          </div>
          <p className="mb-6 font-serif text-[length:var(--fs-display)] font-normal leading-[1.1] text-white">{headline}</p>
          <p className="max-w-sm text-[15px] leading-relaxed text-gray-300">{description}</p>
          {points.length > 0 && (
            <ul className="m-0 mt-8 max-w-sm list-none space-y-3 p-0">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-[14px] leading-snug text-gray-200">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-orange-400" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </aside>

    {/* Form panel */}
    <div className="flex flex-1 flex-col bg-cream">
      <header className="flex items-center gap-2 border-b border-line p-5 lg:hidden">
        <Brand size={40} />
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-sm">{children}</div>
      </main>

      <footer className="border-t border-line px-6 py-5 text-center">
        <p className="m-0 text-[11px] uppercase tracking-[0.1em] text-ink-soft">
          © {new Date().getFullYear()} {COLLEGE_NAME}
        </p>
      </footer>
    </div>
  </div>
);

// Title block shared by the three pages
export const AuthHeading = ({ title, children }) => (
  <div className="mb-8">
    <h1 className="m-0 mb-2 font-serif text-[length:var(--fs-auth)] font-normal leading-tight text-ink">{title}</h1>
    {children && <p className="m-0 text-[14px] leading-relaxed text-ink-soft">{children}</p>}
  </div>
);

// Labelled input with an icon on the left. reveal turns it into a password field with a show/hide button.
export const AuthField = ({ label, icon: Icon, reveal = false, className = "", ...props }) => {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden="true" />}
        <input
          id={id}
          className={`field-input ${Icon ? "pl-11" : ""} ${reveal ? "pr-12" : ""}`}
          {...props}
          type={reveal ? (shown ? "text" : "password") : props.type}
        />
        {reveal && (
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            aria-pressed={shown}
            className="btn btn-ghost btn-icon btn-sm absolute right-1 top-1/2 -translate-y-1/2"
          >
            {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
      </div>
    </div>
  );
};

export const authLink = "font-semibold text-brand-strong underline-offset-2 hover:underline";
