// "Upload a report (PDF)": choose a file, and confirm what was read in it. The
// file is read here in the browser; only its text is sent, and only after that.
import { useEffect, useRef, useState } from "react";
import { TEXT_LIMIT, thousands } from "../../lib/limits.js";
import { companyFromFileName, firstLines, readPdf } from "../../lib/pdfText.js";
import { setDraft, useDrafts } from "./drafts.js";
import { CompanyField, tidyName, useRequired, WhereTextGoes } from "./Field.jsx";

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

  const picker = (label, look, problem) => (
    <button
      key="pick"
      className={look}
      type="button"
      aria-describedby={problem ? "pdf-problem" : undefined}
      onClick={() => input.current.click()}
    >
      {label}
    </button>
  );
  const problem = PROBLEMS[file?.status];
  const isGone = pdf && pdf.text === null;

  return (
    <>
      <input type="file" accept="application/pdf,.pdf" hidden ref={input} onChange={choose} />
      {pdf && !isGone ? (
        <Confirm pdf={pdf} isNew={file !== null} onCheck={onCheck} another={picker("Choose another file", "quiet-btn tap")} />
      ) : (
        <div className="check-form">
          {file?.status === "reading" && <p className="say" role="status">Reading {file.name}…</p>}
          {isGone && <p className="say">Choose {pdf.name} again. Its text was too large to be kept.</p>}
          {problem && <p className="say" id="pdf-problem" role="alert">{problem}</p>}
          <p className="acts">
            {problem && <button className="btn" type="button" onClick={onPaste}>Paste the text instead</button>}
            {file ? picker("Choose another file", "quiet-btn tap", problem) : picker("Choose a PDF", "btn")}
          </p>
          <WhereTextGoes />
        </div>
      )}
    </>
  );
}
