import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../state/auth.jsx";
import { ListTemplate } from "../../templates/page/ListTemplate.jsx";

export function AdminUsersPage() {
  const { session } = useAuth();
  const accessToken = session?.access_token;

  const [users, setUsers] = useState([]);
  const [grantUserId, setGrantUserId] = useState("");
  const [grantAmount, setGrantAmount] = useState("20");
  const [grantReason, setGrantReason] = useState("");
  const [statusMsg, setStatusMsg] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await apiRequest("/api/v1/admin/users", { accessToken });
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (userId, action) => {
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/api/v1/admin/users/${userId}/${action}`, {
        method: "POST",
        accessToken,
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGrant = async (e) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiRequest("/api/v1/admin/tokens/grant", {
        method: "POST",
        accessToken,
        body: {
          user_id: grantUserId.trim(),
          amount: Number(grantAmount),
          reason: grantReason.trim(),
        },
      });
      setStatusMsg(`Tokens granted. New balance: ${res.tokens_left} / ${res.allowance}.`);
      setGrantReason("");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <ListTemplate title="Users & token grants" subtitle="Manage user plans, status, and tokens.">
      {error ? (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      ) : null}
      {statusMsg ? (
        <div className="banner banner-success" role="status">
          {statusMsg}
        </div>
      ) : null}

      <section className="surface-card" aria-label="Grant tokens">
        <h2 className="section-heading">Grant tokens (up to 200)</h2>
        <form onSubmit={handleGrant} className="formula-bar-row">
          <div className="field-group">
            <label htmlFor="grant-uid" className="field-label">
              User ID
            </label>
            <input
              id="grant-uid"
              type="text"
              className="field-input"
              required
              value={grantUserId}
              onChange={(e) => setGrantUserId(e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="grant-amount" className="field-label">
              Amount (1–200)
            </label>
            <input
              id="grant-amount"
              type="number"
              min="1"
              max="200"
              className="field-input"
              required
              value={grantAmount}
              onChange={(e) => setGrantAmount(e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="grant-reason" className="field-label">
              Reason
            </label>
            <input
              id="grant-reason"
              type="text"
              className="field-input"
              required
              value={grantReason}
              onChange={(e) => setGrantReason(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Grant tokens
          </button>
        </form>
      </section>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Plan</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.role}</td>
                <td>{u.plan}</td>
                <td>{u.status}</td>
                <td>
                  <div className="step-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setGrantUserId(u.id)}
                    >
                      Select for grant
                    </button>
                    {u.plan === "premium" ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleAction(u.id, "downgrade")}
                      >
                        Downgrade
                      </button>
                    ) : null}
                    {u.status !== "suspended" ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleAction(u.id, "suspend")}
                      >
                        Suspend
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ListTemplate>
  );
}
