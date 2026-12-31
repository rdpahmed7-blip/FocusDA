import { useState } from "react";
import { USER_ACTIONS, UserActionDialog } from "../components/admin/UserActionDialog.jsx";
import { useToast } from "../state/toasts.jsx";

/** Return a function that asks about an action on an account, and the dialog it opens. */
export function useAccountAction(reload) {
  const [asked, setAsked] = useState(null);
  const showToast = useToast();
  const close = () => setAsked(null);

  const finish = async (name) => {
    await reload();
    close();
    showToast(USER_ACTIONS[name].done);
  };

  const dialog = asked ? (
    <UserActionDialog user={asked.account} name={asked.name} onDone={finish} onClose={close} />
  ) : null;
  return [(name, account) => setAsked({ name, account }), dialog];
}
