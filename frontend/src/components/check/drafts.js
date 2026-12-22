// What someone has typed on the Check page, and the text of the PDF they
// chose. It stays until that check has a score: through a switch between the
// three ways to start, an error, Back, and a reload.
import { useSyncExternalStore } from "react";

const KEY = "gc.check.drafts";

/*
 * company  shared by "Company name" and "Which company said this?"
 * text     the pasted claim
 * pdf      null, or { name, company, text, length, pages, pagesRead }.
 *          `text` is null when it was too large to be kept through a reload.
 */
const EMPTY = { company: "", text: "", pdf: null };

let drafts;
const listeners = new Set();

function current() {
  if (!drafts) {
    try {
      drafts = { ...EMPTY, ...JSON.parse(sessionStorage.getItem(KEY)) };
    } catch {
      drafts = EMPTY;
    }
  }
  return drafts;
}

const store = value => sessionStorage.setItem(KEY, JSON.stringify(value));

export function setDraft(changes) {
  drafts = { ...current(), ...changes };
  try {
    store(drafts);
  } catch {
    try {
      store({ ...drafts, pdf: drafts.pdf && { ...drafts.pdf, text: null } });
    } catch {
      // No storage at all: the texts live as long as the tab isn't reloaded.
    }
  }
  listeners.forEach(listener => listener());
}

const USED = { company: { company: "" }, claim: { company: "", text: "" }, pdf: { pdf: null } };

/** After a check with a score: what it was started with goes, the rest stays. */
export const clearDraft = type => setDraft(USED[type]);

const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useDrafts = () => useSyncExternalStore(subscribe, current, current);
