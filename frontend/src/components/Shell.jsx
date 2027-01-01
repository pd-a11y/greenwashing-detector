// Header, footer, skip link and notice: what every page shares.
import { useEffect, useState } from "react";
import { Link, useLocation } from "../router.jsx";
import { OWNER, REPO_URL } from "../config.js";
import { onNotice } from "../notice.js";

const NAV = [
  { to: "/", label: "Search" },
  { to: "/reports", label: "Reports" },
  { to: "/compare", label: "Compare" },
  { to: "/how-it-works", label: "How it works" },
];

export function SkipLink() {
  function skip(event) {
    event.preventDefault();
    const main = document.getElementById("main");
    main?.focus();
    main?.scrollIntoView();
  }
  return <a className="skip" href="#main" onClick={skip}>Skip to content</a>;
}

/** An F, for fact, and a full stop. The icon of the site is the same drawing. */
const Mark = () => (
  <svg className="mark" viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
    <rect x="1" y="1" width="26" height="26" rx="5" />
    <path d="M9 18V10H19V13H13V14.5H17V17.5H13V18Z" />
    <circle cx="21" cy="20" r="2" />
  </svg>
);

export function SiteHeader() {
  const { path } = useLocation();
  return (
    <header className="top">
      <Link className="brand" to="/">
        <Mark />
        <span>
          <span className="brand-name">Greenwashing Detector</span>{" "}
          <span className="brand-what">ESG fact-checking</span>
        </span>
      </Link>
      <nav aria-label="Main">
        <ul role="list">
          {NAV.map(item => (
            <li key={item.to}>
              <Link to={item.to} aria-current={path === item.to ? "page" : undefined}><span>{item.label}</span></Link>
            </li>
          ))}
          <li><a href={REPO_URL}><span>GitHub</span></a></li>
        </ul>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="foot wrap">
      <p className="by">Built by {OWNER.name}{OWNER.role ? `, ${OWNER.role}` : ""}.</p>
      <ul className="foot-links" role="list">
        {OWNER.links.map(link => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}
      </ul>
      <p className="legal">
        A portfolio project, not affiliated with the companies shown. Automated screening to
        support a human review. Not legal advice.
      </p>
    </footer>
  );
}

const SHOWN_FOR = 5000;
const SHOWN_WITH_ACTION_FOR = 10000;

export function Notice() {
  const [item, setItem] = useState(null);

  useEffect(() => onNotice(setItem), []);
  useEffect(() => {
    if (!item) return undefined;
    const timer = setTimeout(() => setItem(null), item.action ? SHOWN_WITH_ACTION_FOR : SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [item]);

  // The live region has to be on the page before its text changes, or screen
  // readers stay silent. So the outer element is always there.
  return (
    <div role="status" aria-live="polite">
      {item && (
        <div className="notice" key={item.id}>
          {item.text}
          {item.action && (
            <button
              type="button"
              className="quiet-btn"
              onClick={() => { item.action.run(); setItem(null); }}
            >
              {item.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A page with the site header. Report brings its own bar instead.
 * @param name a class for a page that looks different, as Home does
 */
export function Page({ name, children }) {
  return (
    <div className={name ? `page ${name}` : "page"}>
      <SiteHeader />
      <main id="main" tabIndex={-1}>{children}</main>
      <SiteFooter />
    </div>
  );
}
