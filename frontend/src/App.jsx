// The address decides which page is shown. Nothing else is kept up here.
import { Component, useEffect, useLayoutEffect } from "react";
import { savedScroll, useLocation } from "./router.jsx";
import { LIVE_CHECKS } from "./config.js";
import { focusHeading } from "./lib/focusHeading.js";
import { RunLine } from "./components/check/RunLine.jsx";
import { Notice, Page, SkipLink } from "./components/Shell.jsx";
import { StateMessage } from "./components/StateMessage.jsx";
import { HomePage } from "./pages/HomePage.jsx";
import { ReportsPage } from "./pages/ReportsPage.jsx";
import { ReportPage } from "./pages/ReportPage.jsx";
import { ComparePage } from "./pages/ComparePage.jsx";
import { HowItWorksPage } from "./pages/HowItWorksPage.jsx";
import { CheckPage } from "./pages/CheckPage.jsx";
import { NotFoundPage } from "./pages/NotFoundPage.jsx";

const PAGES = {
  "/": HomePage,
  "/reports": ReportsPage,
  "/compare": ComparePage,
  "/how-it-works": HowItWorksPage,
  "/check": CheckPage,
};

/** The id in /reports/{id}, or null. */
function reportId(path) {
  const match = /^\/reports\/([^/]+)$/.exec(path);
  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch { return null; }
}

function CurrentPage({ path }) {
  const Known = Object.hasOwn(PAGES, path) ? PAGES[path] : null;
  if (Known) return <Known />;
  const id = reportId(path);
  return id ? <ReportPage id={id} key={id} /> : <NotFoundPage />;
}

/** A page that breaks says so, instead of leaving the screen white. */
class CatchErrors extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(previous) {
    if (previous.turn !== this.props.turn && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Page>
        <section className="page-head wrap">
          <StateMessage
            as="h1"
            title="This page could not be shown."
            action={<button className="btn" type="button" onClick={() => window.location.reload()}>Reload the page</button>}
            details={String(this.state.error?.message || this.state.error)}
          >
            <p>Something went wrong on our side. It says nothing about the company.</p>
          </StateMessage>
        </section>
      </Page>
    );
  }
}

export default function App() {
  const location = useLocation();
  const { path, turn } = location;

  // A new page starts at the top with focus on its heading. Back returns to
  // where the reader was.
  useLayoutEffect(() => {
    window.scrollTo(0, savedScroll(location));
    if (location.how !== "load") focusHeading();
    // Only when the page itself changes, not for every hash or state change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);

  // Fonts and pictures can move things after the first drawing.
  useEffect(() => {
    if (location.how !== "load") return undefined;
    let live = true;
    const wanted = savedScroll(location);
    document.fonts?.ready.then(() => { if (live && wanted) window.scrollTo(0, wanted); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <SkipLink />
      <CatchErrors turn={turn}>
        {LIVE_CHECKS && <RunLine />}
        <CurrentPage path={path} />
      </CatchErrors>
      <Notice />
    </>
  );
}
