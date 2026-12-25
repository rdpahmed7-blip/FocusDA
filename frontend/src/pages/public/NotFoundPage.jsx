import { Link } from "react-router-dom";
import { PageTemplate } from "../../templates/page/PageTemplate.jsx";

export function NotFoundPage() {
  return (
    <PageTemplate title="Page not found." actions={<Link to="/">Go home</Link>} />
  );
}
