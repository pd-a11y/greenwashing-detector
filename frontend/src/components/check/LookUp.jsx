// The first thing on Home: type the name of a company. The five samples open
// at once, and any other name starts a check. A site without live checks says
// so when it has no report, and the samples stand right below to choose from.
import { useEffect, useRef, useState } from "react";
import { wakeServer } from "../../api/client.js";
import { LIVE_CHECKS, SETUP_URL } from "../../config.js";
import { tidyName } from "../../lib/limits.js";
import { sampleByName, sampleLike } from "../../lib/samples.js";
import { Link, navigate } from "../../router.jsx";
import { CompanyForm } from "./CompanyForm.jsx";
import { setDraft, useDrafts } from "./drafts.js";

function NotHere({ company, from }) {
  // On a phone the keyboard would cover this answer and the five samples.
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) document.activeElement.blur();
  }, []);
  const meant = sampleLike(company);
  return (
    <div className="not-here">
      <p className="say" role="alert">
        We have no report on {company}. This demo has five companies.{" "}
        {meant
          ? <Link className="tap" to={meant.path} state={{ from }}>Did you mean {meant.company}?</Link>
          : "Pick one below."}
      </p>
      <p><a className="tap" href={SETUP_URL}>How to check any company yourself</a></p>
    </div>
  );
}

/** @param from the page this is on, so a report leads back to it */
export function LookUp({ from }) {
  const { company: typed } = useDrafts();
  const [unknown, setUnknown] = useState(null);
  useEffect(wakeServer, []);
  const isAnswered = unknown !== null && unknown === tidyName(typed);

  // A name that got its answer doesn't wait in the field for the next visit.
  const isDone = useRef(false);
  useEffect(() => { isDone.current = isAnswered; }, [isAnswered]);
  useEffect(() => () => { if (isDone.current) setDraft({ company: "" }); }, []);

  function check(company) {
    const sample = sampleByName(company);
    if (sample) {
      setDraft({ company: "" });
      navigate(sample.path, { state: { from } });
    } else if (LIVE_CHECKS) {
      navigate("/check", { state: { company, start: true } });
    } else {
      setUnknown(company);
    }
  }

  return (
    <div className="look-up">
      <CompanyForm onCheck={check} />
      {LIVE_CHECKS && (
        <p className="look-up-other">
          <Link className="tap" to="/check?with=claim">Paste a text instead</Link>
          <Link className="tap" to="/check?with=pdf">Upload a PDF instead</Link>
        </p>
      )}
      {isAnswered && <NotHere company={unknown} from={from} key={unknown} />}
    </div>
  );
}
