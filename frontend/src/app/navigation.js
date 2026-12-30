export const USER_LINKS = [
  { to: "/workspace", label: "Workspace" },
  { to: "/history", label: "History" },
  { to: "/plan", label: "Plan" },
  { to: "/manual", label: "Manual" },
];

export const ADMIN_LINKS = [
  { to: "/admin/payments", label: "Payments" },
  { to: "/admin/users", label: "Users" },
  { to: "/admin/analytics", label: "Analytics" },
  { to: "/admin/audit", label: "Audit log" },
];

/** `manual` names the manual section that explains the step. */
export const WORKSPACE_STEPS = [
  {
    path: "/workspace/upload",
    label: "Upload & clean",
    manual: "upload-and-clean",
    completeWhen: "hasData",
  },
  {
    path: "/workspace/dashboard",
    label: "Dashboard",
    manual: "dashboard",
    needs: "hasData",
    completeWhen: "isTrained",
  },
  {
    path: "/workspace/predict",
    label: "Predict setup",
    manual: "predict-setup",
    needs: "hasData",
    completeWhen: "isTrained",
  },
  { path: "/workspace/results", label: "Results", manual: "results", needs: "isTrained" },
  {
    path: "/workspace/predictions",
    label: "Predictions",
    manual: "predictions-and-plans",
    needs: "isTrained",
  },
];

/** Position of the step an analysis has reached, for the Continue button of the workspace home. */
export function reachedStep({ status, chart_options: chart }) {
  if (status === "trained") return 3;
  return chart?.columns ? 1 : 0;
}
