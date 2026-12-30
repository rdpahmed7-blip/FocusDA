import { useEffect, useState } from "react";
import { messages } from "../../content/site.js";
import { useToast } from "../../state/toasts.jsx";
import { Icon } from "../ui/Icon.jsx";

/** Red bar under the top bar while the browser has no connection. */
export function ConnectionBanner() {
  const showToast = useToast();
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const lost = () => setOffline(true);
    const found = () => {
      setOffline(false);
      showToast(messages.toasts.back_online);
    };
    window.addEventListener("offline", lost);
    window.addEventListener("online", found);
    return () => {
      window.removeEventListener("offline", lost);
      window.removeEventListener("online", found);
    };
  }, [showToast]);

  if (!offline) return null;
  return (
    <p className="connection-banner" role="alert">
      <Icon name="alert" />
      {messages.ui.offline}
    </p>
  );
}
