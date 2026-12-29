import { site } from "../../content/site.js";

export function SkipLink() {
  return (
    <a className="skip-link" href="#content">
      {site.brand.skip_link}
    </a>
  );
}
