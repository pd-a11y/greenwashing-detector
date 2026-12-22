// The fields of the three forms. An error stands next to its field and stays
// until the field is filled in.
import { useState } from "react";
import { flushSync } from "react-dom";
import { PUBLIC_SERVER } from "../../config.js";

/**
 * For a form in which nothing may stay empty.
 * @param values { [id of the field]: its text }
 * @returns isMissing(id)  whether the field shows its error
 *          complete()     true, or false after taking the reader to the first gap
 */
export function useRequired(values) {
  const [tried, setTried] = useState(false);
  const isBlank = id => values[id].trim() === "";
  return {
    isMissing: id => tried && isBlank(id),
    complete() {
      const first = Object.keys(values).find(isBlank);
      if (!first) return true;
      // Draw the error before moving the focus, so it is read out with the field.
      flushSync(() => setTried(true));
      document.getElementById(first).focus();
      return false;
    },
  };
}

/** @param lines how many lines the field shows; one line without it */
export function TextField({ id, label, lines, error, hint, onText, children, ...rest }) {
  const Control = lines ? "textarea" : "input";
  const about = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ");
  return (
    <div className="check-field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="field">
        <Control
          id={id}
          name={id}
          rows={lines}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={about || undefined}
          onChange={event => onText(event.target.value)}
          {...rest}
        />
        {children}
      </div>
      {error && <p className="field-error" id={`${id}-error`} role="alert">{error}</p>}
      {hint && <p className="check-hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}

export const CompanyField = ({ isMissing, ...rest }) => (
  <TextField maxLength={120} spellCheck={false} error={isMissing && "Enter a company name."} {...rest} />
);

/** The name as it is sent and shown. */
export const tidyName = name => name.trim().replace(/\s+/g, " ");

export const WhereTextGoes = () => (
  <p className="check-privacy">
    Your text is sent to a language model run by Google, Groq or Anthropic, so leave out anything
    confidential.{" "}
    {PUBLIC_SERVER
      ? "The finished report is saved in this browser. On the server, only someone with its address can open it."
      : "The finished report is kept on the server, where other people who use this server can see it."}
  </p>
);
