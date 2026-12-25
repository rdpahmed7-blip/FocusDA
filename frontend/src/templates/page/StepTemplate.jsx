export function StepTemplate({ stepLabel, title, subtitle, children }) {
  return (
    <section>
      {stepLabel ? <div className="step-bar">{stepLabel}</div> : null}
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
        </div>
      </div>
      <div className="surface-card">{children}</div>
    </section>
  );
}
