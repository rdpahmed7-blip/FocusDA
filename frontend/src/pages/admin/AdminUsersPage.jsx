import { useState } from "react";
import { USER_ACTIONS, UserActionDialog } from "../../components/admin/UserActionDialog.jsx";
import { UserDetail } from "../../components/admin/UserDetail.jsx";
import { UserStatus } from "../../components/admin/UserStatus.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Drawer } from "../../components/ui/Drawer.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { SegmentedControl } from "../../components/ui/SegmentedControl.jsx";
import { messages, plansConfig } from "../../content/site.js";
import { useLoad } from "../../hooks/useApi.js";
import { useToast } from "../../state/toasts.jsx";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatDate } from "../../utils/format.js";

const FILTERS = [
  { value: "all", label: "All", matches: () => true },
  { value: "free", label: "Free", matches: ({ plan }) => plan === "free" },
  { value: "premium", label: "Premium", matches: ({ plan }) => plan === "premium" },
  { value: "suspended", label: "Suspended", matches: ({ status }) => status === "suspended" },
];

function Users({ users, reload }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [openedId, setOpenedId] = useState(null);
  const [action, setAction] = useState(null);
  const showToast = useToast();

  const opened = users.find(({ id }) => id === openedId);
  const { matches } = FILTERS.find(({ value }) => value === filter);
  const wanted = search.trim().toLowerCase();
  const rows = users.filter(
    (user) => matches(user) && (user.email ?? "").toLowerCase().includes(wanted)
  );

  const finish = async (name) => {
    await reload();
    setAction(null);
    showToast(USER_ACTIONS[name].done);
  };

  const columns = [
    {
      key: "name",
      label: "Name",
      render: ({ id, name }) => (
        <button type="button" className="link-button" onClick={() => setOpenedId(id)}>
          {name}
        </button>
      ),
    },
    { key: "email", label: "Email" },
    { key: "organization", label: "Organization" },
    { key: "plan", label: "Plan", render: ({ plan }) => plansConfig.plans[plan].name },
    { key: "status", label: "Status", render: ({ status }) => <UserStatus status={status} /> },
    {
      key: "created_at",
      label: "Joined",
      render: ({ created_at: joined }) => formatDate(joined),
    },
  ];

  return (
    <>
      <div className="filter-row">
        <Field
          label="Search by email"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <SegmentedControl
          label="Filter users"
          options={FILTERS}
          value={filter}
          onChange={setFilter}
        />
      </div>
      <DataTable
        caption="Users"
        columns={columns}
        rows={rows}
        rowKey={({ id }) => id}
        rowClass={({ id }) => (id === openedId ? "row-selected" : undefined)}
        empty={messages.empty_states.user_search}
        emptyAction={
          <Button
            variant="secondary"
            onClick={() => {
              setSearch("");
              setFilter("all");
            }}
          >
            Clear search
          </Button>
        }
      />
      <Drawer
        open={Boolean(opened)}
        label={opened?.name ?? "User"}
        wide
        onClose={() => setOpenedId(null)}
      >
        {opened ? <UserDetail key={opened.id} user={opened} onAction={setAction} /> : null}
      </Drawer>
      {action && opened ? (
        <UserActionDialog
          user={opened}
          name={action}
          onDone={finish}
          onClose={() => setAction(null)}
        />
      ) : null}
    </>
  );
}

export function AdminUsersPage() {
  const source = useLoad("/admin/users");
  return (
    <LoadedPage title="Users" source={source} table>
      {(users) => <Users users={users} reload={source.reload} />}
    </LoadedPage>
  );
}
