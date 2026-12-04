import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/styles/globals.css";
import App from "./App";
import { applyAppearance } from "@/lib/theme";
import { readCachedAppearance } from "@/lib/preferences/store";
import { installDevShim } from "@/platform/dev-shim";

// Testes locais: simula o runtime do claude.ai. No build publicado esta
// constante é `false` e o simulador nem entra no arquivo.
if (__DEV_SHIM__) installDevShim();

// Aplica a última aparência usada enquanto o banco carrega (evita piscar).
const cached = readCachedAppearance();
applyAppearance(cached.accent, cached.theme);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
