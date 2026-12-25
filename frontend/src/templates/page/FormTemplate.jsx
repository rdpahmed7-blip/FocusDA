export function FormTemplate({ title, subtitle, children }) {
  return (
    <section className="surface-card form-card">
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}
