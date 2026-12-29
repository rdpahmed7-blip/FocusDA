import { useEffect } from "react";
import { site } from "../content/site.js";

/** Set the browser title and description of the current page. */
export function usePageMeta(title, description) {
  useEffect(() => {
    document.title = `${title} | ${site.brand.name}`;
    if (description) {
      document.querySelector('meta[name="description"]').content = description;
    }
  }, [title, description]);
}
