/** C8: white card for one form or one message. */
export function FormCard({ title, icon, wide = false, headingLevel: Heading = "h1", children }) {
  return (
    <section className={`form-card ${wide ? "form-card-wide" : ""}`}>
      {icon}
      <Heading className="form-card-title">{title}</Heading>
      {children}
    </section>
  );
}
