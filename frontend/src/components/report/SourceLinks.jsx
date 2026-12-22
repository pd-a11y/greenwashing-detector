// Links to the sources of a report. In a report, following one opens the
// source panel and the address becomes /reports/bp#source-2, so a source can
// be shared. On other pages the same link leads to that address.
import { createContext, useContext } from "react";
import { Link, useLocation } from "../../router.jsx";

/** { current: number | null, open: (n, element, findingNumber) => void | null } */
export const SourceContext = createContext({ current: null, open: null });

export function SourceLink({ report, n, finding = null, className, children }) {
  const { current, open } = useContext(SourceContext);
  const { path, search } = useLocation();

  if (!open) {
    return (
      <Link className={className} to={`${report.path}#source-${n}`} state={{ from: `${path}${search}`, finding }}>
        {children}
      </Link>
    );
  }
  function follow(event) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(n, event.currentTarget, finding);
  }
  return (
    <a
      className={className}
      href={`#source-${n}`}
      aria-current={current === n ? "true" : undefined}
      onClick={follow}
    >
      {children}
    </a>
  );
}

/** The numbered links under a claim, a record or a reason. */
export function SourceLinks({ report, numbers, finding }) {
  if (!numbers?.length) return null;
  return (
    <ul className="srcs" role="list">
      {numbers.map(n => (
        <li key={n}>
          <SourceLink report={report} n={n} finding={finding}>
            <span className="n"><span className="vh">Source </span>{n}</span>
            <span className="t">{report.sources[n - 1].short}</span>
          </SourceLink>
        </li>
      ))}
    </ul>
  );
}
