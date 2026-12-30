import React from "react";

// The one loading spinner; screen readers hear the label
const Spinner = ({ label = "Loading…", className = "py-10" }) => (
  <div role="status" className={`flex justify-center ${className}`}>
    <span aria-hidden="true" className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-brand" />
    <span className="sr-only">{label}</span>
  </div>
);

export default Spinner;
