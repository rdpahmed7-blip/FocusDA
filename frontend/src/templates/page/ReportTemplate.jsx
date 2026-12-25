export function ReportTemplate({ title, subtitle, summary, children }) {
  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
        </div>
      </div>
      {summary ? <div className="surface-card">{summary}</div> : null}
      {children}
    </section>
  );
}
