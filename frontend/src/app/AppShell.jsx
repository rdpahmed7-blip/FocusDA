import { Outlet } from "react-router-dom";
import { AuthProvider } from "../state/auth.jsx";

export function AppShell() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}
