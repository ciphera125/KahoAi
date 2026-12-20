import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "../../frontend/src/styles.css";
import "./admin.css";
import { ToastProvider } from "../../frontend/src/ui.jsx";
import { AdminProvider } from "./auth.jsx";
import App from "./App.jsx";
import { MotionRoot } from "../../frontend/src/components/motion/MotionRoot.jsx";
import { readTheme } from "../../frontend/src/theme.js";

// The same saved choice as the Studio's: dark unless this browser chose light. The stylesheet is dark until this
// runs, so a dark page never flashes; a light one shows dark for the moment before the script.
try { document.documentElement.dataset.theme = readTheme(window.localStorage); } catch { document.documentElement.dataset.theme = "dark"; }

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MotionRoot>
      <BrowserRouter>
        <ToastProvider>
          <AdminProvider>
            <App />
          </AdminProvider>
        </ToastProvider>
      </BrowserRouter>
    </MotionRoot>
  </StrictMode>,
);
