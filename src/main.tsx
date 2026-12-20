import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { readStoredTheme } from "./theme";
import "./styles.css";
import "./themes/rainbow-quilt.css";
import "./themes/pet-park.css";
import "./themes/cyber-diary.css";

document.documentElement.dataset.theme = readStoredTheme(localStorage);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
