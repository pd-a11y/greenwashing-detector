// router.jsx: addresses, Back, reload and shared links, without a library.
//
// The address bar is the only state. Every page reads it with useLocation(),
// and changes it with <Link> or navigate(). What is open on a page and how far
// it is scrolled is kept with its history entry, so Back shows it as you left it.
import { useSyncExternalStore } from "react";

const inBrowser = typeof window !== "undefined";
const SCROLL_KEY = "gc.scroll";
const OPEN_KEY = "gc.open";
const listeners = new Set();
const jumps = new Set();   // the keys of entries made by a link inside a page

const newKey = () => Math.random().toString(36).slice(2, 10);
const clean = path => path.replace(/\/+$/, "") || "/";

/** How many steps back in the history the page is that the reader came from. 0: it is not there. */
function stepsBack(how, samePage, previous) {
  if (how === "replace") return samePage ? previous.state.back : 0;
  if (samePage) return previous.state.back && previous.state.back + 1;
  return previous ? 1 : 0;
}

function read(how, previous) {
  const { pathname, search, hash } = window.location;
  const path = clean(pathname);
  // A new hash, or a replaced query, is still the same page: no scroll to the
  // top and no focus change.
  const samePage = Boolean(previous) && previous.path === path &&
    (previous.search === search || how === "replace");
  // For a plain link inside the page the browser makes an entry without a
  // state. The page is still the same, so it keeps where the reader came from.
  let state = window.history.state ?? { from: previous?.state.from };
  if (!state.page) {
    const { key = newKey() } = state;
    state = {
      ...state,
      key,
      page: samePage ? previous.state.page : key,   // the entry that the page was opened with
      back: stepsBack(how, samePage, previous),
    };
    window.history.replaceState(state, "");
  }
  return { path, search, hash, how, state, turn: previous ? previous.turn + (samePage ? 0 : 1) : 0 };
}

let location = { path: "/", search: "", hash: "", how: "load", state: {}, turn: 0 };

function stored(name) {
  try { return JSON.parse(sessionStorage.getItem(name)) || {}; } catch { return {}; }
}
function store(name, value) {
  try { sessionStorage.setItem(name, JSON.stringify(value)); } catch { /* storage is forbidden: a reload forgets it */ }
}

let scrolled = stored(SCROLL_KEY);   // how far down each entry was left: { "k3x9": 840 }
let opened = stored(OPEN_KEY);       // what is open on each page: { "k3x9": { sources: true } }

function rememberScroll() {
  scrolled = { ...scrolled, [location.state.key]: window.scrollY };
  store(SCROLL_KEY, scrolled);
}

function setOpen(id, isOpen) {
  const { page } = location.state;
  opened = { ...opened, [page]: { ...opened[page], [id]: isOpen } };
  store(OPEN_KEY, opened);
}

/** An address that ends in the id of something, such as #sources, opens it. */
function openNamed() {
  if (location.hash.length > 1) setOpen(location.hash.slice(1), true);
}

const tellAll = () => listeners.forEach(listener => listener());

function update(how) {
  location = read(how, location);
  if (how !== "pop") openNamed();
  tellAll();
}

if (inBrowser) {
  window.history.scrollRestoration = "manual";
  location = read("load");
  if (!opened[location.state.page]) openNamed();
  // The browser itself follows a plain link inside the page, such as
  // "Finding 4". Some browsers have moved already when they report it.
  window.addEventListener("click", event => {
    if (event.target.closest?.('a[href^="#"]')) rememberScroll();
  }, true);
  window.addEventListener("popstate", () => {
    const { state, turn } = location;
    const arrived = window.history.state;
    if (!arrived || arrived.key === state.key) {
      // A second click on the same link replaces its entry.
      update(window.location.hash === location.hash ? "replace" : "jump");
      jumps.add(location.state.key);
      return;
    }
    rememberScroll();
    update("pop");
    // Back from such a link returns to the line it is in.
    if (jumps.has(state.key) && turn === location.turn) scrollToPlace(location);
  });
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
  window.history[replace ? "replaceState" : "pushState"]({ ...state, key, page: null }, "", to);   // read() adds the rest
  update(replace ? "replace" : "push");
}

/** Scrolls a page that has just been drawn: to where it was left, to what its address names, or to the top. */
export function scrollToPlace({ how, state, hash }) {
  const saved = how === "pop" || how === "load" ? scrolled[state.key] : undefined;
  const named = saved === undefined && hash ? document.getElementById(hash.slice(1)) : null;
  if (named) named.scrollIntoView();
  else window.scrollTo(0, saved ?? 0);
}

/** Whether something on this page is open, and a function that opens or closes it. */
export function useOpen(id) {
  const { state: { page } } = useLocation();
  const all = useSyncExternalStore(subscribe, () => opened, () => opened);
  const isOpen = Boolean(all[page]?.[id]);
  return [isOpen, () => { setOpen(id, !isOpen); tellAll(); }];
}

/** @param back how many steps back in the history `to` is, when it is there. Going back shows it as it was left. */
export function Link({ to, replace, state, back, onClick, children, ...rest }) {
  function follow(event) {
    onClick?.(event);
    const elsewhere = event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || rest.target;
    if (event.defaultPrevented || elsewhere) return;
    event.preventDefault();
    if (!back) navigate(to, { replace, state });
    else if (event.detail < 2) window.history.go(-back);   // once, also for a double click
  }
  return <a href={to} onClick={follow} {...rest}>{children}</a>;
}
