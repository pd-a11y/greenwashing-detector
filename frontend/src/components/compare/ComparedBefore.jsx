// Earlier comparisons, to open again. They are kept in this browser.
import { Link } from "../../router.jsx";
import { compareAddress } from "../../lib/reportRows.js";

/** @param pairs { ids, label } of every pair but the one on screen */
export function ComparedBefore({ pairs, onClear }) {
  return (
    <section className="block wrap vs-before">
      <h2>Compared before</h2>
      <div className="body">
        <ul className="lines" role="list">
          {pairs.map(({ ids, label }) => (
            <li key={ids.join()}><Link to={compareAddress(...ids)}>{label}</Link></li>
          ))}
        </ul>
        <p><button className="quiet-btn" type="button" onClick={onClear}>Clear this list</button></p>
      </div>
    </section>
  );
}
