// Lists kept in this browser, and pages that redraw when such a list changes,
// here or in another tab.
import { useEffect, useState } from "react";

/** Where lists are kept, or null. A browser that forbids it throws at the mere mention. */
export function browserStorage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** One per list: `tell` after writing it, `listen` to hear about it. */
export function storedChanges(key) {
  const listeners = new Set();
  return {
    tell: () => listeners.forEach(listener => listener()),
    listen(listener) {
      // Another tab. The key is null when everything was cleared.
      const elsewhere = event => { if (event.key === key || event.key === null) listener(); };
      listeners.add(listener);
      window.addEventListener("storage", elsewhere);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", elsewhere);
      };
    },
  };
}

/** What `load` returns, read again after every change. */
export function useStored(load, onChange) {
  const [value, setValue] = useState(() => load());
  useEffect(() => onChange(() => setValue(load())), [load, onChange]);
  return value;
}
