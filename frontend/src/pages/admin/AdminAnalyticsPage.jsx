import { useEffect, useState } from "react";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../state/auth.jsx";
import { ListTemplate } from "../../templates/page/ListTemplate.jsx";

export function AdminAnalyticsPage() {
  const { session } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!session?.access_token) return;
    apiRequest("/api/v1/admin/analytics", { accessToken: session.access_token })
      .then((data) => setSummary(data))
      .catch((err) => setError(err.message));
  }, [session?.access_token]);

  return (
    <ListTemplate title="Analytics" subtitle="Platform usage summary.">
      {error ? (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      ) : null}
      {summary ? (
        <div className="metrics-grid">
          <div className="stat-card">
            <span className="stat-label">Total users</span>
            <strong className="stat-value">{summary.total_users ?? 0}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Premium users</span>
            <strong className="stat-value">{summary.premium_users ?? 0}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Suspended users</span>
            <strong className="stat-value">{summary.suspended_users ?? 0}</strong>
          </div>
        </div>
      ) : (
        <p className="status-text">Loading analytics...</p>
      )}
    </ListTemplate>
  );
}
