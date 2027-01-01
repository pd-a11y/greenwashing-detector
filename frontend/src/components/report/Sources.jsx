// The list of sources. The whole row opens the source panel.
import { inWords, numbered } from "../../lib/lists.js";
import { PARTS } from "../../lib/parts.js";
import { SourceLink } from "./SourceLinks.jsx";

/** "Findings 1 and 4", "Bad news", or null when nothing is stored. */
export function usedIn(source) {
  const findings = source.uses.filter(use => use.finding).map(use => use.finding);
  if (findings.length) return numbered("Finding", findings);
  const parts = source.uses.filter(use => use.part)
    .map(use => PARTS.find(part => part.key === use.part)?.name).filter(Boolean);
  return parts.length ? inWords(parts) : null;
}

/** How strong a source is, from 0 to 1. The panel shows how that was worked out. */
const Strength = ({ weight: { total } }) => (
  <span className="s-strength">
    <span className="s-bar" aria-hidden="true"><span style={{ width: `${Number(total) * 100}%` }} /></span>
    <span><b>{total}</b> strength</span>
  </span>
);

export function Sources({ report }) {
  return (
    <ol className="sources" role="list">
      {report.sources.map(source => {
        const use = usedIn(source);
        return (
          <li key={source.n}>
            <SourceLink report={report} n={source.n} className="s-row">
              <span className="s-n"><span className="vh">Source </span>{source.n}</span>
              <span className="s-what">
                <span className="s-title">{source.title}</span>
                <span className="s-meta">
                  <span><span className="vh">Who says it: </span>{source.who || "Not stated"}</span>{" "}
                  <span><span className="vh">Date: </span>{source.date || "No date"}</span>{" "}
                  {use && <span>{use}</span>}
                </span>
              </span>
              {source.weight && <Strength weight={source.weight} />}
            </SourceLink>
          </li>
        );
      })}
    </ol>
  );
}
