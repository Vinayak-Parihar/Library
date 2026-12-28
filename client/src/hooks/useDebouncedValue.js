// Every search box uses this, so a search runs once typing pauses, not on every letter
import { useEffect, useState } from "react";

const SEARCH_DELAY_MS = 400;

export default function useDebouncedValue(value) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    // Emptying the box shows everything again at once
    const timer = setTimeout(() => setDebounced(value), value ? SEARCH_DELAY_MS : 0);
    return () => clearTimeout(timer);
  }, [value]);

  return debounced;
}
