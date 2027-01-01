import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/home.css";
import "./styles/report.css";
import "./styles/panel.css";
import "./styles/states.css";
import "./styles/reports.css";
import "./styles/compare.css";
import "./styles/how.css";
import "./styles/check.css";
import "./styles/print.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
