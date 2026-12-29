import { ErrorState } from "../components/ui/PageState.jsx";

export function LoadError() {
  return (
    <main className="auth-container">
      <ErrorState onRetry={() => window.location.reload()} />
    </main>
  );
}
