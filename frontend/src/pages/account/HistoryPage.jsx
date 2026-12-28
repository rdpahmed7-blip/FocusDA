import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import messages from "../../../../shared/content/messages.json";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../state/auth.jsx";
import { ListTemplate } from "../../templates/page/ListTemplate.jsx";

export function HistoryPage() {
  const { session, me } = useAuth();
  const [reports, setReports] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const isPremium = me?.plan === "premium";

  useEffect(() => {
    if (!session?.access_token || !isPremium) return;
    setLoading(true);
    apiRequest("/api/v1/history", { accessToken: session.access_token })
      .then((rows) => setReports(Array.isArray(rows) ? rows : []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [session?.access_token, isPremium]);

  if (!isPremium) {
    return (
      <ListTemplate title="History" subtitle={messages.ui.history_premium_only}>
        <div className="banner banner-warn" role="status">
          {messages.ui.history_premium_only}. <Link to="/plan">Upgrade to Premium</Link>
        </div>
      </ListTemplate>
    );
  }

  return (
    <ListTemplate title="History" subtitle="Saved reports from your trained models.">
      {error ? (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      ) : null}
      {loading ? <p className="status-text">Loading saved reports...</p> : null}

      {!loading && reports.length === 0 ? (
        <p className="muted-text">{messages.empty_states.history}</p>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Label</th>
                <th>Task</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((rep) => (
                <tr key={rep.id}>
                  <td>{rep.label}</td>
                  <td>{rep.task}</td>
                  <td>{new Date(rep.created_at).toLocaleString()}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setSelected(rep)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected ? (
        <article className="surface-card" aria-label="Saved report detail">
          <h2 className="section-heading">{selected.label}</h2>
          <pre className="report-preview">{selected.report_text}</pre>
        </article>
      ) : null}
    </ListTemplate>
  );
}
