import { useMemo, useState } from "react";
import { Person } from "../../components/admin/Person.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { SegmentedControl } from "../../components/ui/SegmentedControl.jsx";
import { useLoad } from "../../hooks/useApi.js";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatDate, formatRecentDate } from "../../utils/format.js";

/** Groups of actions; an action belongs to the first group whose `prefixes` it starts with. */
const GROUPS = [
  { value: "payments", label: "Payments", icon: "package", prefixes: ["payment_"] },
  { value: "users", label: "Users", icon: "users", prefixes: ["user_", "tokens_"] },
  { value: "security", label: "Security", icon: "lock", prefixes: [""] },
];
const FILTERS = [{ value: "all", label: "All" }, ...GROUPS];
const WARNING_ACTIONS = new Set(["payment_rejected", "user_suspended"]);

const groupOf = (action) =>
  GROUPS.find(({ prefixes }) => prefixes.some((prefix) => action.startsWith(prefix)));

const readable = (text) => (text.charAt(0).toUpperCase() + text.slice(1)).replaceAll("_", " ");

function detailText(details) {
  return Object.entries(details)
    .map(([name, value]) => {
      const text = name === "premium_until" ? formatDate(value) : String(value);
      return `${readable(name)}: ${text}`;
    })
    .join("; ");
}

function ActionChip({ action }) {
  return (
    <span className={`chip chip-${WARNING_ACTIONS.has(action) ? "gold" : "mint"}`}>
      <Icon name={groupOf(action).icon} size={16} />
      {readable(action)}
    </span>
  );
}

function AuditLog({ rows }) {
  // The log stores only IDs; when the accounts cannot be loaded, the IDs are shown instead.
  const { data: accounts } = useLoad("/admin/users");
  const [group, setGroup] = useState("all");
  const [search, setSearch] = useState("");

  const people = useMemo(
    () => new Map((accounts ?? []).map((account) => [account.id, account])),
    [accounts]
  );
  const person = (id) => {
    if (!id) return "";
    const account = people.get(id);
    return account ? <Person name={account.name} email={account.email} /> : id;
  };
  const wanted = search.trim().toLowerCase();
  const found = rows.filter(({ action, admin_id: admin, target_user: target }) => {
    const accountsText = [admin, target].flatMap((id) => [
      people.get(id)?.name,
      people.get(id)?.email,
    ]);
    return (
      (group === "all" || groupOf(action).value === group) &&
      [readable(action), ...accountsText].some((text) =>
        (text ?? "").toLowerCase().includes(wanted)
      )
    );
  });

  const columns = [
    { key: "created_at", label: "Time", render: (row) => formatRecentDate(row.created_at) },
    { key: "action", label: "Action", render: ({ action }) => <ActionChip action={action} /> },
    { key: "admin_id", label: "Admin", render: (row) => person(row.admin_id) },
    { key: "target_user", label: "User", render: (row) => person(row.target_user) },
    { key: "details", label: "Details", render: (row) => detailText(row.details ?? {}) },
  ];

  return (
    <div className="stack">
      <div className="card filter-row filter-card">
        <Field
          label="Search by action, name or email"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <SegmentedControl
          label="Filter actions"
          options={FILTERS}
          value={group}
          onChange={setGroup}
        />
        <p role="status">
          {found.length} of {rows.length} shown
        </p>
      </div>
      <DataTable
        caption="Audit log"
        stacked
        columns={columns}
        rows={found}
        rowKey={({ id }) => id}
        empty={rows.length === 0 ? "No admin actions yet." : "No action matches."}
      />
    </div>
  );
}

export function AdminAuditPage() {
  const source = useLoad("/admin/audit-log");
  return (
    <LoadedPage
      title="Audit log"
      icon="shield"
      text="See every admin action."
      source={source}
      table
    >
      {(rows) => <AuditLog rows={rows} />}
    </LoadedPage>
  );
}
