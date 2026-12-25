import { createBrowserRouter } from "react-router-dom";
import { AccountLayout } from "../templates/layouts/AccountLayout.jsx";
import { AdminLayout } from "../templates/layouts/AdminLayout.jsx";
import { AuthLayout } from "../templates/layouts/AuthLayout.jsx";
import { PublicLayout } from "../templates/layouts/PublicLayout.jsx";
import { WorkspaceLayout } from "../templates/layouts/WorkspaceLayout.jsx";
import { PlanPage } from "../pages/account/PlanPage.jsx";
import { AdminPaymentsPage } from "../pages/admin/AdminPaymentsPage.jsx";
import { LoginPage } from "../pages/auth/LoginPage.jsx";
import { HomePage } from "../pages/public/HomePage.jsx";
import { NotFoundPage } from "../pages/public/NotFoundPage.jsx";
import { ResultsPage } from "../pages/workspace/ResultsPage.jsx";
import { WorkspacePage } from "../pages/workspace/WorkspacePage.jsx";

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
  {
    element: <AuthLayout />,
    children: [{ path: "/login", element: <LoginPage /> }],
  },
  {
    element: <WorkspaceLayout />,
    children: [
      { path: "/workspace", element: <WorkspacePage /> },
      { path: "/workspace/results", element: <ResultsPage /> },
    ],
  },
  {
    element: <AccountLayout />,
    children: [{ path: "/plan", element: <PlanPage /> }],
  },
  {
    element: <AdminLayout />,
    children: [{ path: "/admin/payments", element: <AdminPaymentsPage /> }],
  },
]);
