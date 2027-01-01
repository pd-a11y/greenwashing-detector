/**
 * One of the numbered parts of a report: a small label, a title, and a line
 * under both. `note` stands at the right end of the title.
 */
export function Section({ id, n, label, title, note, children }) {
  return (
    <section className="sec wrap" id={id} aria-labelledby={`${id}-title`}>
      <div className="sec-head">
        <div>
          <p className="label">§ {n} · {label}</p>
          <h2 id={`${id}-title`}>{title}</h2>
        </div>
        {note && <p className="sec-note">{note}</p>}
      </div>
      {children}
    </section>
  );
}
