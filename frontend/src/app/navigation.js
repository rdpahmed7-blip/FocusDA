/** Signed-in users read the manual in their account area; `/manual` belongs to the website. */
export const ACCOUNT_MANUAL_PATH = "/account/manual";

export const USER_LINKS = [
  { to: "/workspace", label: "Workspace" },
  { to: "/history", label: "History" },
  { to: "/plan", label: "Plan" },
  { to: ACCOUNT_MANUAL_PATH, label: "Manual" },
];

export const ADMIN_SECTIONS = [
  {
    title: "Financial analytics",
    links: [
      { to: "/admin/finance", label: "Revenue", icon: "trend" },
      { to: "/admin/payments", label: "Payments", icon: "package" },
    ],
  },
  {
    title: "User analytics",
    links: [
      { to: "/admin/analytics", label: "User activity", icon: "chart" },
      { to: "/admin/users", label: "Users", icon: "users" },
    ],
  },
  {
    title: "Admin control",
    links: [
      { to: "/admin/admins", label: "Admins", icon: "shield" },
      { to: "/admin/audit", label: "Audit log", icon: "book" },
    ],
  },
];

/** `manual` names the manual section that explains the step. */
export const WORKSPACE_STEPS = [
  {
    path: "/workspace/upload",
    label: "Upload & clean",
    icon: "upload",
    text: "Add your file.",
    manual: "upload-and-clean",
    completeWhen: "hasData",
  },
  {
    path: "/workspace/dashboard",
    label: "Dashboard",
    icon: "chart",
    text: "See your data as charts.",
    manual: "dashboard",
    needs: "hasData",
    completeWhen: "isTrained",
  },
  {
    path: "/workspace/predict",
    label: "Predict setup",
    icon: "sliders",
    text: "Choose what to predict.",
    manual: "predict-setup",
    needs: "hasData",
    completeWhen: "isTrained",
  },
  {
    path: "/workspace/results",
    label: "Results",
    icon: "target",
    text: "Check how good the predictions are.",
    manual: "results",
    needs: "isTrained",
  },
  {
    path: "/workspace/predictions",
    label: "Predictions",
    icon: "trend",
    text: "Try your own values.",
    manual: "predictions-and-plans",
    needs: "isTrained",
  },
];

/** `progress` tells whether the analysis has data and whether it is trained. */
export function stepState(step, index, currentIndex, progress) {
  if (index === currentIndex) return "current";
  if (step.needs && !progress[step.needs]) return "locked";
  return index < currentIndex || progress[step.completeWhen] ? "done" : "open";
}

/** Position of the step an analysis has reached, for the Continue button of the workspace home. */
export function reachedStep({ status, chart_options: chart }) {
  if (status === "trained") return 3;
  return chart?.columns ? 1 : 0;
}
