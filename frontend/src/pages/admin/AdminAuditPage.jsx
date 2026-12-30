import { DataTable } from "../../components/ui/DataTable.jsx";
import { useLoad } from "../../hooks/useApi.js";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatDate, formatRecentDate } from "../../utils/format.js";

const readable = (text) => (text.charAt(0).toUpperCase() + text.slice(1)).replaceAll("_", " ");

function detailText(details) {
  return Object.entries(details)
    .map(([name, value]) => {
      const text = name === "premium_until" ? formatDate(value) : String(value);
      return `${readable(name)}: ${text}`;
    })
    .join("; ");
}

const COLUMNS = [
  { key: "created_at", label: "Time", render: (row) => formatRecentDate(row.created_at) },
  { key: "action", label: "Action", render: (row) => readable(row.action) },
  { key: "target_user", label: "User ID" },
  { key: "details", label: "Details", render: (row) => detailText(row.details ?? {}) },
];

export function AdminAuditPage() {
  const source = useLoad("/admin/audit-log");
  return (
    <LoadedPage title="Audit log" source={source} table>
      {(rows) => (
        <DataTable
          caption="Audit log"
          columns={COLUMNS}
          rows={rows}
          rowKey={({ id }) => id}
          empty="No admin actions yet."
        />
      )}
    </LoadedPage>
  );
}
