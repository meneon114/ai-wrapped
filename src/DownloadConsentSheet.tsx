import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { displayNameOrNull, type DonationReceipt, type SubmissionRecord } from "./schema";
import { STUDY_META, ensureTurnstileScript, submitDonation } from "./telemetry";
import { Arrow, CloseIcon } from "./ui";

type Mode = "save" | "share";

export type ExportResult = {
  ok: boolean;
  openPreview?: () => void;
};

export type FormatOption = {
  id: string;
  ratio: string;
  label: string;
  outW: number;
  outH: number;
};

export function DownloadConsentSheet({
  sub,
  mode,
  formats,
  formatIdx,
  onSelectFormat,
  displayName,
  hideName,
  onChangeName,
  onToggleHideName,
  onExecuteExport,
  onDonated,
  onClose,
}: {
  sub: SubmissionRecord;
  mode: Mode;
  formats: FormatOption[];
  formatIdx: number;
  onSelectFormat: (idx: number) => void;
  displayName: string;
  hideName: boolean;
  onChangeName: (next: string) => void;
  onToggleHideName: (hide: boolean) => void;
  onExecuteExport: () => Promise<ExportResult>;
  onDonated: (receipt: DonationReceipt) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState<"" | "donate" | "plain">("");
  const [err, setErr] = useState("");
  const turnstileTokenRef = useRef<string | undefined>(undefined);
  const turnstileBoxRef = useRef<HTMLDivElement>(null);
  const activeFmt = formats[formatIdx] ?? formats[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!STUDY_META.turnstileSiteKey) return;
    let active = true;
    void ensureTurnstileScript().then(() => {
      if (!active || !turnstileBoxRef.current) return;
      const w = window as unknown as {
        turnstile?: {
          render: (el: HTMLElement, cfg: { sitekey: string; callback: (tok: string) => void; size?: string }) => void;
        };
      };
      if (w.turnstile && turnstileBoxRef.current.childElementCount === 0) {
        w.turnstile.render(turnstileBoxRef.current, {
          sitekey: STUDY_META.turnstileSiteKey,
          size: "compact",
          callback: (tok) => {
            turnstileTokenRef.current = tok;
          },
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handlePlainDownload = async () => {
    if (busy) return;
    setBusy("plain");
    setErr("");
    const exported = await onExecuteExport();
    setBusy("");
    if (!exported.ok) {
      setErr("Could not render the card image. Please try again.");
      return;
    }
    onClose();
    exported.openPreview?.();
  };

  const handleDonateAndDownload = async () => {
    if (busy) return;
    setBusy("donate");
    setErr("");

    const exported = await onExecuteExport();
    if (!exported.ok) {
      setBusy("");
      setErr("Could not render the card image. Please try again.");
      return;
    }

    const res = await submitDonation({
      data: sub.data,
      consentTier: 1,
      linkMultiAi: false,
      turnstileToken: turnstileTokenRef.current,
    });

    setBusy("");
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    onDonated(res.receipt);
    onClose();
    exported.openPreview?.();
  };

  const hasName = Boolean((displayNameOrNull(sub.data) ?? displayName.trim()));

  return createPortal(
    <div className="dcs-backdrop" data-no-nav role="dialog" aria-modal="true" aria-label="Save card">
      <div className="dcs-scrim" onClick={onClose} />
      <div className="dcs-modal">
        <div className="dcs-head">
          <div>
            <div className="label dcs-eyebrow">
              {mode === "share" ? "Share" : "Save"} {activeFmt.outW} × {activeFmt.outH} PNG
            </div>
            <h3 className="display dcs-title">{mode === "share" ? "Share your card." : "Save your card."}</h3>
          </div>
          <button type="button" className="dcs-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={15} />
          </button>
        </div>

        <div className="dcs-body">
          <div className="dcs-field">
            <span className="label dcs-field-lab">Image ratio</span>
            <div className="dcs-ratio-row" role="radiogroup" aria-label="Image aspect ratio">
              {formats.map((f, idx) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={idx === formatIdx}
                  className={`dcs-ratio-btn${idx === formatIdx ? " on" : ""}`}
                  onClick={() => onSelectFormat(idx)}
                  disabled={Boolean(busy)}
                >
                  <b className="display">{f.ratio}</b>
                  <span className="label">{f.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="dcs-field">
            <label htmlFor="dcs-name-input" className="label dcs-field-lab">
              Name on card
            </label>
            <div className={`dcs-name-pill${hideName ? " muted" : ""}`}>
              <input
                id="dcs-name-input"
                type="text"
                className="dcs-name-in"
                maxLength={22}
                placeholder="Leave blank to hide"
                value={displayName}
                onChange={(e) => {
                  if (hideName) onToggleHideName(false);
                  onChangeName(e.target.value);
                }}
              />
              {hasName && (
                <button
                  type="button"
                  className={`dcs-eye-btn${hideName ? " on" : ""}`}
                  onClick={() => onToggleHideName(!hideName)}
                  aria-pressed={hideName}
                >
                  {hideName ? "Show" : "Hide"}
                </button>
              )}
            </div>
          </div>

          {err && (
            <div className="dcs-err" role="alert">
              {err}
            </div>
          )}

          {STUDY_META.turnstileSiteKey && <div ref={turnstileBoxRef} className="dcs-turnstile" />}

          <div className="dcs-cta-stack">
            <button
              type="button"
              className="btn lime dcs-primary"
              disabled={Boolean(busy)}
              onClick={handleDonateAndDownload}
            >
              {busy === "donate"
                ? "Saving..."
                : mode === "share"
                  ? "Share & help research*"
                  : "Download & help research*"}
              {busy !== "donate" && <Arrow dir={mode === "share" ? "up" : "down"} size={17} />}
            </button>

            <button
              type="button"
              className="btn ghost dcs-secondary"
              disabled={Boolean(busy)}
              onClick={handlePlainDownload}
            >
              {busy === "plain" ? "Saving..." : mode === "share" ? "Just share" : "Download only"}
              {busy !== "plain" && <Arrow dir={mode === "share" ? "up" : "down"} size={15} />}
            </button>
          </div>

          <p className="dcs-footnote">
            * Shares anonymous usage stats for an independent AI research paper (adults only). Your name and chat quotes
            are never sent.{" "}
            <a href="#/terms" onClick={onClose}>
              Learn more
            </a>
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
