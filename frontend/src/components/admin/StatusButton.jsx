import { Button } from "../ui/Button.jsx";
import { USER_ACTIONS } from "./UserActionDialog.jsx";

/** Suspends an active account or reactivates a suspended one, after `onAction` asks. */
export function StatusButton({ account, onAction }) {
  const action = USER_ACTIONS.suspend.applies(account) ? "suspend" : "reactivate";
  const { label } = USER_ACTIONS[action];
  return (
    <Button
      variant="secondary"
      aria-label={`${label} ${account.name || account.email}`}
      onClick={() => onAction(action, account)}
    >
      {label}
    </Button>
  );
}
