import { useEffect, useRef } from "react";
import { productName, version } from "../../../src-tauri/tauri.conf.json";
import appIcon from "../../../app-icon.svg";
import type { Messages } from "../i18n";

export function AboutDialog({ t, onClose }: { t: Messages; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="about-dialog"
      aria-labelledby="about-label about-title"
      aria-describedby="about-description"
      onClose={onClose}
    >
      <div className="brand">
        <img src={appIcon} width="52" height="52" alt="" />
        <div>
          <p id="about-label" className="eyebrow">{t.about.label}</p>
          <h2 id="about-title">{productName}</h2>
        </div>
        <span className="about-version">v{version}</span>
      </div>
      <p id="about-description">{t.about.description}</p>
      <dl>
        <div><dt>{t.about.author}</dt><dd>Erix</dd></div>
        <div><dt>{t.about.license}</dt><dd lang="en">Apache License 2.0</dd></div>
      </dl>
      <h3>{t.audio.title} · FreePats · CC0 1.0</h3>
      <p>Finger &amp; Picked Bass YR · Andrea Biasior<br />
        Electric Guitar FSBS Clean · FreePats<br />
        Upright Piano KW · Gonzalo &amp; Roberto</p>
      <h3>{t.about.disclaimer}</h3>
      <p>{t.about.notice}</p>
      <div className="dialog-actions">
        <button type="button" className="button primary" onClick={() => dialog.current?.close()}>
          {t.about.close}
        </button>
      </div>
    </dialog>
  );
}
