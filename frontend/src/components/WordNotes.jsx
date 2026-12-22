// "Net zero means that …": a hard word, explained right where it comes up.
export const WordNotes = ({ words }) => words.map(({ word, means }) => (
  <p className="word-note" key={word}><b>{word}</b>{means}</p>
));
