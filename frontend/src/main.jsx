import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.jsx";
import "./styles/global.css";

// Browsers without dialogs keep the message that browser-check.js has already shown.
if (window.HTMLDialogElement) {
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
