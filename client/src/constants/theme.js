// One source of truth for colours used in JavaScript (inline styles, charts, canvas).
// The same values exist as CSS variables in src/index.css (--color-*), which Tailwind
// turns into classes such as bg-cream, text-ink and border-line.
export const C = {
  // Surfaces
  bg: "#faf6f0",
  bgDeep: "#f5ede0",
  bgCard: "#ffffff",
  border: "#e8ddd0",
  dark: "#1a1612",

  // Text
  textPrimary: "#2d1f0e",
  textMuted: "#7a6650", // 5.1:1 on cream, safe for small text
  textFaint: "#7a6650",
  sectionLabel: "#7a6650",
  textStrong: "#6b563c", // for text on the deeper cream and tan chips

  // Brand orange
  orange: "#f97316", //    fills, icons and accents. Not for small text.
  orangeDeep: "#ea580c",
  orangeText: "#c2410c", // text and button fills that carry text (5.2:1 with white)
  orangeFaint: "rgba(249,115,22,0.08)",

  // Tints and hairlines
  brandTint: "#fff7ed",
  lineSoft: "#f0e6d8",
  inkMid: "#4a3728",
  success: "#15803d",
  successTint: "#f0fdf4",
  successLine: "#bbf7d0",
  dangerTint: "#fef2f2",
  dangerLine: "#fecaca",
  dangerBright: "#dc2626",
  info: "#6366f1",
  infoTint: "#eef2ff",

  // Status
  green: "#22c55e",
  red: "#b91c1c",
};

// A light tan for disabled fills and hover borders (not a text colour)
export const TAN = "#c4a882";
