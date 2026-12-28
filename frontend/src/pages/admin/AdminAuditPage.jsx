import { useEffect, useState } from "react";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../state/auth.jsx";
import { ListTemplate } from "../../templates/page/ListTemplate.jsx";

export function AdminAuditPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!session?.access_token) return;
    apiRequest("/api/v1/admin/audit-log", { accessToken: session.access_token })
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch((err) => setError(err.message));
  }, [session?.access_token]);

  return (
    <ListTemplate title="Audit log" subtitle="Every administrative action recorded.">
      {error ? (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      ) : null}
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Action</th>
              <th>Target user</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{new Date(row.created_at).toLocaleString()}</td>
                <td>{row.action}</td>
                <td>{row.target_user || "—"}</td>
                <td>{JSON.stringify(row.details || {})}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ListTemplate>
  );
}
