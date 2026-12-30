import { lazy, Suspense } from "react";
import { useLocation } from "react-router-dom";
import { AppLoading } from "../../components/ui/PageState.jsx";
import { site } from "../../content/site.js";
import { PublicLayout } from "./PublicLayout.jsx";

const SignedInManualLayout = lazy(async () => ({
  default: (await import("../../app/appScreens.js")).SignedInManualLayout,
}));

const STORED_SESSION = /^sb-.+-auth-token$/;

/** One layout for all public pages keeps the header in place between them. */
export function WebsiteLayout() {
  const { pathname } = useLocation();
  const isManual = pathname.replace(/\/$/, "") === site.manual.path;
  // Signed-in users keep their own navigation around the manual, but only a stored login
  // justifies loading the signed-in app for this public page.
  const mayBeSignedIn =
    isManual && Object.keys(localStorage).some((key) => STORED_SESSION.test(key));
  if (!mayBeSignedIn) return <PublicLayout />;
  return (
    <Suspense fallback={<AppLoading />}>
      <SignedInManualLayout />
    </Suspense>
  );
}
