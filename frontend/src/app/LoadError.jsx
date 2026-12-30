import { useRouteError } from "react-router-dom";
import { connectionError, pageError } from "../api/client.js";
import { ErrorState } from "../components/ui/PageState.jsx";

const reloadPage = () => window.location.reload();

/** Replaces a page that failed; the browser throws a TypeError when it cannot load a part. */
export function LoadError() {
  const failure = useRouteError();
  const isMissingPart = failure instanceof TypeError && /import|module/i.test(failure.message);
  return (
    <main>
      <ErrorState
        error={isMissingPart || !navigator.onLine ? connectionError() : pageError("SERVER_FAULT")}
        headingLevel="h1"
        onRetry={reloadPage}
      />
    </main>
  );
}
