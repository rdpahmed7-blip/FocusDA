import { RouterProvider } from "react-router-dom";
import { LoadingState } from "../components/ui/PageState.jsx";
import { router } from "./router.jsx";

export function App() {
  return <RouterProvider router={router} fallbackElement={<LoadingState />} />;
}
