// The three ways to start, as tabs over the form.
import { Link } from "../../router.jsx";
import { wayAddress, WAYS } from "./ways.js";

/** @param page the page this is on, "/" or "/check" */
export function Ways({ page, way }) {
  return (
    <nav className="ways" aria-label="Ways to start">
      <ul role="list">
        {WAYS.map(({ type, label }) => (
          <li key={type}>
            <Link to={wayAddress(page, type)} replace aria-current={type === way.type ? "page" : undefined}>{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
