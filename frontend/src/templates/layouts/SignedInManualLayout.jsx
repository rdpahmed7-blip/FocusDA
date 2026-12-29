import { LoadingState } from "../../components/ui/PageState.jsx";
import { AuthProvider, useAuth } from "../../state/auth.jsx";
import { AccountLayout } from "./AccountLayout.jsx";
import { PublicLayout } from "./PublicLayout.jsx";

function ManualFrame() {
  const { session, me, loading } = useAuth();
  if (loading) return <LoadingState />;
  return session && me?.profile.status === "active" ? <AccountLayout /> : <PublicLayout />;
}

export function SignedInManualLayout() {
  return (
    <AuthProvider>
      <ManualFrame />
    </AuthProvider>
  );
}
