import { useState } from "react";
import { plansConfig } from "../../content/site.js";
import { useApi } from "../../hooks/useApi.js";
import { ConfirmDialog } from "../ui/ConfirmDialog.jsx";
import { Field } from "../ui/Field.jsx";

const MAX_GRANT = plansConfig.limits.admin_token_grant_max;

/** What an admin can do with an account; `applies` says when it makes sense. */
export const USER_ACTIONS = {
  suspend: {
    label: "Suspend",
    title: "Suspend this user?",
    text: "They cannot use FocusDA until reactivated.",
    tone: "danger",
    done: "Account suspended.",
    applies: ({ status }) => status !== "suspended",
  },
  reactivate: {
    label: "Reactivate",
    title: "Reactivate this account?",
    done: "Account reactivated.",
    applies: ({ status }) => status === "suspended",
  },
  downgrade: {
    label: "Downgrade",
    title: "Move this user to the Free plan?",
    done: "User moved to the Free plan.",
    applies: ({ plan }) => plan === "premium",
  },
  grant: {
    label: "Grant tokens",
    title: "Grant tokens to this user?",
    text: `Give up to ${MAX_GRANT} extra tokens.`,
    done: "Tokens granted.",
    applies: ({ status }) => status !== "suspended",
  },
};

export function UserActionDialog({ user, name, onDone, onClose }) {
  const request = useApi();
  const { label, title, text, tone } = USER_ACTIONS[name];
  const [grant, setGrant] = useState({ amount: "", reason: "" });

  const confirm = async () => {
    if (name === "grant") {
      await request("/admin/tokens/grant", {
        method: "POST",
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
      title={title}
      text={text}
      tone={tone}
      confirm={label}
      onConfirm={confirm}
      onClose={onClose}
    >
      {name === "grant" ? (
        <>
          <Field label="Tokens" type="number" min="1" max={MAX_GRANT} {...field("amount")} />
          <Field label="Reason (required)" maxLength={300} {...field("reason")} />
        </>
      ) : null}
    </ConfirmDialog>
  );
}
