// Laws and standards, each in one sentence: what it asks for, then its name.
// The name leads to the official text, in a tab of its own, so the page with
// the report stays.
import { upperFirst } from "../lib/lists.js";

/** @param start the words before what the rule asks for, such as "A rule on this" */
export const Rule = ({ rule: { name, href, asks }, start }) => (
  <>
    {start ? <><b>{start}</b> {asks}</> : upperFirst(asks)}{": "}
    <a href={href} target="_blank" rel="noopener noreferrer">{name}<span className="vh"> (new tab)</span></a>.
  </>
);

/** Where the rules in these rows come from, each family once. */
export const familiesIn = rows => [...new Set(rows.flatMap(({ rules }) => rules.map(rule => rule.family)))];

/**
 * The list of rules, and who has to follow them in the last row.
 * @param rows see partRows and findingRows in lib/rules.js
 */
export function RuleRows({ rows }) {
  return (
    <ul className="rows" role="list">
      {rows.map(({ head, href, rules, none }) => (
        <li className="row" key={head}>
          <h4>{href ? <a href={href}>{head}</a> : head}</h4>
          <div className="rules">
            {rules.map(rule => <p key={rule.id}><Rule rule={rule} /></p>)}
            {none && <p>{none}</p>}
          </div>
        </li>
      ))}
      <li className="row">
        <h4>Who has to follow them</h4>
        <div className="rules">
          {familiesIn(rows).map(({ name, says }) => <p key={name}><b>{name}</b>{says}</p>)}
        </div>
      </li>
    </ul>
  );
}
