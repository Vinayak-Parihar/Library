import React from "react";
import { C } from "../../constants/theme";

// The small number-and-label chips at the top of a list page.
//   items: [{ label, value, tone }]   tone: neutral | brand | success | danger | muted | dark
// Older call sites pass a colour instead of a tone; it is mapped to the nearest tone here.
const TONES = {
  neutral: { box: "bg-white border-line", value: "text-ink", label: "text-ink-soft" },
  brand: { box: "bg-brand-tint border-orange-200", value: "text-brand-strong", label: "text-ink-soft" },
  success: { box: "bg-success-tint border-green-200", value: "text-success", label: "text-ink-soft" },
  danger: { box: "bg-danger-tint border-red-200", value: "text-danger", label: "text-ink-soft" },
  muted: { box: "bg-cream-deep border-line", value: "text-ink-strong", label: "text-ink-soft" },
  dark: { box: "bg-dark border-dark", value: "text-white", label: "text-white/75" },
};

const toneFromColour = ({ tone, color, bg, light }) => {
  if (tone) return tone;
  if (light || bg === C.dark) return "dark";
  if (color === C.orangeText) return "brand";
  if (color === C.success) return "success";
  if (color === C.red || color === C.dangerBright) return "danger";
  if (color === C.textMuted || bg === C.bgDeep) return "muted";
  return "neutral";
};

const StatChips = ({ items }) => (
  <>
    {items.map((item) => {
      const t = TONES[toneFromColour(item)];
      return (
        <div key={item.label} className={`flex items-center gap-2.5 rounded-xl border-[1.5px] px-3.5 py-2 shadow-sm ${t.box}`}>
          <span className={`font-serif text-base font-bold leading-none ${t.value}`}>{item.value}</span>
          <span className={`text-[length:var(--fs-label)] font-semibold uppercase tracking-[0.14em] ${t.label}`}>{item.label}</span>
        </div>
      );
    })}
  </>
);

export default StatChips;
