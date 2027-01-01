import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initBotId } from "botid/client/core";
import { BOT_PROTECTED_ROUTES } from "./config/botProtectedRoutes";
import { syncBrowserThemeColor } from "./config/theme";
import App from "./App.jsx";
import "./index.css";

if (typeof window !== "undefined") {
  syncBrowserThemeColor();
  initBotId({ protect: BOT_PROTECTED_ROUTES });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
