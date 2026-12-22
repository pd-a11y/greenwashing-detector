// "Paste a claim": who said it, and what they said.
import { TEXT_LIMIT, thousands, tidyName } from "../../lib/limits.js";
import { setDraft, useDrafts } from "./drafts.js";
import { CompanyField, TextField, useRequired, WhereTextGoes } from "./Field.jsx";

/** @param onCheck called with the name and what to check */
export function ClaimForm({ onCheck }) {
  const { company, text } = useDrafts();
  const { isMissing, complete } = useRequired({ company, claim: text });
  const claim = text.trim();

  function submit(event) {
    event.preventDefault();
    if (complete()) onCheck(tidyName(company), { type: "claim", text: claim, length: claim.length });
  }

  return (
    <form className="check-form" onSubmit={submit} noValidate>
      <CompanyField
        id="company"
        label="Which company said this?"
        value={company}
        onText={value => setDraft({ company: value })}
        isMissing={isMissing("company")}
      />
      <TextField
        id="claim"
        label="What did they say?"
        lines={8}
        value={text}
        onText={value => setDraft({ text: value })}
        error={isMissing("claim") && "Paste the text you want to check."}
        hint={claim.length > TEXT_LIMIT && `Only the first ${thousands(TEXT_LIMIT)} characters will be read.`}
      />
      <WhereTextGoes />
      <button className="btn" type="submit">Check this claim</button>
    </form>
  );
}
