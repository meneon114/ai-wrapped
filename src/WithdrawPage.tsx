import { useState } from "react";
import { Logo } from "./Landing";
import { downloadTextFile } from "./research";
import { CURRENT_YEAR, type DonationReceipt } from "./schema";
import {
  STUDY_META,
  clearSavedReceiptsFromBrowser,
  formatReceiptsTxt,
  loadReceipts,
  withdrawItems,
} from "./telemetry";
import { Arrow } from "./ui";

export function WithdrawPage() {
  const [receipts, setReceipts] = useState<DonationReceipt[]>(() => loadReceipts());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Manual entry from a downloaded .txt receipt
  const [manualKind, setManualKind] = useState<"submission" | "audit">("submission");
  const [manualId, setManualId] = useState("");
  const [manualCode, setManualCode] = useState("");

  const handleDeleteOne = async (r: DonationReceipt) => {
    setBusyId(r.id);
    setMsg("");
    setErr("");
    const res = await withdrawItems([r]);
    setBusyId(null);
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    setReceipts(loadReceipts());
    setMsg(`Deleted ${r.kind} (${r.id.slice(0, 8)}...) cleanly.`);
  };

  const handleDeleteAll = async () => {
    if (!receipts.length) return;
    setBusyId("__all__");
    setMsg("");
    setErr("");
    const res = await withdrawItems(receipts);
    setBusyId(null);
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    setReceipts(loadReceipts());
    setMsg(`Deleted ${res.deleted} donated record(s) and cleared browser link tokens.`);
  };

  const handleManualDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualId.trim() || !manualCode.trim()) {
      setErr("Enter both the Record ID and your Withdrawal Code from your saved .txt receipt.");
      return;
    }
    setBusyId("__manual__");
    setMsg("");
    setErr("");
    const res = await withdrawItems([
      {
        kind: manualKind,
        id: manualId.trim(),
        withdrawal_code: manualCode.trim(),
      },
    ]);
    setBusyId(null);
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    setManualId("");
    setManualCode("");
    setReceipts(loadReceipts());
    setMsg(
      res.deleted > 0
        ? "Verified and permanently deleted from the research database."
        : "No matching active record was found (it may already have been deleted).",
    );
  };

  const handleDownloadAll = () => {
    if (!receipts.length) return;
    downloadTextFile(
      `ai-wrapped-${CURRENT_YEAR}-all-receipts.txt`,
      formatReceiptsTxt(receipts),
      "text/plain;charset=utf-8",
    );
  };

  const handleClearBrowserOnly = () => {
    clearSavedReceiptsFromBrowser();
    setReceipts([]);
    setMsg("Cleared saved receipt codes from this browser (does not delete records on the server).");
  };

  return (
    <div className="page about-page">
      <div className="wrap nav">
        <Logo />
        <a href="#/" className="navcta label">
          <Arrow dir="left" size={14} /> Home
        </a>
      </div>

      <main className="wrap about-main">
        <h1 className="display about-h1">Withdraw Your Donated Data</h1>
        <p style={{ fontSize: 17, maxWidth: "46em", lineHeight: 1.5, margin: "10px 0 24px" }}>
          Under GDPR Art. 7(3) and Bangladesh PDPA 2026, you can permanently delete any consented Wrapped donation or
          standalone export audit anytime before the public dataset freeze cutoff (<b>{STUDY_META.withdrawalCutoff}</b>).
          Because we store zero email addresses, names, or accounts, your withdrawal code is the only key that can locate
          your record (GDPR Art. 11(2)).
        </p>

        {msg && (
          <div className="warn-box" role="status" style={{ marginBottom: 20 }}>
            {msg}
          </div>
        )}
        {err && (
          <div className="err-box" role="alert" style={{ marginBottom: 20 }}>
            {err}
          </div>
        )}

        <div className="about-blocks">
          <section className="about-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <h2 className="display" style={{ margin: 0 }}>
                Saved receipts in this browser ({receipts.length})
              </h2>
              {receipts.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button type="button" className="btn lime small-btn" onClick={handleDownloadAll}>
                    Download all (.txt)
                  </button>
                  <button
                    type="button"
                    className="btn small-btn"
                    disabled={busyId !== null}
                    onClick={handleDeleteAll}
                  >
                    {busyId === "__all__" ? "Deleting..." : "Delete ALL donated items"}
                  </button>
                  <button type="button" className="btn ghost small-btn" onClick={handleClearBrowserOnly}>
                    Clear browser receipts (shared PC)
                  </button>
                </div>
              )}
            </div>

            {receipts.length === 0 ? (
              <p style={{ marginTop: 14, opacity: 0.78 }}>
                No donation receipts are currently stored in this browser. If you donated from another device or cleared
                browser storage, paste your receipt code below.
              </p>
            ) : (
              <div className="wd-list">
                {receipts.map((r) => (
                  <div key={`${r.kind}-${r.id}`} className="wd-item">
                    <div>
                      <div className="label">
                        {r.kind.toUpperCase()} · {r.platform_or_bot.toUpperCase()} · {r.date_utc}
                        {r.preview_only ? " · PREVIEW ONLY" : ""}
                      </div>
                      <div className="wd-id">
                        ID: <code>{r.id}</code>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn ghost small-btn"
                      disabled={busyId !== null}
                      onClick={() => handleDeleteOne(r)}
                    >
                      {busyId === r.id ? "Deleting..." : "Delete record"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="about-card">
            <h2 className="display">Delete using a saved .txt receipt code</h2>
            <p style={{ marginBottom: 16 }}>
              Enter the record type, ID, and secret withdrawal code from the receipt file you downloaded.
            </p>
            <form className="wd-form" onSubmit={handleManualDelete}>
              <div className="wd-form-row">
                <label className="wd-field">
                  <span className="label">Record type</span>
                  <select
                    className="dcs-input"
                    value={manualKind}
                    onChange={(e) => setManualKind(e.target.value as "submission" | "audit")}
                  >
                    <option value="submission">Wrapped Submission (research_id)</option>
                    <option value="audit">Standalone Export Audit (audit_id)</option>
                  </select>
                </label>
                <label className="wd-field">
                  <span className="label">Record ID (UUID)</span>
                  <input
                    type="text"
                    className="dcs-input"
                    placeholder="e.g. 0195a3f0-..."
                    value={manualId}
                    onChange={(e) => setManualId(e.target.value)}
                  />
                </label>
              </div>
              <label className="wd-field">
                <span className="label">Withdrawal code</span>
                <input
                  type="text"
                  className="dcs-input"
                  placeholder="48-char hex withdrawal code from receipt .txt"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                />
              </label>
              <div>
                <button type="submit" className="btn big" disabled={busyId !== null}>
                  {busyId === "__manual__" ? "Verifying & deleting..." : "Permanently Delete Record"} <Arrow />
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
