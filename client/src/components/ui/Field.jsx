import React, { createElement, useId } from "react";

// A form control with its label connected to it (so screen readers and taps on the label work),
// plus optional hint and error text. Pass as="select" or as="textarea" for those controls.
//   className       goes on the wrapper (for grid placement)
//   inputClassName  is added to the control itself
const Field = ({ label, as: controlTag = "input", hint, error, className = "", inputClassName = "", children, ...props }) => {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {createElement(
        controlTag,
        {
          id,
          className: `field-input ${inputClassName}`.trim(),
          "aria-invalid": error ? true : undefined,
          "aria-describedby": [hintId, errorId].filter(Boolean).join(" ") || undefined,
          ...props,
        },
        children
      )}
      {hint && <p id={hintId} className="field-hint">{hint}</p>}
      {error && <p id={errorId} role="alert" className="field-error">{error}</p>}
    </div>
  );
};

export default Field;
