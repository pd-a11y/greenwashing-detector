import { Link } from "../router.jsx";
import { Page } from "../components/Shell.jsx";
import { StateMessage } from "../components/StateMessage.jsx";
import { useTitle } from "../lib/useTitle.js";

export function NotFoundPage() {
  useTitle("Page not found | Greenwashing Detector");
  return (
    <Page>
      <section className="page-head wrap">
        <StateMessage
          as="h1"
          title="There is no page at this address."
          action={<Link className="btn" to="/">Go to the home page</Link>}
          other={<Link className="tap" to="/reports">See the reports</Link>}
        />
      </section>
    </Page>
  );
}
