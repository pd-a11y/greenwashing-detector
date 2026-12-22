// The table of sources. The whole row opens the source panel.
import { inWords, numbered } from "../../lib/lists.js";
import { PARTS } from "../../lib/parts.js";
import { SourceLink } from "./SourceLinks.jsx";

/** "Findings 1 and 4", "Critical news", or null when nothing is stored. */
export function usedIn(source) {
  const findings = source.uses.filter(use => use.finding).map(use => use.finding);
  if (findings.length) return numbered("Finding", findings);
  const parts = source.uses.filter(use => use.part)
    .map(use => PARTS.find(part => part.key === use.part)?.name).filter(Boolean);
  return parts.length ? inWords(parts) : null;
}

export function Sources({ report }) {
  if (report.sources.length === 0) return null;
  const used = report.sources.some(source => usedIn(source));
  return (
    <div className={`sources${used ? "" : " no-use"}`}>
      <div className="s-row s-head" aria-hidden="true">
        <span className="s-n" /><span>Title</span><span>Who says it</span><span>Date</span>
        {used && <span>Used in</span>}
      </div>
      <ol role="list">
        {report.sources.map(source => (
          <li key={source.n}>
            <SourceLink report={report} n={source.n} className="s-row">
              <span className="s-n"><span className="vh">Source </span>{source.n}</span>
              <span className="s-title">{source.title}</span>
              <span className="s-who">
                <span className="vh">Who says it: </span>{source.who || "Not stated"}
              </span>
              <span className="s-date"><span className="vh">Date: </span>{source.date || "No date"}</span>
              {used && (
                <span className="s-use"><span className="k">Used in </span>{usedIn(source)}</span>
              )}
            </SourceLink>
          </li>
        ))}
      </ol>
    </div>
  );
}
