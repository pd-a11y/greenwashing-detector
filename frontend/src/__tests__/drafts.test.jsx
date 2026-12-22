// What was typed on the Check page, after a check has its score. The visitor may
// have gone on typing while it ran.
import { beforeEach, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { clearDraft, setDraft, useDrafts } from "../components/check/drafts.js";

const PDF = { name: "report.pdf", company: "Example Energy", text: "Net zero by 2045." };

function typed() {
  let drafts;
  renderToStaticMarkup(createElement(() => { drafts = useDrafts(); return null; }));
  return drafts;
}

beforeEach(() => setDraft({ company: " Example  Energy", text: "Net zero by 2045.", pdf: PDF }));

describe("clearDraft", () => {
  it("takes away what the check was started with, and nothing else", () => {
    clearDraft({ company: "Example Energy", input: { type: "company" } });
    expect(typed()).toEqual({ company: "", text: "Net zero by 2045.", pdf: PDF });
    clearDraft({ company: "Example Energy", input: { type: "pdf" } });
    expect(typed().pdf).toBeNull();
  });

  it("leaves another name alone", () => {
    clearDraft({ company: "Baltic Paper", input: { type: "claim" } });
    clearDraft({ company: "Baltic Paper", input: { type: "pdf" } });
    expect(typed()).toMatchObject({ company: " Example  Energy", text: "Net zero by 2045.", pdf: PDF });
  });
});
