import { useCallback, useEffect, useState } from "react";
import messages from "../../../../shared/content/messages.json";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../state/auth.jsx";
import { ListTemplate } from "../../templates/page/ListTemplate.jsx";

export function AdminPaymentsPage() {
  const { session } = useAuth();
  const accessToken = session?.access_token;

  const [rows, setRows] = useState([]);
  const [rejectReasons, setRejectReasons] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const data = await apiRequest("/api/v1/admin/payments", { accessToken });
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApprove = async (id) => {
    setError(null);
    try {
      await apiRequest(`/api/v1/admin/payments/${id}/approve`, {
        method: "POST",
        accessToken,
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReject = async (id) => {
    const reason = (rejectReasons[id] || "").trim();
    if (!reason) {
      setError("Enter a rejection reason before rejecting.");
      return;
    }
    setError(null);
    try {
      await apiRequest(`/api/v1/admin/payments/${id}/reject`, {
        method: "POST",
        accessToken,
        body: { reason },
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <ListTemplate title="Payment requests" subtitle="Review and approve upgrade requests.">
      {error ? (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      ) : null}
      {loading ? <p className="status-text">Loading payment requests...</p> : null}

      {!loading && rows.length === 0 ? (
        <p className="muted-text">{messages.empty_states.payments}</p>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Amount</th>
                <th>Transaction ID</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((req) => (
                <tr key={req.id}>
                  <td>{req.name}</td>
                  <td>PKR {req.amount}</td>
                  <td>{req.transaction_id}</td>
                  <td>
                    <span className="chip chip-mint">{req.status}</span>
                  </td>
                  <td>
                    {req.status === "pending" ? (
                      <div className="step-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => handleApprove(req.id)}
                        >
                          Approve
                        </button>
                        <input
                          type="text"
                          className="field-input"
                          aria-label={`Rejection reason for ${req.transaction_id}`}
                          placeholder="Reason"
                          value={rejectReasons[req.id] || ""}
                          onChange={(e) =>
                            setRejectReasons((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => handleReject(req.id)}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      req.reject_reason || "Reviewed"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ListTemplate>
  );
}
