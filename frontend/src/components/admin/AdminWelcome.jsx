import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../state/auth.jsx";
import { firstName } from "../../utils/format.js";
import { LogoMark } from "../ui/Logo.jsx";

const VISIBLE_MS = 2600;

/** Greeting over the first page after an admin log in; it fades out by itself or on a click. */
export function AdminWelcome() {
  const { name } = useAuth().me.profile;
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(Boolean(state?.welcome));

  const close = useCallback(() => {
    setOpen(false);
    // Without this, a reload would greet again.
    navigate(pathname, { replace: true, state: null });
  }, [navigate, pathname]);

  useEffect(() => {
    if (!open) return undefined;
    // A timer also ends the greeting when the browser plays no animations.
    const timer = setTimeout(close, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [open, close]);

  if (!open) return null;
  return (
    <div className="admin-welcome" role="status" onClick={close}>
      <LogoMark size={72} />
      <p className="admin-welcome-title">
        Welcome, <span className="goodbye-name">{firstName(name) || "Admin"}</span>.
      </p>
      <p>Let us see what is waiting for you today.</p>
    </div>
  );
}
