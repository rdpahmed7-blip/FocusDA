import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { ErrorState, LoadingState } from "../../components/ui/PageState.jsx";
import { AppPage } from "./AppPage.jsx";

/** Page that waits for `source` (from useLoad); `children` receives the loaded data. */
export function LoadedPage({ source, table, children, ...page }) {
  const { data, error, reload } = source;
  return (
    <AppPage {...page}>
      {data ? (
        <>
          <ErrorBanner error={error} />
          {children(data)}
        </>
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <LoadingState table={table} onRetry={reload} />
      )}
    </AppPage>
  );
}
