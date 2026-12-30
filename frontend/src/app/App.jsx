import { RouterProvider } from "react-router-dom";
import { AppLoading } from "../components/ui/PageState.jsx";
import { ToastProvider } from "../state/toasts.jsx";
import { router } from "./router.jsx";

export function App() {
  return (
    <ToastProvider>
      <RouterProvider router={router} fallbackElement={<AppLoading />} />
    </ToastProvider>
  );
}
