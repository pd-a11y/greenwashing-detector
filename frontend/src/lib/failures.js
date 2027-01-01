// Why a check ended without a score, in words a visitor can use.
//
// The keys are the reasons the server sends (fail_reason), plus the ones the
// browser notices itself. Every entry says what happened and whether it says
// anything about the company. `next` is the step that can work:
//   "paste"  give us the text instead
//   "edit"   change what was given; for a PDF that is pasting the right passage
//   "again"  repeat the same check
//   "later"  nothing helps now, so look at a sample report meanwhile
import { PUBLIC_SERVER } from "../config.js";

const FAILURES = {
  scraping_not_found: {
    title: "No sustainability page found",
    text: company => `We searched and found no sustainability page for ${company}. That says nothing about the company itself.`,
    next: "paste",
  },
  // Repeating helps after a hiccup, but not when the search has no key. So
  // pasting the text comes first here too.
  search_failed: {
    title: "The search did not run",
    text: company => `We couldn’t run the search, so we don’t know whether ${company} has a sustainability page.`,
    next: "paste",
    alsoAgain: true,
  },
  scraping_blocked: {
    title: "The page doesn’t let us read it",
    text: company => `There is a page for ${company}, but it doesn’t let us read it. That says nothing about the company itself.`,
    next: "paste",
  },
  scraping_failed: {
    title: "The page could not be opened",
    text: company => `Something went wrong on our side while opening the page. ${company} was not scored.`,
    next: "paste",
    alsoAgain: true,
  },
  content_not_relevant: {
    title: "Nothing to score",
    text: company => `The page we found for ${company} says too little about the environment for us to score it. That says nothing about the company itself.`,
    next: "paste",
  },
  text_not_relevant: {
    title: "Nothing to score",
    text: () => "This text says too little about the environment for us to score it. Paste a longer part, with the sentences about emissions, materials, energy or labels.",
    next: "edit",
  },
  pdf_not_relevant: {
    title: "Nothing to score",
    text: () => "The pages we read say too little about the environment for us to score them. Paste the part about emissions, materials, energy or labels instead.",
    next: "edit",
  },
  analysis_failed: {
    title: "The check failed",
    text: () => "The AI gave no usable answer, so there is no score. We never show a guess instead.",
    next: "again",
  },
  not_found_on_server: {
    title: "The check got lost",
    text: company => `The service no longer knows this check, so there is no score for ${company}.`,
    next: "again",
  },
  unreachable: {
    title: "We couldn’t reach the service",
    text: company => (PUBLIC_SERVER
      ? `The service didn’t answer. It may still be waking up, so please try again in a minute. ${company} was not scored.`
      : `The service didn’t answer. ${company} was not scored.`),
    next: "again",
  },
  offline: {
    title: "You are offline",
    text: company => `Your device has no internet connection right now. ${company} was not scored.`,
    next: "again",
  },
  limit_reached: {
    title: "No more checks for now",
    text: company => `This site runs on free services that only allow so many checks, and the limit is reached. ${company} was not scored. Please come back in an hour or tomorrow.`,
    next: "later",
  },
  // The answers stopped in the middle, so the run may be fine.
  lost_contact: {
    title: "We couldn’t reach the service",
    text: company => `The service stopped answering before it had scored ${company}. It may still finish, so “Try again” asks for the same check.`,
    next: "again",
  },
  // Reloaded before the server had said what it calls the run.
  interrupted: {
    title: "The check was interrupted",
    text: company => (PUBLIC_SERVER
      ? `The page was reloaded before the service had answered. ${company} was not scored.`
      : `The page was reloaded before the service had answered. If it did start checking ${company}, the report will appear under Reports.`),
    next: "again",
  },
};

const GIVEN_TEXT = { claim: "text_not_relevant", pdf: "pdf_not_relevant" };

/**
 * @param reason    fail_reason from the server, or a key above
 * @param company   the name as it was typed
 * @param inputType "company" | "claim" | "pdf": what the person gave us
 * @returns { title, text, next, alsoAgain, details }
 */
export function explainFailure(reason, company, inputType = "company") {
  const known = (reason === "content_not_relevant" && GIVEN_TEXT[inputType]) || reason;
  const entry = Object.hasOwn(FAILURES, known ?? "") ? FAILURES[known] : null;
  if (entry) {
    return { ...entry, text: entry.text(company || "this company"), alsoAgain: Boolean(entry.alsoAgain), details: null };
  }
  // Anything else is an error text from the server. It goes under "Technical
  // details", never into the message itself.
  return {
    title: "The check failed",
    text: `Something went wrong on our side. ${company || "This company"} was not scored.`,
    next: "again",
    alsoAgain: false,
    details: reason ? String(reason) : null,
  };
}
