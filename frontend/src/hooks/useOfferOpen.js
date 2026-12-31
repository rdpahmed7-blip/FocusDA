import { useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";

/**
 * Whether the launch offer has places left. The offer names its own limit, so it is shown until
 * the server says that it has ended; a sleeping server must not hide the price.
 */
export function useOfferOpen() {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    let wanted = true;
    apiRequest("/payments/offer")
      .then((status) => wanted && setOpen(status.open))
      .catch(() => null);
    return () => {
      wanted = false;
    };
  }, []);
  return open;
}
