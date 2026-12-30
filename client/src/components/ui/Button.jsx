import React from "react";

// The one button. Looks live in src/index.css (.btn, .btn-primary ...).
//   variant: primary (default) | secondary | outline | ghost | danger
//   size:    sm | md (default) | lg
//   loading: shows a spinner, ignores clicks, and tells screen readers it is busy
const Button = React.forwardRef(function Button(
  { variant = "primary", size, block, iconOnly, loading, icon: Icon, className = "", type = "button", onClick, children, ...rest },
  ref
) {
  const classes = ["btn", `btn-${variant}`, size && size !== "md" && `btn-${size}`, block && "btn-block", iconOnly && "btn-icon", className]
    .filter(Boolean)
    .join(" ");

  const handleClick = (event) => {
    if (loading) {
      event.preventDefault(); // also stops a second form submit
      return;
    }
    onClick?.(event);
  };

  return (
    <button ref={ref} type={type} className={classes} aria-busy={loading || undefined} onClick={handleClick} {...rest}>
      {Icon && !loading && <Icon size={16} aria-hidden="true" />}
      {children}
    </button>
  );
});

export default Button;
