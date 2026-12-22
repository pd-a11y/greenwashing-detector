// The small black notice at the bottom of the screen: "Citation copied."
// notice("Report deleted.", { label: "Undo", run: restore }) adds one action.

const listeners = new Set();
let count = 0;

export function notice(text, action = null) {
  const item = { id: ++count, text, action };
  listeners.forEach(listener => listener(item));
}

export function onNotice(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
