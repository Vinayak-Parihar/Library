import React, { useId } from "react";
import { Search, X } from "lucide-react";

// One search field for every list. The label is for screen readers; the placeholder is for everyone else.
const SearchBox = ({ value, onChange, placeholder = "Search…", label, className = "", ...rest }) => {
  const id = useId();
  return (
    <div className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">
        {label || placeholder}
      </label>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="field-input pl-10 pr-11 [&::-webkit-search-cancel-button]:hidden"
        {...rest}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="btn btn-ghost btn-icon btn-sm absolute right-1 top-1/2 -translate-y-1/2"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export default SearchBox;
