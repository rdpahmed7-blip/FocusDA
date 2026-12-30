import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { homePath } from "../../app/destinations.js";
import { DrawnIcon } from "../../components/ui/DrawnIcon.jsx";
import { messages } from "../../content/site.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useAuth } from "../../state/auth.jsx";
import { FormCard } from "../../templates/sections/FormCard.jsx";
import { LoginForm } from "./LoginForm.jsx";

export function AdminLoginPage() {
  usePageMeta("Admin log in");
  const { session, me, signOut } = useAuth();

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  if (session && me?.profile.role === "admin") return <Navigate to={homePath(me)} replace />;

  // Other accounts get the same answer as a wrong password.
  const rejectOthers = async (profile) => {
    if (profile.profile.role === "admin") return "";
    await signOut();
    return messages.ui.login_invalid;
  };

  return (
    <FormCard title="Admin log in" icon={<DrawnIcon name="shield" />} secure>
      <LoginForm onSignedIn={rejectOthers} />
    </FormCard>
  );
}
