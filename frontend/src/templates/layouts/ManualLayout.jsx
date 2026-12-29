import { lazy, Suspense } from "react";
import { LoadingState } from "../../components/ui/PageState.jsx";
import { PublicLayout } from "./PublicLayout.jsx";

const SignedInManualLayout = lazy(async () => ({
  default: (await import("../../app/appScreens.js")).SignedInManualLayout,
}));

const STORED_SESSION = /^sb-.+-auth-token$/;

/** The manual is public, but signed-in users keep their own navigation around it. */
export function ManualLayout() {
  // Only a stored login justifies loading the signed-in app for this public page.
  const mayBeSignedIn = Object.keys(localStorage).some((key) => STORED_SESSION.test(key));
  if (!mayBeSignedIn) return <PublicLayout />;
  return (
    <Suspense fallback={<LoadingState />}>
      <SignedInManualLayout />
    </Suspense>
  );
}
