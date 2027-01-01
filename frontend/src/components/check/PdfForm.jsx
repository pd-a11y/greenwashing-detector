// "Upload a PDF": choose a file, and confirm what was read in it. The
// file is read here in the browser; only its text is sent, and only after that.
import { useEffect, useRef, useState } from "react";
import { TEXT_LIMIT, thousands, tidyName } from "../../lib/limits.js";
import { companyFromFileName, firstLines, readPdf } from "../../lib/pdfText.js";
import { setDraft, useDrafts } from "./drafts.js";
import { CompanyField, useRequired, WhereTextGoes } from "./Field.jsx";

const PROBLEMS = {
  unreadable: "We couldn’t read any text in this PDF. It may be a scan, or locked.",
  no_reader: "The part of this site that reads PDFs could not be loaded. Reload the page to try again.",
};

const isPart = ({ pages, pagesRead, length }) => pagesRead < pages || length > TEXT_LIMIT;

const whatWasRead = ({ pages, pagesRead }) => (pagesRead < pages
  ? `about ${pagesRead} of its ${thousands(pages)} pages`
  : `its first ${thousands(TEXT_LIMIT)} characters`);

/** What was read, for someone to look at before it is sent. */
function Confirm({ pdf, isNew, onCheck, another }) {
  const { isMissing, complete } = useRequired({ company: pdf.company });
  const heading = useRef(null);
  useEffect(() => { if (isNew) heading.current.focus({ preventScroll: true }); }, [isNew]);

  function submit(event) {
    event.preventDefault();
    if (!complete()) return;
    const { text, length, pages, pagesRead } = pdf;
    onCheck(tidyName(pdf.company), { type: "pdf", text, length, pages, pagesRead });
  }

  return (
    <form className="check-form" onSubmit={submit} noValidate>
      <div className="check-file">
        <h2 tabIndex={-1} ref={heading}>{pdf.name}</h2>
        <p>{pdf.pages === 1 ? "1 page" : `${thousands(pdf.pages)} pages`}</p>
        <blockquote>{firstLines(pdf.text)}</blockquote>
      </div>
      {isPart(pdf) && (
        <p className="say">
          This file is longer than we can read. We read {whatWasRead(pdf)}, and the score covers only those.
        </p>
      )}
      <CompanyField
        id="company"
        label="Company name"
        value={pdf.company}
        onText={value => setDraft({ pdf: { ...pdf, company: value } })}
        isMissing={isMissing("company")}
      />
      <WhereTextGoes />
      <p className="acts">
        <button className="btn" type="submit">{isPart(pdf) ? "Check these pages" : "Check this report"}</button>
        {another}
      </p>
    </form>
  );
}

/** A big button that opens the browser's own dialog. A file can also be dropped on it. */
function PickFile({ onClick, onFile }) {
  const [isOver, setOver] = useState(false);

  function over(event) {
    event.preventDefault();   // or the browser would open the file itself
    setOver(true);
  }
  function drop(event) {
    event.preventDefault();
    setOver(false);
    const [dropped] = event.dataTransfer.files;
    if (dropped) onFile(dropped);
  }

  return (
    <button
      className={isOver ? "pick-file over" : "pick-file"}
      type="button"
      onClick={onClick}
      onDragOver={over}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <b>Choose a PDF</b> <span>or drop it here</span>
    </button>
  );
}

/**
 * @param onCheck called with the name and what to check
 * @param onPaste called when someone would rather paste the text
 */
export function PdfForm({ onCheck, onPaste }) {
  const { company, pdf } = useDrafts();
  const [file, setFile] = useState(null);   // { name, status }, since the page was opened
  const input = useRef(null);
  const latest = useRef(0);
  useEffect(() => () => { latest.current += 1; }, []);

  async function read(chosen) {
    latest.current += 1;
    const mine = latest.current;
    const { name } = chosen;
    setDraft({ pdf: null });
    setFile({ name, status: "reading" });
    const { status, ...found } = await readPdf(chosen);
    if (mine !== latest.current) return;
    setFile({ name, status });
    if (status === "read") setDraft({ pdf: { name, company: companyFromFileName(name) || company, ...found } });
  }

  function choose(event) {
    const [chosen] = event.target.files;
    if (chosen) read(chosen);
    event.target.value = "";   // or choosing the same file again would do nothing
  }

  const problem = PROBLEMS[file?.status];
  const ask = () => input.current.click();
  const another = (
    <button
      key="another"
      className="quiet-btn"
      type="button"
      aria-describedby={problem ? "pdf-problem" : undefined}
      onClick={ask}
    >
      Choose another file
    </button>
  );
  const isGone = pdf && pdf.text === null;

  return (
    <>
      <input type="file" accept="application/pdf,.pdf" hidden ref={input} onChange={choose} />
      {pdf && !isGone ? (
        <Confirm pdf={pdf} isNew={file !== null} onCheck={onCheck} another={another} />
      ) : (
        <div className="check-form">
          {file?.status === "reading" && <p className="say" role="status">Reading {file.name}…</p>}
          {isGone && <p className="say">Choose {pdf.name} again. Its text was too large to be kept.</p>}
          {problem && <p className="say" id="pdf-problem" role="alert">{problem}</p>}
          {file ? (
            <p className="acts">
              {problem && <button className="btn" type="button" onClick={onPaste}>Paste the text instead</button>}
              {another}
            </p>
          ) : <PickFile onClick={ask} onFile={read} />}
          <WhereTextGoes />
        </div>
      )}
    </>
  );
}
