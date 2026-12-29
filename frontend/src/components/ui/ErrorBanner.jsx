import { Banner } from "./Banner.jsx";

/** Message and suggested fix of a failed request. */
export function ErrorBanner({ error }) {
  if (!error) return null;
  return (
    <Banner tone="error" fix={error.fix}>
      {error.message}
    </Banner>
  );
}
