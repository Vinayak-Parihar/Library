import React from "react";
import { COLLEGE_LOGO, COLLEGE_NAME } from "../constants/college";

// The emblem on a white tile, so it reads on light and dark backgrounds
export const CollegeLogo = ({ size = 44 }) => (
  <img
    src={COLLEGE_LOGO}
    alt="College emblem"
    style={{ width: size, height: size, objectFit: "contain", background: "#fff", borderRadius: "var(--radius-sm)", padding: 2, flexShrink: 0 }}
  />
);

// Emblem with the complete college name
const Brand = ({ dark = false, size = 48 }) => (
  <div className="flex items-center gap-3">
    <CollegeLogo size={size} />
    <span className={`text-[14px] font-semibold leading-snug max-w-[260px] ${dark ? "text-white" : "text-gray-900"}`}>
      {COLLEGE_NAME}
    </span>
  </div>
);

export default Brand;
