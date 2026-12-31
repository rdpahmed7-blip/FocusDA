import { createBrowserRouter, redirect } from "react-router-dom";
import { site } from "../content/site.js";
import { manualRoute, publicRoutes } from "../pages/public/publicRoutes.jsx";
import { PublicLayout } from "../templates/layouts/PublicLayout.jsx";
import { LoadError } from "./LoadError.jsx";
import { ACCOUNT_MANUAL_PATH } from "./navigation.js";

// Public pages never wait for the signed-in app or its libraries.
const screen = (name) => ({
  lazy: async () => ({ Component: (await import("./appScreens.js"))[name] }),
});
const page = (path, name) => ({ path, ...screen(name) });
const group = (name, children) => ({ ...screen(name), children });

const authPages = group("AuthLayout", [
  page(site.signup.path, "SignupPage"),
  page(site.verify.path, "VerifyEmailPage"),
  page(site.login.path, "LoginPage"),
  page(site.goodbye.path, "GoodbyePage"),
  page(site.forgot.path, "ForgotPasswordPage"),
  page(site.reset.path, "ResetPasswordPage"),
  page(site.suspended.path, "SuspendedPage"),
  page("/admin/login", "AdminLoginPage"),
]);

const passwordPages = group("RequireAuth", [
  group("AuthLayout", [page("/account/change-password", "ChangePasswordPage")]),
]);

const userPages = group("RequireVerified", [
  group("WorkspaceData", [
    group("AccountLayout", [page("/workspace", "WorkspaceHomePage")]),
    group("StepLayout", [
      page("/workspace/upload", "UploadPage"),
      page("/workspace/dashboard", "DashboardPage"),
      page("/workspace/predict", "PredictSetupPage"),
      page("/workspace/results", "ResultsPage"),
      page("/workspace/predictions", "PredictionsPage"),
    ]),
  ]),
  group("AccountLayout", [
    page("/plan", "PlanPage"),
    page("/history/:reportId?", "HistoryPage"),
    page("/profile", "ProfilePage"),
    { ...manualRoute, path: ACCOUNT_MANUAL_PATH },
  ]),
]);

const adminPages = group("RequireAdmin", [
  group("AuthLayout", [page("/admin/totp", "TotpPage")]),
  group("AdminLayout", [
    page("/admin/finance", "AdminFinancePage"),
    page("/admin/payments", "AdminPaymentsPage"),
    page("/admin/users", "AdminUsersPage"),
    page("/admin/analytics", "AdminAnalyticsPage"),
    page("/admin/admins", "AdminAccountsPage"),
    page("/admin/audit", "AdminAuditPage"),
  ]),
]);

export const router = createBrowserRouter([
  {
    errorElement: <LoadError />,
    children: [
      { path: "/check-email", loader: () => redirect(site.verify.path) },
      { path: "/admin", loader: () => redirect("/admin/payments") },
      group("AppShell", [authPages, passwordPages, userPages, adminPages]),
      { element: <PublicLayout />, children: [manualRoute, ...publicRoutes] },
    ],
  },
]);
