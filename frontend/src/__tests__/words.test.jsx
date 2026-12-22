// Hard words are explained once, where a reader meets them first.
import { describe, it, expect } from "vitest";
import { explainOnce, newWords } from "../lib/words.js";

const words = texts => explainOnce(texts).map(notes => notes.map(note => note.word));

describe("explainOnce", () => {
  it("explains a word at the first text that has it, and not again", () => {
    expect(words(["It wants net zero.", "Net-zero by 2050, with fewer emissions.", "Emissions fell."]))
      .toEqual([["Net zero"], ["Emissions"], []]);
  });

  it("finds whole words only", () => {
    expect(words(["The magnet zero was set.", "It is neutral.", "Fiscally sound."])).toEqual([[], [], []]);
  });

  it("knows carbon neutral and climate neutral as one word", () => {
    expect(words(["Carbon neutral by 2025.", "A climate-neutral oil."])).toEqual([["Climate neutral"], []]);
  });
});

it("a text that opens on demand explains only what was not explained above it", () => {
  const found = text => newWords(text, "Emissions fell.").map(note => note.word);
  expect(found("Emissions fell again. Net zero is far away.")).toEqual(["Net zero"]);
  expect(found("Emissions fell again.")).toEqual([]);
  expect(found(null)).toEqual([]);
});
