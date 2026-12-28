import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { check, type Update } from "@tauri-apps/plugin-updater";
import type { Messages } from "../i18n";
import { desktopStorage } from "../state/desktopStorage";

function releaseUpdate(update: Update) {
  void update.close().catch((error) => console.error("Could not release update resources:", error));
}

export function UpdatePrompt({ t, defer }: { t: Messages; defer: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [update, setUpdate] = useState<Update | null>(null);
  const [phase, setPhase] = useState<"available" | "installing" | "failed">("available");
  const installing = phase === "installing";

  useEffect(() => {
    let active = true;
    // Defer the network request until after first render and StrictMode's effect replay.
    const timer = window.setTimeout(async () => {
      try {
        const result = await check({ timeout: 10_000 });
        if (active) setUpdate(result);
        else if (result) releaseUpdate(result);
      } catch (error) {
        console.warn("Could not check for FBM updates:", error);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (update) return () => releaseUpdate(update);
  }, [update]);

  useEffect(() => {
    if (update && !defer && !dialog.current?.open) dialog.current?.showModal();
  }, [update, defer]);

  async function install() {
    if (!update || installing) return;
    setPhase("installing");
    try {
      await desktopStorage?.flush();
      await update.downloadAndInstall(undefined, { timeout: 120_000, restartAfterInstall: true });
      // Windows exits into its installer; macOS returns after replacing the app bundle.
      await invoke("restart_after_update");
      dialog.current?.close();
    } catch (error) {
      console.error("Could not install the FBM update:", error);
      setPhase("failed");
    }
  }

  if (!update) return null;
  return (
    <dialog
      className="update-dialog"
      ref={dialog}
      aria-labelledby="update-title"
      aria-describedby="update-description"
      onCancel={(event) => { if (installing) event.preventDefault(); }}
      onClose={() => setUpdate(null)}
    >
      <p className="eyebrow">Fretboard Master</p>
      <h2 id="update-title">{t.update.title}</h2>
      <p id="update-description">{t.update.description(update.currentVersion, update.version)}</p>
      {phase === "failed" && <p className="error-panel" role="alert">{t.update.failed}</p>}
      {installing && <p role="status">{t.update.installing}</p>}
      <div className="dialog-actions">
        <button className="button secondary" type="button" disabled={installing} onClick={() => dialog.current?.close()}>
          {t.update.later}
        </button>
        <button className="button primary" type="button" disabled={installing} onClick={install}>
          {t.update.install}
        </button>
      </div>
    </dialog>
  );
}
