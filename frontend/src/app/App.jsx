import { RouterProvider } from "react-router-dom";
import { AuthProvider } from "../state/auth.jsx";
import { router } from "./router.jsx";

export function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
