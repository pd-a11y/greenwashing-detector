// The rules that belong to each part, with a link to the official text.
import { PARTS } from "../../lib/parts.js";
import { RULES } from "../../lib/rules.js";

export function RelatedRules() {
  return (
    <section className="block wrap wide" id="rules">
      <div className="row row-head">
        <h2>Related rules</h2>
        <p className="say">
          For orientation, not legal advice. The score does not apply these rules. They show where a
          reviewer would look next.
        </p>
      </div>
      <ul className="rows" role="list">
        {PARTS.map(part => (
          <li className="row" key={part.key}>
            <h3>{part.name}</h3>
            <div className="rules">
              {RULES[part.key].map(rule => (
                <p key={rule.text}>{rule.href && <a href={rule.href}>{rule.name}</a>}{rule.text}</p>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
