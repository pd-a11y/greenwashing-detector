// router.jsx: addresses, Back, reload and shared links, without a library.
//
// The address bar is the only state. Every page reads it with useLocation(),
// and changes it with <Link> or navigate(). Scroll positions are kept per
// history entry, so Back returns to the place you left.
import { useSyncExternalStore } from "react";

const inBrowser = typeof window !== "undefined";
const SCROLL_KEY = "gc.scroll";
const listeners = new Set();

const newKey = () => Math.random().toString(36).slice(2, 10);
const clean = path => path.replace(/\/+$/, "") || "/";

function read(how, previous) {
  const { pathname, search, hash } = window.location;
  const path = clean(pathname);
  // A new hash, or a replaced query, is still the same page: no scroll to the
  // top and no focus change.
  const samePage = previous && previous.path === path &&
    (previous.search === search || how === "replace");
  return {
    path, search, hash, how,
    state: window.history.state || {},
    turn: previous ? previous.turn + (samePage ? 0 : 1) : 0,
  };
}

let location = { path: "/", search: "", hash: "", how: "load", state: {}, turn: 0 };

function loadScroll() {
  try { return JSON.parse(sessionStorage.getItem(SCROLL_KEY)) || {}; } catch { return {}; }
}
function rememberScroll() {
  const key = location.state.key;
  if (!key) return;
  try {
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ ...loadScroll(), [key]: window.scrollY }));
  } catch { /* private mode: Back still works, it just starts at the top */ }
}

function update(how) {
  location = read(how, location);
  listeners.forEach(listener => listener());
}

if (inBrowser) {
  window.history.scrollRestoration = "manual";
  if (!window.history.state?.key) {
    window.history.replaceState({ ...window.history.state, key: newKey() }, "");
  }
  location = read("load");
  window.addEventListener("popstate", () => { rememberScroll(); update("pop"); });
  window.addEventListener("pagehide", rememberScroll);
}

const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => location;

export function useLocation() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Go to an address in this site. `state` travels with the history entry. */
export function navigate(to, { replace = false, state = {} } = {}) {
  rememberScroll();
  const key = replace ? location.state.key : newKey();
  window.history[replace ? "replaceState" : "pushState"]({ ...state, key }, "", to);
  update(replace ? "replace" : "push");
}

/** Where a page that has just been drawn should be scrolled to. */
export function savedScroll({ how, state }) {
  if (how !== "pop" && how !== "load") return 0;
  return loadScroll()[state.key] || 0;
}

export function Link({ to, replace, state, onClick, children, ...rest }) {
  function follow(event) {
    onClick?.(event);
    const elsewhere = event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || rest.target;
    if (event.defaultPrevented || elsewhere) return;
    event.preventDefault();
    navigate(to, { replace, state });
  }
  return <a href={to} onClick={follow} {...rest}>{children}</a>;
}
