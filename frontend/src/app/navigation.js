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

export const WORKSPACE_STEPS = [
  { path: "/workspace", label: "Upload & clean", completeWhen: "hasData" },
  { path: "/workspace/dashboard", label: "Dashboard", needs: "hasData", completeWhen: "isTrained" },
  { path: "/workspace/predict", label: "Predict setup", needs: "hasData", completeWhen: "isTrained" },
  { path: "/workspace/results", label: "Results", needs: "isTrained" },
  { path: "/workspace/predictions", label: "Predictions", needs: "isTrained" },
];
