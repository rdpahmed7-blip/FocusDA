import { useState } from "react";
import { Button } from "../../components/ui/Button.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Dialog } from "../../components/ui/Dialog.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Toast } from "../../components/ui/Toast.jsx";
import { plansConfig } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi, useLoad } from "../../hooks/useApi.js";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";

const MAX_GRANT = plansConfig.limits.admin_token_grant_max;

const ACTIONS = {
  suspend: {
    label: "Suspend",
    text: "They will see a notice and cannot use FocusDA.",
    done: "Account suspended.",
    applies: ({ status }) => status !== "suspended",
  },
  downgrade: {
    label: "Downgrade",
    text: "Their account returns to the Free plan now.",
    done: "Account downgraded.",
    applies: ({ plan }) => plan === "premium",
  },
  grant: {
    label: "Grant tokens",
    text: `Give up to ${MAX_GRANT} extra tokens.`,
    done: "Tokens granted.",
    applies: ({ status }) => status !== "suspended",
  },
};

function ActionDialog({ user, name, onConfirm, onClose }) {
  const { label, text } = ACTIONS[name];
  const { running, error, run } = useAction();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  return (
    <Dialog title={`${label}: ${user.name}`} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          run(() => onConfirm({ amount: Number(amount), reason }));
        }}
      >
        <p>{text}</p>
        <ErrorBanner error={error} />
        {name === "grant" ? (
          <>
            <Field
              label="Tokens"
              type="number"
              min="1"
              max={MAX_GRANT}
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <Field
              label="Reason"
              maxLength={300}
              required
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </>
        ) : null}
        <div className="button-row">
          <Button type="submit" loading={running}>
            {label}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function UserTable({ users, reload }) {
  const request = useApi();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState("");

  const confirm = async (grant) => {
    const { user, name } = dialog;
    if (name === "grant") {
      await request("/admin/tokens/grant", {
        method: "POST",
        body: { user_id: user.id, ...grant },
      });
    } else {
      await request(`/admin/users/${user.id}/${name}`, { method: "POST" });
    }
    setDialog(null);
    setToast(ACTIONS[name].done);
    await reload();
  };

  const columns = [
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
    { key: "plan", label: "Plan", render: ({ plan }) => plansConfig.plans[plan].name },
    {
      key: "status",
      label: "Status",
      render: ({ status }) => (
        <span className={`chip chip-${status === "suspended" ? "error" : "mint"}`}>
          {status === "suspended" ? "Suspended" : "Active"}
        </span>
      ),
    },
    {
      key: "action",
      label: "Action",
      render: (user) => (
        <div className="cell-actions">
          {Object.entries(ACTIONS)
            .filter(([, { applies }]) => user.role !== "admin" && applies(user))
            .map(([name, { label }]) => (
              <Button key={name} variant="secondary" onClick={() => setDialog({ user, name })}>
                {label}
              </Button>
            ))}
        </div>
      ),
    },
  ];
  const wanted = search.trim().toLowerCase();

  return (
    <>
      <div className="search-field">
        <Field
          label="Search by email"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <DataTable
        caption="Users"
        columns={columns}
        rows={users.filter(({ email }) => (email ?? "").toLowerCase().includes(wanted))}
        rowKey={({ id }) => id}
        empty="No user has this email."
      />
      {dialog ? (
        <ActionDialog {...dialog} onConfirm={confirm} onClose={() => setDialog(null)} />
      ) : null}
      <Toast message={toast} setMessage={setToast} />
    </>
  );
}

export function AdminUsersPage() {
  const source = useLoad("/admin/users");
  return (
    <LoadedPage title="Users" source={source}>
      {(users) => <UserTable users={users} reload={source.reload} />}
    </LoadedPage>
  );
}
