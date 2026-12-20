import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./styles.css";
import { AuthProvider } from "./auth.jsx";
import { ToastProvider } from "./ui.jsx";
import App from "./App.jsx";
import { MotionRoot } from "./components/motion/MotionRoot.jsx";
import { readTheme } from "./theme.js";

// public/theme-init.js has already set the theme before the first paint; this repeats it in case that script was
// not served (it is the same rule).
try { document.documentElement.dataset.theme = readTheme(window.localStorage); } catch { document.documentElement.dataset.theme = "dark"; }

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MotionRoot>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </MotionRoot>
  </StrictMode>,
);
