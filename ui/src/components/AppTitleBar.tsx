import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import appIcon from "../../../app-icon.svg";
import { productName } from "../../../src-tauri/tauri.conf.json";
import { matchingTuning } from "../domain/instruments";
import type { InstrumentConfiguration } from "../domain/models";
import { instrumentName, tuningName, type Messages } from "../i18n";

interface TitleBarProps {
  t: Messages;
  instrument?: InstrumentConfiguration;
  onOpen?: (dialog: "settings" | "about" | "instrument") => void;
}

export function AppTitleBar({ t, instrument, onOpen }: TitleBarProps) {
  const platform = isTauri() ? import.meta.env.TAURI_ENV_PLATFORM : undefined;
  const [customFrame, setCustomFrame] = useState(false);
  const [failed, setFailed] = useState(false);

  function report(error: unknown) {
    console.error("FBM window command failed:", error);
    setFailed(true);
  }

  useEffect(() => {
    // Keep native controls until the desktop UI has mounted successfully.
    if (platform === "windows") {
      void getCurrentWindow().setDecorations(false).then(() => setCustomFrame(true), report);
    }
  }, [platform]);

  return (
    <header className="topbar" data-platform={platform} data-tauri-drag-region="">
      <div className="brand" data-tauri-drag-region="">
        <img src={appIcon} alt="" width="28" height="28" draggable={false} />
        <h1>{productName}</h1>
      </div>
      {instrument && onOpen && (
        <InstrumentSummary instrument={instrument} t={t} onClick={() => onOpen("instrument")} />
      )}
      {failed && <span role="alert">{t.ui.windowError}</span>}
      {onOpen && (
        <div className="title-actions">
          <button type="button" aria-haspopup="dialog" onClick={() => onOpen("about")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-9v.5" />
            </svg>
            {t.about.label}
          </button>
          <button type="button" aria-haspopup="dialog" onClick={() => onOpen("settings")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 3h4l.6 2.3 2 .9 2.1-1.1 2 3.5-1.7 1.6v3.6l1.7 1.6-2 3.5-2.1-1.1-2 .9L14 21h-4l-.6-2.3-2-.9-2.1 1.1-2-3.5L5 13.8v-3.6L3.3 8.6l2-3.5 2.1 1.1 2-.9Z" />
              <circle cx="12" cy="12" r="3.2" />
            </svg>
            {t.settings}
          </button>
        </div>
      )}
      {customFrame && (
        <div className="window-buttons">
          <button type="button" aria-label={t.ui.minimize} onClick={() => getCurrentWindow().minimize().catch(report)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12" /></svg>
          </button>
          <button type="button" aria-label={t.ui.maximize} onClick={() => getCurrentWindow().toggleMaximize().catch(report)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" /></svg>
          </button>
          <button type="button" aria-label={t.about.close} onClick={() => getCurrentWindow().close().catch(report)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5l11 11m0-11-11 11" /></svg>
          </button>
        </div>
      )}
    </header>
  );
}

function InstrumentSummary({ instrument, t, onClick }: {
  instrument: InstrumentConfiguration;
  t: Messages;
  onClick: () => void;
}) {
  const name = instrumentName(instrument, t);
  const tuning = tuningName(matchingTuning(instrument) ?? instrument, instrument.kind, t);
  const summary = `${instrument.strings.length} ${t.strings} · ${tuning} · ${instrument.fretCount} ${t.frets}`;
  return (
    <button type="button" className="instrument-summary" aria-haspopup="dialog" onClick={onClick}
      title={`${name} · ${summary}`}>
      <strong>{name}</strong>
      <span>{summary}</span>
      <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 8 5 5 5-5" /></svg>
    </button>
  );
}
