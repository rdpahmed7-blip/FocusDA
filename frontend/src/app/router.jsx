import { createBrowserRouter } from "react-router-dom";
import { RequireAdmin, RequireAuth, RequireVerified } from "./guards.jsx";
import { AccountLayout } from "../templates/layouts/AccountLayout.jsx";
import { AdminLayout } from "../templates/layouts/AdminLayout.jsx";
import { AuthLayout } from "../templates/layouts/AuthLayout.jsx";
import { PublicLayout } from "../templates/layouts/PublicLayout.jsx";
import { WorkspaceLayout } from "../templates/layouts/WorkspaceLayout.jsx";
import { ChangePasswordPage } from "../pages/account/ChangePasswordPage.jsx";
import { HistoryPage } from "../pages/account/HistoryPage.jsx";
import { PlanPage } from "../pages/account/PlanPage.jsx";
import { ProfilePage } from "../pages/account/ProfilePage.jsx";
import { AdminAnalyticsPage } from "../pages/admin/AdminAnalyticsPage.jsx";
import { AdminAuditPage } from "../pages/admin/AdminAuditPage.jsx";
import { AdminPaymentsPage } from "../pages/admin/AdminPaymentsPage.jsx";
import { AdminUsersPage } from "../pages/admin/AdminUsersPage.jsx";
import { AdminLoginPage } from "../pages/auth/AdminLoginPage.jsx";
import { CheckEmailPage } from "../pages/auth/CheckEmailPage.jsx";
import { LoginPage } from "../pages/auth/LoginPage.jsx";
import { ResetPasswordPage } from "../pages/auth/ResetPasswordPage.jsx";
import { SignupPage } from "../pages/auth/SignupPage.jsx";
import { TotpPage } from "../pages/auth/TotpPage.jsx";
import { AboutProductPage } from "../pages/public/AboutProductPage.jsx";
import { HomePage } from "../pages/public/HomePage.jsx";
import { ManualPage } from "../pages/public/ManualPage.jsx";
import { NotFoundPage } from "../pages/public/NotFoundPage.jsx";
import { TeamPage } from "../pages/public/TeamPage.jsx";
import { DashboardPage } from "../pages/workspace/DashboardPage.jsx";
import { PredictSetupPage } from "../pages/workspace/PredictSetupPage.jsx";
import { PredictionsPage } from "../pages/workspace/PredictionsPage.jsx";
import { ResultsPage } from "../pages/workspace/ResultsPage.jsx";
import { WorkspacePage } from "../pages/workspace/WorkspacePage.jsx";

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/about-product", element: <AboutProductPage /> },
      { path: "/team", element: <TeamPage /> },
      { path: "/manual", element: <ManualPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: "/signup", element: <SignupPage /> },
      { path: "/login", element: <LoginPage /> },
      { path: "/check-email", element: <CheckEmailPage /> },
      { path: "/reset-password", element: <ResetPasswordPage /> },
      { path: "/admin/login", element: <AdminLoginPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AccountLayout />,
        children: [{ path: "/account/change-password", element: <ChangePasswordPage /> }],
      },
    ],
  },
  {
    element: <RequireVerified />,
    children: [
      {
        element: <WorkspaceLayout />,
        children: [
          { path: "/workspace", element: <WorkspacePage /> },
          { path: "/workspace/dashboard", element: <DashboardPage /> },
          { path: "/workspace/predict", element: <PredictSetupPage /> },
          { path: "/workspace/results", element: <ResultsPage /> },
          { path: "/workspace/predictions", element: <PredictionsPage /> },
        ],
      },
      {
        element: <AccountLayout />,
        children: [
          { path: "/plan", element: <PlanPage /> },
          { path: "/history", element: <HistoryPage /> },
          { path: "/profile", element: <ProfilePage /> },
        ],
      },
    ],
  },
  {
    element: <RequireAdmin />,
    children: [
      {
        element: <AuthLayout />,
        children: [{ path: "/admin/totp", element: <TotpPage /> }],
      },
      {
        element: <AdminLayout />,
        children: [
          { path: "/admin/payments", element: <AdminPaymentsPage /> },
          { path: "/admin/users", element: <AdminUsersPage /> },
          { path: "/admin/analytics", element: <AdminAnalyticsPage /> },
          { path: "/admin/audit", element: <AdminAuditPage /> },
        ],
      },
    ],
  },
]);
