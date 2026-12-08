import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { downloadTextFile } from "./research";
import {
  CADENCE_LABEL,
  COLLABORATION_LABEL,
  CURRENT_YEAR,
  SURVEY_AGE_LABEL,
  SURVEY_ROLE_LABEL,
  chatbotLabel,
  displayNameOrNull,
  type Cadence,
  type CommunityBenchmarks,
  type DonationReceipt,
  type MicroSurveyAnswers,
  type SubmissionRecord,
  type SurveyAgeBand,
  type SurveyOffDimension,
  type SurveyRole,
  type SurveyToolId,
} from "./schema";
import {
  STUDY_META,
  buildDonationPayload,
  clearSavedReceiptsFromBrowser,
  ensureTurnstileScript,
  fetchCommunityBenchmarks,
  formatReceiptsTxt,
  prepareTier2Draft,
  submitDonation,
  submitPostDownloadSurvey,
  withdrawItems,
} from "./telemetry";
import { Arrow, CloseIcon } from "./ui";

type Mode = "save" | "share";
type Stage = "download" | "post" | "compare";

const TOOL_OPTIONS: { id: SurveyToolId; label: string }[] = [
  { id: "chatgpt", label: "ChatGPT" },
  { id: "claude", label: "Claude" },
  { id: "gemini", label: "Gemini" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "perplexity", label: "Perplexity" },
  { id: "copilot_cursor", label: "Copilot / Cursor" },
  { id: "other", label: "Other" },
];

const OFF_OPTIONS: { id: SurveyOffDimension; label: string }[] = [
  { id: "spot_on", label: "Spot on" },
  { id: "volume", label: "Volume" },
  { id: "topics", label: "Topics" },
  { id: "tone", label: "Tone" },
];

const CADENCE_OPTS: Cadence[] = ["multiple_daily", "daily", "few_times_week", "weekly", "occasional"];
const ROLE_OPTS: SurveyRole[] = ["undergrad", "grad", "dev_eng", "non_tech_pro", "researcher", "other"];
const AGE_OPTS: SurveyAgeBand[] = ["18-24", "25-34", "35-44", "45+"];

function defaultToolForBot(bot: SubmissionRecord["detected_chatbot"]): SurveyToolId {
  if (bot === "chatgpt" || bot === "claude" || bot === "gemini") return bot;
  return "other";
}

export function DownloadConsentSheet({
  sub,
  mode,
  displayName,
  hideName,
  onChangeName,
  onToggleHideName,
  onExecuteExport,
  onClose,
}: {
  sub: SubmissionRecord;
  mode: Mode;
  displayName: string;
  hideName: boolean;
  onChangeName: (next: string) => void;
  onToggleHideName: (hide: boolean) => void;
  onExecuteExport: () => Promise<boolean>;
  onClose: () => void;
}) {
  const [stage, setStage] = useState<Stage>("download");
  const [optInTier1, setOptInTier1] = useState(false);
  const [linkMultiAi, setLinkMultiAi] = useState(false);
  const [optInTier2, setOptInTier2] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [lang, setLang] = useState<"en" | "bn">("en");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [receipt, setReceipt] = useState<DonationReceipt | null>(null);
  const [undone, setUndone] = useState(false);
  const [clearedLocal, setClearedLocal] = useState(false);

  const initialDraft = useMemo(() => prepareTier2Draft(sub.data), [sub.data]);
  const [t2Topics, setT2Topics] = useState<string[]>(initialDraft.topics);
  const [t2Prompts, setT2Prompts] = useState<string[]>(initialDraft.repeated_prompts);
  const [previewJson, setPreviewJson] = useState<string>("");

  // Optional 3-tap post-download micro-survey state
  const [fidelity, setFidelity] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [offDim, setOffDim] = useState<SurveyOffDimension>("spot_on");
  const [toolsUsed, setToolsUsed] = useState<SurveyToolId[]>(() => [defaultToolForBot(sub.detected_chatbot)]);
  const [primaryTool, setPrimaryTool] = useState<SurveyToolId>(() => defaultToolForBot(sub.detected_chatbot));
  const [selfCadence, setSelfCadence] = useState<Cadence>(() =>
    sub.data.usage.cadence !== "unknown" ? sub.data.usage.cadence : "daily",
  );
  const [selfRole, setSelfRole] = useState<SurveyRole>("undergrad");
  const [ageBand, setAgeBand] = useState<SurveyAgeBand>("18-24");
  const [surveyBusy, setSurveyBusy] = useState(false);
  const [benchmarks, setBenchmarks] = useState<CommunityBenchmarks | null>(null);

  const turnstileTokenRef = useRef<string | undefined>(undefined);
  const turnstileBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Lazy-load Turnstile ONLY when the user checks the voluntary research box
  useEffect(() => {
    if (!optInTier1 || !STUDY_META.turnstileSiteKey) return;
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
  }, [optInTier1]);

  // Live exact-JSON preview whenever details drawer is open
  useEffect(() => {
    if (!showDetails) return;
    let cancelled = false;
    void buildDonationPayload({
      data: sub.data,
      consentTier: optInTier2 ? 2 : 1,
      linkMultiAi,
      withdrawalTokenHash: "<sha256-of-your-local-delete-code>",
      editTokenHash: "<sha256-of-7-day-edit-token>",
      tier2Reviewed: optInTier2
        ? {
            topics: t2Topics,
            eras: initialDraft.eras,
            repeated_prompts: t2Prompts,
            scrub_hits_count: initialDraft.scrubHitsCount,
          }
        : undefined,
    }).then((payload) => {
      if (!cancelled) setPreviewJson(JSON.stringify(payload, null, 2));
    });
    return () => {
      cancelled = true;
    };
  }, [showDetails, sub.data, optInTier2, linkMultiAi, t2Topics, t2Prompts, initialDraft]);

  const handlePrimaryAction = async () => {
    if (busy) return;
    setBusy(true);
    setErr("");

    // Crucial ethical invariant: Download ALWAYS runs whether the research box is checked or unchecked!
    const exportOk = await onExecuteExport();

    if (!optInTier1) {
      setBusy(false);
      if (exportOk) onClose();
      return;
    }

    const res = await submitDonation({
      data: sub.data,
      consentTier: optInTier2 ? 2 : 1,
      linkMultiAi,
      tier2Reviewed: optInTier2
        ? {
            topics: t2Topics,
            eras: initialDraft.eras,
            repeated_prompts: t2Prompts,
            scrub_hits_count: initialDraft.scrubHitsCount,
          }
        : undefined,
      turnstileToken: turnstileTokenRef.current,
    });

    setBusy(false);
    if (!res.ok) {
      setErr(res.error);
      return;
    }

    setReceipt(res.receipt);
    const savePrefix = exportOk ? "Card saved" : "Donation recorded (tap Save again to retry PNG)";
    setStatusNote(
      res.receipt.preview_only
        ? `${savePrefix}! Local preview receipt created (ERC approval pending, zero upload).`
        : res.alreadyRecorded
          ? `${savePrefix}! Your anonymous donation was already recorded.`
          : `${savePrefix} + donated anonymously! Thank you for helping AI research.`,
    );
    setStage("post");
  };

  const handleUndo = async () => {
    if (!receipt || undone) return;
    const res = await withdrawItems([receipt]);
    if (res.ok) {
      setUndone(true);
      setStatusNote("Donation undone and deleted.");
    } else {
      setErr(res.error);
    }
  };

  const handleDownloadReceipt = () => {
    if (!receipt) return;
    downloadTextFile(
      `ai-wrapped-${CURRENT_YEAR}-receipt-${receipt.id.slice(0, 8)}.txt`,
      formatReceiptsTxt([receipt]),
      "text/plain;charset=utf-8",
    );
  };

  const handleClearBrowserReceipts = () => {
    clearSavedReceiptsFromBrowser();
    setClearedLocal(true);
  };

  const toggleTool = (id: SurveyToolId) => {
    setToolsUsed((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (!next.length) return [id];
      if (!next.includes(primaryTool)) setPrimaryTool(next[0]);
      return next;
    });
  };

  const handleSurveySubmit = async () => {
    if (!receipt || surveyBusy) return;
    setSurveyBusy(true);
    setErr("");
    const answers: MicroSurveyAnswers = {
      survey_fidelity_1_5: fidelity,
      survey_off_dimension: offDim,
      survey_tools_used: toolsUsed,
      survey_primary_tool: primaryTool,
      survey_self_cadence: selfCadence,
      survey_self_role: selfRole,
      survey_age_band: ageBand,
    };
    const res = await submitPostDownloadSurvey(receipt, answers);
    const bench = await fetchCommunityBenchmarks();
    setSurveyBusy(false);
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    setBenchmarks(bench);
    setStage("compare");
  };

  const userCtx = sub.data.research.context_mix;
  const userInt = sub.data.research.intent_mix;
  const bot = chatbotLabel(sub.detected_chatbot, sub.data.meta.chatbot_name);
  const currentCardName = displayNameOrNull(sub.data) ?? displayName.trim();

  return createPortal(
    <div className="dcs-backdrop" data-no-nav role="dialog" aria-modal="true" aria-label="Download card">
      <div className="dcs-scrim" onClick={onClose} />
      <div className="dcs-modal">
        <div className="dcs-head">
          <div>
            <div className="label dcs-eyebrow">
              {stage === "download"
                ? mode === "share"
                  ? "Share 1080px card"
                  : "Save 1080px PNG"
                : stage === "post"
                  ? "Card saved"
                  : "You vs. Community"}
            </div>
            <h3 className="display dcs-title">
              {stage === "download"
                ? "Ready to export."
                : stage === "post"
                  ? "Compare your AI habits?"
                  : "How you stack up."}
            </h3>
          </div>
          <button type="button" className="dcs-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={16} />
          </button>
        </div>

        {stage === "download" && (
          <div className="dcs-body">
            {/* Local-only display name customization */}
            <div className="dcs-name-row">
              <label className="dcs-name-label">
                <span className="label">Name on card (local only)</span>
                <input
                  type="text"
                  className="dcs-input"
                  maxLength={22}
                  placeholder="Optional first name or nickname"
                  value={displayName}
                  onChange={(e) => onChangeName(e.target.value)}
                />
              </label>
              {currentCardName && (
                <button
                  type="button"
                  className={`dcs-pill-toggle${hideName ? " on" : ""}`}
                  onClick={() => onToggleHideName(!hideName)}
                >
                  {hideName ? "Name hidden" : "Hide name"}
                </button>
              )}
            </div>

            {/* 1-Tap Unbundled Voluntary Research Checkbox */}
            <div className={`dcs-consent-box${optInTier1 ? " active" : ""}`}>
              <label className="dcs-check-row">
                <input
                  type="checkbox"
                  checked={optInTier1}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setOptInTier1(checked);
                    if (!checked) {
                      setLinkMultiAi(false);
                      setOptInTier2(false);
                    }
                  }}
                />
                <span>
                  <b>Optional:</b> I'm <b>18+</b> and want to donate my anonymous {CURRENT_YEAR} stats to a university AI
                  research study. <em>My name and chat quotes are NOT sent.</em>
                </span>
              </label>

              <div className="dcs-subrow">
                <button
                  type="button"
                  className="dcs-link-btn"
                  onClick={() => setShowDetails((v) => !v)}
                  aria-expanded={showDetails}
                >
                  {showDetails ? "Hide JSON preview & study info" : "Preview exact JSON, study info & extras (EN / বাংলা)"}
                </button>
                {!STUDY_META.isLive && <span className="dcs-preview-tag">Preview mode (no upload yet)</span>}
              </div>

              {optInTier1 && STUDY_META.turnstileSiteKey && <div ref={turnstileBoxRef} className="dcs-turnstile" />}

              {showDetails && (
                <div className="dcs-details">
                  <div className="dcs-lang-bar">
                    <span className="label">Study &amp; Privacy Notice</span>
                    <div className="dcs-lang-pills">
                      <button type="button" className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>
                        EN
                      </button>
                      <button type="button" className={lang === "bn" ? "on" : ""} onClick={() => setLang("bn")}>
                        বাংলা
                      </button>
                    </div>
                  </div>

                  {lang === "en" ? (
                    <p className="dcs-notice">
                      <b>Controller:</b> {STUDY_META.piName} &amp; {STUDY_META.advisorName}, {STUDY_META.institution} (
                      {STUDY_META.contactEmail}) · <b>ERC:</b> {STUDY_META.ercProtocol}. Stored in{" "}
                      <b>EU Cloudflare D1</b> for non-commercial academic research only (<b>no AI/LLM training</b>).
                      Downloading your card never requires donating. Withdraw anytime before{" "}
                      <b>{STUDY_META.withdrawalCutoff}</b> via <a href="#/withdraw">#/withdraw</a>. Anonymized{" "}
                      <code>k &gt;= 5</code> statistics will be published on OSF; raw text is never published and is purged
                      from D1 within 30 days of study close. <a href="#/terms">Full Terms &amp; Privacy</a>.
                    </p>
                  ) : (
                    <p className="dcs-notice">
                      <b>গবেষণা তথ্য (ডেটা কন্ট্রোলার):</b> {STUDY_META.piName} ও {STUDY_META.advisorName},{" "}
                      {STUDY_META.institution} ({STUDY_META.contactEmail}) · <b>ERC:</b> {STUDY_META.ercProtocol}। আপনার
                      নাম বা চ্যাট কোট পাঠানো হয় না। শুধুমাত্র একাডেমিক গবেষণার জন্য (<b>কোনো AI ট্রেনিং নয়</b>) EU
                      Cloudflare D1-এ সংরক্ষিত হবে। কার্ড ডাউনলোড করতে ডেটা দান বাধ্যতামূলক নয়।{" "}
                      <b>{STUDY_META.withdrawalCutoff}</b>-এর আগে যেকোনো সময় <a href="#/withdraw">#/withdraw</a> থেকে ডেটা
                      মুছে ফেলতে পারবেন। <a href="#/terms">সম্পূর্ণ নীতিমালা</a>।
                    </p>
                  )}

                  {optInTier1 && (
                    <div className="dcs-nested-opts">
                      <label className="dcs-check-row small">
                        <input
                          type="checkbox"
                          checked={linkMultiAi}
                          onChange={(e) => setLinkMultiAi(e.target.checked)}
                        />
                        <span>
                          Store a random link ID in this browser so my ChatGPT, Claude, and Gemini donations can be compared
                          together.
                        </span>
                      </label>

                      <label className="dcs-check-row small">
                        <input
                          type="checkbox"
                          checked={optInTier2}
                          onChange={(e) => setOptInTier2(e.target.checked)}
                        />
                        <span>
                          Also include my scrubbed topic labels &amp; up to 3 repeated prompt patterns (never published
                          verbatim; editable below).
                        </span>
                      </label>

                      {optInTier2 && (
                        <div className="dcs-t2-editor">
                          <div className="dcs-t2-warn">
                            Before confirming, please edit or delete any school, university, company, or unique project
                            names that could identify you.
                          </div>
                          {initialDraft.crisisFlaggedCount > 0 && (
                            <div className="dcs-crisis-note">
                              {initialDraft.crisisFlaggedCount} sensitive snippet(s) were automatically removed locally for
                              your privacy. If you are going through a tough time, free confidential support is available at{" "}
                              <b>findahelpline.com</b>.
                            </div>
                          )}
                          <div className="label" style={{ marginTop: 8 }}>
                            Topic labels
                          </div>
                          {t2Topics.map((topic, idx) => (
                            <input
                              key={idx}
                              type="text"
                              className="dcs-input small"
                              value={topic}
                              maxLength={80}
                              onChange={(e) =>
                                setT2Topics((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                              }
                            />
                          ))}
                          {t2Prompts.length > 0 && (
                            <>
                              <div className="label" style={{ marginTop: 8 }}>
                                Repeated prompt patterns (max 3)
                              </div>
                              {t2Prompts.map((pr, idx) => (
                                <input
                                  key={idx}
                                  type="text"
                                  className="dcs-input small"
                                  value={pr}
                                  maxLength={180}
                                  onChange={(e) =>
                                    setT2Prompts((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                                  }
                                />
                              ))}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="label" style={{ marginTop: 10 }}>
                    Exact JSON sent if you opt in
                  </div>
                  <pre className="dcs-json-pre">{previewJson || "Building preview..."}</pre>
                </div>
              )}
            </div>

            {err && (
              <div className="dcs-err" role="alert">
                {err}
              </div>
            )}

            <button type="button" className="btn lime big dcs-go" disabled={busy} onClick={handlePrimaryAction}>
              {busy
                ? "Rendering card..."
                : optInTier1
                  ? mode === "share"
                    ? "Donate & Share Card"
                    : "Donate & Download PNG"
                  : mode === "share"
                    ? "Share Card"
                    : "Download PNG"}
              {!busy && <Arrow dir={mode === "share" ? "up" : "down"} />}
            </button>
          </div>
        )}

        {stage === "post" && receipt && (
          <div className="dcs-body">
            <div className="dcs-saved-banner">
              <div>{statusNote}</div>
              <div className="dcs-receipt-actions">
                {!undone && (
                  <button type="button" className="dcs-mini-btn" onClick={handleUndo}>
                    Undo donation
                  </button>
                )}
                <button type="button" className="dcs-mini-btn lime" onClick={handleDownloadReceipt}>
                  Download Receipt (.txt)
                </button>
                {!clearedLocal ? (
                  <button
                    type="button"
                    className="dcs-mini-btn"
                    onClick={handleClearBrowserReceipts}
                    title="Recommended on university lab or shared computers after saving your .txt receipt"
                  >
                    Clear browser receipts
                  </button>
                ) : (
                  <span className="dcs-mini-done">Browser receipts cleared</span>
                )}
              </div>
              <div className="dcs-receipt-hint">
                Shared PC? Download your <code>.txt</code> delete code first, then click Clear browser receipts. Lost codes
                cannot be recovered because we store zero email or name.
              </div>
            </div>

            {!undone && (
              <div className="dcs-survey">
                <div className="dcs-survey-q">
                  <div className="label">1. How accurate was {bot}'s summary? (1 to 5)</div>
                  <div className="dcs-chip-row">
                    {([1, 2, 3, 4, 5] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`dcs-chip${fidelity === n ? " on" : ""}`}
                        onClick={() => setFidelity(n)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="dcs-chip-row" style={{ marginTop: 6 }}>
                    {OFF_OPTIONS.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        className={`dcs-chip sm${offDim === o.id ? " on" : ""}`}
                        onClick={() => setOffDim(o.id)}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="dcs-survey-q">
                  <div className="label">2. AI tools you used regularly in {CURRENT_YEAR}</div>
                  <div className="dcs-chip-row">
                    {TOOL_OPTIONS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`dcs-chip sm${toolsUsed.includes(t.id) ? " on" : ""}`}
                        onClick={() => toggleTool(t.id)}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="dcs-survey-q">
                  <div className="label">3. Your cadence, role &amp; age band</div>
                  <div className="dcs-chip-row">
                    {CADENCE_OPTS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`dcs-chip sm${selfCadence === c ? " on" : ""}`}
                        onClick={() => setSelfCadence(c)}
                      >
                        {CADENCE_LABEL[c]}
                      </button>
                    ))}
                  </div>
                  <div className="dcs-chip-row" style={{ marginTop: 6 }}>
                    {ROLE_OPTS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`dcs-chip sm${selfRole === r ? " on" : ""}`}
                        onClick={() => setSelfRole(r)}
                      >
                        {SURVEY_ROLE_LABEL[r]}
                      </button>
                    ))}
                  </div>
                  <div className="dcs-chip-row" style={{ marginTop: 6 }}>
                    {AGE_OPTS.map((a) => (
                      <button
                        key={a}
                        type="button"
                        className={`dcs-chip sm${ageBand === a ? " on" : ""}`}
                        onClick={() => setAgeBand(a)}
                      >
                        {SURVEY_AGE_LABEL[a]}
                      </button>
                    ))}
                  </div>
                </div>

                {err && <div className="dcs-err">{err}</div>}

                <div className="dcs-post-acts">
                  <button
                    type="button"
                    className="btn lime"
                    disabled={surveyBusy}
                    onClick={handleSurveySubmit}
                    style={{ flex: 1 }}
                  >
                    {surveyBusy ? "Loading stats..." : "See how I compare"} <Arrow />
                  </button>
                  <button type="button" className="btn ghost" onClick={onClose}>
                    Skip
                  </button>
                </div>
              </div>
            )}

            {undone && (
              <button type="button" className="btn" onClick={onClose}>
                Done
              </button>
            )}
          </div>
        )}

        {stage === "compare" && benchmarks && (
          <div className="dcs-body">
            <div className="label dcs-bench-badge">
              {benchmarks.source === "live_d1"
                ? `Live anonymous community (N = ${benchmarks.sample_size})`
                : "NBER / Clio research baseline (live community stats unlock once N >= 5)"}
            </div>

            <div className="dcs-bench-card">
              <div className="label">Work vs. Academic vs. Personal</div>
              {(
                [
                  ["Work", userCtx?.work_pct ?? null, benchmarks.context_mix.work_pct],
                  ["Academic", userCtx?.academic_pct ?? null, benchmarks.context_mix.academic_pct],
                  ["Personal", userCtx?.personal_pct ?? null, benchmarks.context_mix.personal_pct],
                ] as const
              ).map(([lbl, you, avg]) => (
                <div className="dcs-bar-row" key={lbl}>
                  <div className="dcs-bar-head">
                    <span>{lbl}</span>
                    <span>
                      You: <b>{you !== null ? `${you}%` : "N/A"}</b> · Avg: <b>{avg}%</b>
                    </span>
                  </div>
                  <div className="dcs-bar-track">
                    {you !== null && <i className="you" style={{ width: `${you}%` }} />}
                    <i className="avg" style={{ width: `${avg}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="dcs-bench-card">
              <div className="label">Asking vs. Doing vs. Expressing (NBER Taxonomy)</div>
              {(
                [
                  ["Asking (info/advice)", userInt?.asking_pct ?? null, benchmarks.intent_mix.asking_pct],
                  ["Doing (build/edit)", userInt?.doing_pct ?? null, benchmarks.intent_mix.doing_pct],
                  ["Expressing (vent/reflect)", userInt?.expressing_pct ?? null, benchmarks.intent_mix.expressing_pct],
                ] as const
              ).map(([lbl, you, avg]) => (
                <div className="dcs-bar-row" key={lbl}>
                  <div className="dcs-bar-head">
                    <span>{lbl}</span>
                    <span>
                      You: <b>{you !== null ? `${you}%` : "N/A"}</b> · Avg: <b>{avg}%</b>
                    </span>
                  </div>
                  <div className="dcs-bar-track">
                    {you !== null && <i className="you" style={{ width: `${you}%` }} />}
                    <i className="avg" style={{ width: `${avg}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="dcs-bench-stats">
              <div>
                <span className="label">Your AI stack</span>
                <b>
                  {toolsUsed.length} {toolsUsed.length === 1 ? "tool" : "tools"}
                </b>
                <small>Avg: {benchmarks.avg_tools_used} tools</small>
              </div>
              <div>
                <span className="label">Your collab mode</span>
                <b style={{ fontSize: 15 }}>
                  {COLLABORATION_LABEL[sub.data.research.collaboration_mode] || "Mixed"}
                </b>
                <small>{bot}</small>
              </div>
            </div>

            <div className="dcs-post-acts">
              <a href="#/audit" className="btn ghost" onClick={onClose} style={{ flex: 1 }}>
                Check real export logs
              </a>
              <button type="button" className="btn lime" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
