import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import App from "./App";
import { AppTitleBar } from "./components/AppTitleBar";
import { messages, resolveLanguage } from "./i18n";
import { initializeProfile, useAppStore } from "./state/appStore";
import { desktopStorage } from "./state/desktopStorage";
import "./styles.css";

const root = createRoot(document.getElementById("root")!);

function storageError(error: unknown, duringSave: boolean) {
  console.error("FBM storage error:", error);
  const language = resolveLanguage(useAppStore.getState().language);
  document.documentElement.lang = language;
  const text = messages[language].storage;
  root.render(
    <>
      <AppTitleBar t={messages[language]} />
      <main>
        <p className="error-panel" role="alert">{duringSave ? text.save : text.load}</p>
        <button className="button primary" type="button" onClick={() => location.reload()}>{text.reload}</button>
      </main>
    </>,
  );
}

async function start() {
  const storage = desktopStorage;
  if (storage) {
    let failed = false;
    await initializeProfile(error => {
      failed = true;
      storageError(error, true);
    });
    await getCurrentWindow().onCloseRequested(async event => {
      if (failed) return;
      try {
        await storage.flush();
      } catch {
        // The save failure handler has already displayed the recovery screen.
        event.preventDefault();
      }
    });
  }
  root.render(<StrictMode><App /></StrictMode>);
}

void start().catch(error => storageError(error, false));
