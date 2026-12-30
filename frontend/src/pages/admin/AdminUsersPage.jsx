import { useState } from "react";
import { Person } from "../../components/admin/Person.jsx";
import { USER_ACTIONS, UserActionDialog } from "../../components/admin/UserActionDialog.jsx";
import { UserDetail } from "../../components/admin/UserDetail.jsx";
import { UserStatus } from "../../components/admin/UserStatus.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Drawer } from "../../components/ui/Drawer.jsx";
import { PlanChip } from "../../components/ui/PlanChip.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { StatCard } from "../../components/ui/StatCard.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { SegmentedControl } from "../../components/ui/SegmentedControl.jsx";
import { messages } from "../../content/site.js";
import { useLoad } from "../../hooks/useApi.js";
import { useToast } from "../../state/toasts.jsx";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatDate } from "../../utils/format.js";

const TILES = { all: "users", premium: "trend", suspended: "lock" };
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
    (user) =>
      matches(user) &&
      [user.name, user.email].some((text) => (text ?? "").toLowerCase().includes(wanted))
  );
  const counted = FILTERS.map((option) => ({
    ...option,
    count: users.filter(option.matches).length,
  }));

  const finish = async (name) => {
    await reload();
    setAction(null);
    showToast(USER_ACTIONS[name].done);
  };

  const columns = [
    {
      key: "name",
      label: "Name",
      render: ({ id, name, email }) => (
        <Person name={name} email={email} onOpen={() => setOpenedId(id)} />
      ),
    },
    { key: "organization", label: "Organization" },
    { key: "plan", label: "Plan", render: ({ plan }) => <PlanChip plan={plan} /> },
    { key: "status", label: "Status", render: ({ status }) => <UserStatus status={status} /> },
    {
      key: "created_at",
      label: "Joined",
      render: ({ created_at: joined }) => formatDate(joined),
    },
  ];

  return (
    <div className="stack">
      <Reveal className="stat-grid count-tiles">
        {counted
          .filter(({ value }) => TILES[value])
          .map(({ value, label, count }) => (
            <StatCard
              key={value}
              icon={TILES[value]}
              label={value === "all" ? "All accounts" : label}
              value={count}
            />
          ))}
      </Reveal>
      <div className="card filter-row filter-card">
        <Field
          label="Search by name or email"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <SegmentedControl
          label="Filter users"
          options={counted.map(({ value, label, count }) => ({
            value,
            label: `${label} (${count})`,
          }))}
          value={filter}
          onChange={setFilter}
        />
      </div>
      <DataTable
        caption="Users"
        stacked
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
        label="User details"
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
    </div>
  );
}

export function AdminUsersPage() {
  const source = useLoad("/admin/users");
  return (
    <LoadedPage
      title="Users"
      icon="users"
      text="Find and manage accounts."
      source={source}
      table
    >
      {(users) => <Users users={users} reload={source.reload} />}
    </LoadedPage>
  );
}
