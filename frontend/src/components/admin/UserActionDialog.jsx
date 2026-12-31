import { useState } from "react";
import { makeIdempotencyKey } from "../../api/client.js";
import { messages, plansConfig } from "../../content/site.js";
import { useApi } from "../../hooks/useApi.js";
import { ConfirmDialog } from "../ui/ConfirmDialog.jsx";
import { Field } from "../ui/Field.jsx";
import { Person } from "./Person.jsx";

const MAX_GRANT = plansConfig.limits.admin_token_grant_max;

/** What an admin can do with an account; `applies` says when it makes sense. */
export const USER_ACTIONS = {
  suspend: {
    label: "Suspend",
    copy: messages.dialogs.suspend,
    tone: "danger",
    done: "Account suspended.",
    applies: ({ status }) => status !== "suspended",
  },
  reactivate: {
    label: "Reactivate",
    copy: messages.dialogs.reactivate,
    done: "Account reactivated.",
    applies: ({ status }) => status === "suspended",
  },
  downgrade: {
    label: "Downgrade",
    copy: messages.dialogs.downgrade,
    done: "User moved to the Free plan.",
    applies: ({ plan }) => plan === "premium",
  },
  grant: {
    label: "Grant tokens",
    copy: {
      title: "Grant tokens to this user?",
      text: `Give up to ${MAX_GRANT} extra tokens.`,
      cancel: "Cancel",
      confirm: "Grant tokens",
    },
    done: "Tokens granted.",
    applies: ({ status }) => status !== "suspended",
  },
};

export function UserActionDialog({ user, name, onDone, onClose }) {
  const request = useApi();
  const { copy, tone } = USER_ACTIONS[name];
  const [grant, setGrant] = useState({ amount: "", reason: "" });
  // One key per open dialog: a second try after a lost answer must not grant twice.
  const [grantKey] = useState(() => makeIdempotencyKey("grant"));

  const confirm = async () => {
    if (name === "grant") {
      await request("/admin/tokens/grant", {
        method: "POST",
        headers: { "Idempotency-Key": grantKey },
        body: { user_id: user.id, amount: Number(grant.amount), reason: grant.reason },
      });
    } else {
      await request(`/admin/users/${user.id}/${name}`, { method: "POST" });
    }
    await onDone(name);
  };
  const field = (key) => ({
    required: true,
    value: grant[key],
    onChange: (event) => setGrant({ ...grant, [key]: event.target.value }),
  });

  return (
    <ConfirmDialog
      copy={copy}
      tone={tone}
      onConfirm={confirm}
      onClose={onClose}
    >
      <Person name={user.name} email={user.email} />
      {name === "grant" ? (
        <>
          <Field label="Tokens" type="number" min="1" max={MAX_GRANT} {...field("amount")} />
          <Field label="Reason (required)" maxLength={300} {...field("reason")} />
        </>
      ) : null}
    </ConfirmDialog>
  );
}
