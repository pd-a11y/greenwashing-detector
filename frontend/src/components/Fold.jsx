// A line that opens what stands below it. Its heading is always on the page,
// so a reader sees what there is without having to read all of it. An address
// that ends in the id of a fold opens it.
import { useOpen } from "../router.jsx";

export function Fold({ id, title, children }) {
  const [isOpen, toggle] = useOpen(id);
  return (
    <div className="fold" id={id}>
      <h3>
        <button type="button" aria-expanded={isOpen} aria-controls={`${id}-body`} onClick={toggle}>
          <span>{title}</span>
          <span className="fold-do" aria-hidden="true">{isOpen ? "Hide" : "Show"}</span>
        </button>
      </h3>
      <div className="fold-body" id={`${id}-body`} hidden={!isOpen}>{children}</div>
    </div>
  );
}
