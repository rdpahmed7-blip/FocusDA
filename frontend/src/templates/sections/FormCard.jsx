/** C8: white card for one form or one message; `secure` marks the steps of an admin log in. */
export function FormCard({ title, icon, wide = false, secure = false, headingLevel: Heading = "h1", children }) {
  return (
    <section
      className={`form-card ${wide ? "form-card-wide" : ""} ${secure ? "form-card-secure" : ""}`}
    >
      {icon}
      <Heading className="form-card-title">{title}</Heading>
      {children}
    </section>
  );
}
