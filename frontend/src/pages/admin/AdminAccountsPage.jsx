import { useState } from "react";
import { AddAdminDialog } from "../../components/admin/AddAdminDialog.jsx";
import { Person } from "../../components/admin/Person.jsx";
import { StatusButton } from "../../components/admin/StatusButton.jsx";
import { UserStatus } from "../../components/admin/UserStatus.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { useAccountAction } from "../../hooks/useAccountAction.jsx";
import { useLoad } from "../../hooks/useApi.js";
import { useAuth } from "../../state/auth.jsx";
import { useToast } from "../../state/toasts.jsx";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { adminAccounts } from "../../utils/accounts.js";
import { formatDate } from "../../utils/format.js";

export function AdminAccountsPage() {
  const source = useLoad("/admin/users");
  const { me } = useAuth();
  const showToast = useToast();
  const [adding, setAdding] = useState(false);
  const [askAction, actionDialog] = useAccountAction(source.reload);

  const finishAdding = async () => {
    await source.reload();
    setAdding(false);
    showToast("Admin added.");
  };
  const columns = [
    {
      key: "name",
      label: "Admin",
      render: ({ name, email }) => <Person name={name} email={email} />,
    },
    { key: "status", label: "Status", render: ({ status }) => <UserStatus status={status} /> },
    {
      key: "created_at",
      label: "Added",
      render: ({ created_at: added }) => formatDate(added),
    },
    {
      key: "action",
      label: "Action",
      render: (admin) =>
        admin.id === me.profile.id ? (
          "This is you"
        ) : (
          <StatusButton account={admin} onAction={askAction} />
        ),
    },
  ];
  return (
    <LoadedPage
      title="Admins"
      icon="shield"
      text="Every admin can use all three sections."
      source={source}
      table
      actions={
        <Button onClick={() => setAdding(true)}>
          <Icon name="plus" />
          Add admin
        </Button>
      }
    >
      {(accounts) => (
        <>
          <DataTable
            caption="Admins"
            stacked
            columns={columns}
            rows={adminAccounts(accounts)}
            rowKey={({ id }) => id}
          />
          {adding ? <AddAdminDialog onDone={finishAdding} onClose={() => setAdding(false)} /> : null}
          {actionDialog}
        </>
      )}
    </LoadedPage>
  );
}
