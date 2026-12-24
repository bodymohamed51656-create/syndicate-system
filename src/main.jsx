import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

try {
  const savedScale = window.localStorage.getItem("ss360_font_scale");
  if (savedScale === "lg" || savedScale === "xl") {
    document.documentElement.dataset.fontScale = savedScale;
  } else {
    document.documentElement.dataset.fontScale = "md";
  }
} catch {
  // ignore storage errors
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);