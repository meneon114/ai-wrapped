import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeOfficialExport } from "./auditParser";
import { calibrateWrapped } from "./calibrate";
import { Logo } from "./Landing";
import { downloadTextFile } from "./research";
import {
  CURRENT_YEAR,
  MONTHS,
  fmt,
  type AuditPlatform,
  type DonationReceipt,
  type GroundTruthAuditMetrics,
  type SubmissionRecord,
} from "./schema";
import {
  STUDY_META,
  ensureTurnstileScript,
  formatReceiptsTxt,
  loadReceipts,
  submitGroundTruthAudit,
} from "./telemetry";
import { Arrow } from "./ui";

type AnalyzeRes =
  | { ok: true; metrics: GroundTruthAuditMetrics; totalPromptsAllYears: number }
  | { ok: false; error: string };

function runOfflineAnalysis(files: string[], platform?: AuditPlatform): Promise<AnalyzeRes> {
  return new Promise((resolve) => {
    try {
      const worker = new Worker(new URL("./auditWorker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (e: MessageEvent<AnalyzeRes>) => {
        worker.terminate();
        resolve(e.data);
      };
      worker.onerror = () => {
        worker.terminate();
        try {
          resolve(analyzeOfficialExport(files.map((f) => JSON.parse(f)), platform, CURRENT_YEAR));
        } catch (err) {
          resolve({
            ok: false,
            error: err instanceof Error ? `Invalid JSON file (${err.message}).` : "Invalid JSON file.",
          });
        }
      };
      worker.postMessage({ files, platform, year: CURRENT_YEAR });
    } catch {
      try {
        resolve(analyzeOfficialExport(files.map((f) => JSON.parse(f)), platform, CURRENT_YEAR));
      } catch (err) {
        resolve({
          ok: false,
          error: err instanceof Error ? `Invalid JSON file (${err.message}).` : "Invalid JSON file.",
        });
      }
    }
  });
}

export function AuditPage({ sub }: { sub: SubmissionRecord | null }) {
  const [platformHint, setPlatformHint] = useState<"auto" | AuditPlatform>("auto");
  const [parsing, setParsing] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<{ metrics: GroundTruthAuditMetrics; totalPromptsAllYears: number } | null>(null);
  const [fileNames, setFileNames] = useState<string[]>([]);

  // Unbundled opt-in consent state for donating anonymous aggregate metrics
  const [ageOk, setAgeOk] = useState(false);
  const [personalOk, setPersonalOk] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedId, setUploadedId] = useState<string | null>(null);
  const [standaloneReceipt, setStandaloneReceipt] = useState<DonationReceipt | null>(null);

  const turnstileTokenRef = useRef<string | undefined>(undefined);
  const turnstileBoxRef = useRef<HTMLDivElement>(null);

  const matchingReceipt = useMemo(() => {
    if (!result) return null;
    const all = loadReceipts();
    return (
      all.find(
        (r) =>
          r.kind === "submission" &&
          r.platform_or_bot === result.metrics.platform &&
          Boolean(r.edit_token),
      ) ?? null
    );
  }, [result]);

  const wrappedStats = useMemo(() => (sub ? calibrateWrapped(sub.data, sub.submitted_at) : null), [sub]);

  // Lazy-load Turnstile only for standalone audit submissions after user checks consent
  useEffect(() => {
    if (!ageOk || !personalOk || matchingReceipt || !STUDY_META.turnstileSiteKey) return;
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
  }, [ageOk, personalOk, matchingReceipt]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setParsing(true);
    setErr("");
    setResult(null);
    setUploadedId(null);
    setStandaloneReceipt(null);
    const files = Array.from(fileList).slice(0, 12);
    setFileNames(files.map((f) => f.name));
    try {
      const contents = await Promise.all(files.map((f) => f.text()));
      const res = await runOfflineAnalysis(contents, platformHint === "auto" ? undefined : platformHint);
      if (!res.ok) {
        setErr(res.error);
      } else {
        setResult({ metrics: res.metrics, totalPromptsAllYears: res.totalPromptsAllYears });
      }
    } catch {
      setErr("Could not read selected file(s). Make sure you unzipped the export archive and picked the .json file(s).");
    } finally {
      setParsing(false);
    }
  };

  const handleDonateAudit = async () => {
    if (!result || !ageOk || !personalOk || uploading) return;
    setUploading(true);
    setErr("");
    const res = await submitGroundTruthAudit({
      metrics: result.metrics,
      linkedReceipt: matchingReceipt,
      turnstileToken: turnstileTokenRef.current,
    });
    setUploading(false);
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    setUploadedId(res.auditId);
    if (res.receipt) setStandaloneReceipt(res.receipt);
  };

  const m = result?.metrics ?? null;
  const maxMonth = m ? Math.max(1, ...m.true_monthly_prompts) : 1;

  return (
    <div className="page about-page">
      <div className="wrap nav">
        <Logo />
        <a href="#/" className="navcta label">
          <Arrow dir="left" size={14} /> Home
        </a>
      </div>

      <main className="wrap about-main">
        <h1 className="display about-h1">Offline 2026 Export Audit</h1>
        <p style={{ fontSize: 17, maxWidth: "48em", lineHeight: 1.5, margin: "10px 0 24px" }}>
          Want to see your <b>exact</b> {CURRENT_YEAR} prompt counts and compare them against your AI's Wrapped estimate?
          Drop your official export JSON file below. Everything runs <b>100% offline inside a browser Web Worker</b>;
          zero chat messages ever leave your device.
        </p>

        <div className="about-blocks">
          <section className="about-card">
            <div className="label">SUPPORTED OFFICIAL EXPORTS (ALL 3 PLATFORMS)</div>
            <div className="audit-guides">
              <div>
                <b>ChatGPT</b>
                <p>Settings -&gt; Data Controls -&gt; Export Data -&gt; unzip &amp; pick <code>conversations.json</code> (or numbered chunks).</p>
              </div>
              <div>
                <b>Claude</b>
                <p>Settings -&gt; Privacy -&gt; Export Data -&gt; unzip &amp; pick <code>conversations.json</code>.</p>
              </div>
              <div>
                <b>Gemini</b>
                <p>Google Takeout -&gt; My Activity -&gt; Gemini Apps (JSON format) -&gt; pick <code>MyActivity.json</code>.</p>
              </div>
            </div>

            <div className="audit-controls">
              <div className="seg" role="tablist" aria-label="Export platform">
                {(["auto", "chatgpt", "claude", "gemini"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="tab"
                    aria-selected={platformHint === p}
                    className={platformHint === p ? "on" : ""}
                    onClick={() => setPlatformHint(p)}
                  >
                    {p === "auto" ? "Auto-detect" : p}
                  </button>
                ))}
              </div>

              <label className="btn lime" style={{ cursor: "pointer" }}>
                {parsing ? "Analyzing offline..." : "Select export .json file(s)"}
                <input
                  type="file"
                  accept=".json,application/json"
                  multiple
                  style={{ display: "none" }}
                  onChange={(e) => void handleFiles(e.target.files)}
                />
              </label>
            </div>

            {fileNames.length > 0 && (
              <div className="label" style={{ marginTop: 10, opacity: 0.72 }}>
                Selected: {fileNames.join(", ")}
              </div>
            )}
            {err && (
              <div className="err-box" role="alert" style={{ marginTop: 14 }}>
                {err}
              </div>
            )}
          </section>

          {m && (
            <>
              <section className="about-card accent-lime">
                <div className="label">
                  EXACT {CURRENT_YEAR} LOG SUMMARY · {m.platform.toUpperCase()} ({m.sessionization_method})
                </div>
                <div className="audit-stat-grid">
                  <div>
                    <div className="display num">{fmt(m.true_user_prompts_2026)}</div>
                    <div className="label">exact user prompts</div>
                  </div>
                  <div>
                    <div className="display num">{m.true_chats_2026 !== null ? fmt(m.true_chats_2026) : "N/A"}</div>
                    <div className="label">
                      {m.sessionization_method === "30min_gap_heuristic" ? "sessions (30m gap)" : "chat threads"}
                    </div>
                  </div>
                  <div>
                    <div className="display num">{fmt(m.true_active_days_2026)}</div>
                    <div className="label">active days in {CURRENT_YEAR}</div>
                  </div>
                  <div>
                    <div className="display num">{m.true_mean_turns_per_chat ?? "-"}</div>
                    <div className="label">mean prompts / chat</div>
                  </div>
                </div>

                {sub && sub.detected_chatbot === m.platform && wrappedStats?.hasMetrics && (
                  <div className="audit-compare-box">
                    <div className="label">REALITY CHECK VS. YOUR WRAPPED ESTIMATE</div>
                    <p style={{ marginTop: 6 }}>
                      Your Wrapped estimated <b>{fmt(wrappedStats.estPrompts ?? 0)} prompts</b> across{" "}
                      <b>{fmt(wrappedStats.estChats ?? 0)} chats</b> and{" "}
                      <b>{fmt(wrappedStats.estActiveDays ?? 0)} active days</b>. Your real export has{" "}
                      <b>{fmt(m.true_user_prompts_2026)} prompts</b> across{" "}
                      <b>{fmt(m.true_chats_2026 ?? 0)} chats</b> and <b>{fmt(m.true_active_days_2026)} active days</b>.
                    </p>
                  </div>
                )}

                <div className="audit-bars" role="img" aria-label={`Exact monthly prompts in ${CURRENT_YEAR}`}>
                  {m.true_monthly_prompts.map((val, idx) => (
                    <div key={MONTHS[idx]} className="audit-col">
                      <span className="audit-val">{val > 0 ? val : ""}</span>
                      <div className="audit-bar-wrap">
                        <i style={{ height: val > 0 ? `${Math.max(8, (val / maxMonth) * 100)}%` : "2px" }} />
                      </div>
                      <span className="label">{MONTHS[idx][0]}</span>
                    </div>
                  ))}
                </div>

                <div className="audit-rates">
                  <span>Median prompt length: <b>{m.true_median_prompt_chars} chars</b></span>
                  <span>Polite prompts: <b>{(m.true_politeness_rate * 100).toFixed(1)}%</b></span>
                  <span>Swearing rate: <b>{(m.true_swear_rate * 100).toFixed(2)}%</b></span>
                  <span>Non-Latin script: <b>{(m.true_non_latin_script_rate * 100).toFixed(1)}%</b></span>
                </div>
              </section>

              <section className="about-card">
                <h2 className="display">Optional: Donate these aggregate counts to validate LLM accuracy</h2>
                <p style={{ marginBottom: 14 }}>
                  Zero chat text, zero timestamps, and zero prompt titles are sent. Only the summary counts above are
                  transmitted so our research paper can measure how accurate AI self-summaries are compared to real logs
                  (Boeschoten TEF calibration).
                  {matchingReceipt
                    ? ` Linked automatically to your recent ${m.platform} donation (${matchingReceipt.id.slice(0, 8)}...).`
                    : " Submitted as a standalone anonymous audit with its own deletion receipt code."}
                </p>

                <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
                  <label className="dcs-check-row">
                    <input type="checkbox" checked={ageOk} onChange={(e) => setAgeOk(e.target.checked)} />
                    <span>
                      I confirm I am <b>18 years or older</b> and voluntarily donate these anonymous aggregate counts for
                      independent research ({STUDY_META.ethicsBasis}).
                    </span>
                  </label>
                  <label className="dcs-check-row">
                    <input type="checkbox" checked={personalOk} onChange={(e) => setPersonalOk(e.target.checked)} />
                    <span>
                      I am processing my <b>own personal account export</b> (not a shared employer or team export).
                    </span>
                  </label>
                </div>

                {!matchingReceipt && ageOk && personalOk && STUDY_META.turnstileSiteKey && (
                  <div ref={turnstileBoxRef} className="dcs-turnstile" />
                )}

                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                  <button
                    type="button"
                    className="btn lime"
                    disabled={!ageOk || !personalOk || uploading || Boolean(uploadedId)}
                    onClick={handleDonateAudit}
                  >
                    {uploading
                      ? "Submitting counts..."
                      : uploadedId
                        ? "Audit counts donated!"
                        : STUDY_META.isLive
                          ? "Donate Aggregate Counts"
                          : "Donate Aggregate Counts (Preview Mode)"}
                    {!uploading && !uploadedId && <Arrow />}
                  </button>
                  <button
                    type="button"
                    className="btn ghost small-btn"
                    onClick={() => setShowPreview((v) => !v)}
                  >
                    {showPreview ? "Hide exact JSON" : "Preview exact JSON"}
                  </button>
                </div>

                {uploadedId && (
                  <div className="warn-box" style={{ marginTop: 14 }}>
                    <b>Thank you!</b> Audit ID: <code>{uploadedId}</code>{" "}
                    {!STUDY_META.isLive && "(Local preview mode - connect Cloudflare D1 to enable live uploads)"}.
                    {standaloneReceipt && (
                      <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="dcs-mini-btn"
                          onClick={() =>
                            downloadTextFile(
                              `ai-wrapped-${CURRENT_YEAR}-audit-receipt.txt`,
                              formatReceiptsTxt([standaloneReceipt]),
                              "text/plain;charset=utf-8",
                            )
                          }
                        >
                          Download Withdrawal Receipt (.txt)
                        </button>
                        <a href="#/withdraw" className="dcs-mini-btn">
                          Manage / Withdraw
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {showPreview && <pre className="dcs-json-pre" style={{ marginTop: 12 }}>{JSON.stringify(m, null, 2)}</pre>}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
