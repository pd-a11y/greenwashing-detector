// The two lists that decide which reports are compared.
import { useId } from "react";

const Options = ({ options }) =>
  options.map(({ id, label }) => <option value={id} key={id}>{label}</option>);

/** `missing` is what the field says when the report in the address is in no list. */
function PickSide({ label, value, missing, groups, onChange }) {
  const id = useId();
  const listed = groups.some(({ options }) => options.some(option => option.id === value));
  return (
    <div className="vs-pick">
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="field">
        <select id={id} value={value} onChange={event => onChange(event.target.value)}>
          {!listed && <option value={value} disabled>{missing}</option>}
          {groups.length === 1
            ? <Options options={groups[0].options} />
            : groups.map(({ name, options }) => (
              <optgroup label={name} key={name}><Options options={options} /></optgroup>
            ))}
        </select>
      </div>
    </div>
  );
}

/**
 * @param ids      left and right, as they stand on the page
 * @param missing  a text for each side, see PickSide
 * @param groups   { name, options: [{ id, label }] }, only the ones with options
 * @param onChange gets the two new ids
 */
export function PickSides({ ids, missing, groups, onChange }) {
  return (
    <div className="vs-picks wrap">
      {["First company", "Second company"].map((label, index) => (
        <PickSide
          key={label}
          label={label}
          value={ids[index]}
          missing={missing[index]}
          groups={groups}
          onChange={id => onChange(ids.map((other, at) => (at === index ? id : other)))}
        />
      ))}
    </div>
  );
}
