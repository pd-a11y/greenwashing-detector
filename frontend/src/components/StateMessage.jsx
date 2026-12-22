// One pattern for everything that is not the normal page: a plain title, one
// sentence that says what happened and whether it says anything about the
// company, one main action, and technical details folded away.
export function StateMessage({ title, as: Heading = "h2", children, action, other, details, role }) {
  return (
    <div className="state" role={role}>
      <Heading className="state-title">{title}</Heading>
      {children && <div className="state-text">{children}</div>}
      {(action || other) && <p className="acts state-acts">{action}{other}</p>}
      {details && (
        <details className="state-details">
          <summary>Technical details</summary>
          <p>{details}</p>
        </details>
      )}
    </div>
  );
}
