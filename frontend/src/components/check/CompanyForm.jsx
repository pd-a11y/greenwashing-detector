// "Company name" and "Check": on the Check page, and on Home.
import { wakeServer } from "../../api/client.js";
import { tidyName } from "../../lib/limits.js";
import { setDraft, useDrafts } from "./drafts.js";
import { CompanyField, useRequired } from "./Field.jsx";

/** @param onCheck called with the name */
export function CompanyForm({ onCheck }) {
  const { company } = useDrafts();
  const { isMissing, complete } = useRequired({ company });

  function submit(event) {
    event.preventDefault();
    if (complete()) onCheck(tidyName(company));
  }

  return (
    <form className="row-form" onSubmit={submit} onFocus={wakeServer} noValidate>
      <CompanyField
        id="company"
        label="Company name"
        placeholder="Company name, e.g. Shell"
        value={company}
        onText={value => setDraft({ company: value })}
        isMissing={isMissing("company")}
      >
        <button className="btn" type="submit">Check <span aria-hidden="true">→</span></button>
      </CompanyField>
    </form>
  );
}
