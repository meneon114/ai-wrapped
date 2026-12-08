import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { copyTextSafe } from "./inAppBrowser";
import { parseWrappedJson, peekMetaFromRaw, sanitizeDisplayName } from "./parser";
import { MEMORY_REMINDER_PROMPT, REPAIR_PROMPT, WRAPPED_PROMPT } from "./prompt";
import { recordSubmission } from "./research";
import { CURRENT_YEAR, type SubmissionRecord, type WrappedPayload } from "./schema";
import { RECEIPTS_CHANGED_EVENT, loadReceipts, pingFunnelMilestone } from "./telemetry";
import { Arrow, CheckIcon, CopyIcon } from "./ui";

export function Logo() {
  return (
    <a href="#/" className="logo">
      <i>AI</i>AI WRAPPED <small>{CURRENT_YEAR}</small>
    </a>
  );
}

function YearHeat() {
  const cells = useMemo(() => {
    const start = new Date(`${CURRENT_YEAR}-01-01T00:00:00`);
    const out: number[] = Array(start.getDay()).fill(-1);
    let idx = 0;
    for (let d = new Date(start); d.getFullYear() === CURRENT_YEAR; d.setDate(d.getDate() + 1)) {
      const m = d.getMonth();
      const wave = Math.sin(idx * 0.27) * 0.5 + Math.cos(idx * 0.11 + m) * 0.5;
      const season = m === 3 || m === 9 || m === 10 ? 0.55 : m === 5 || m === 6 ? -0.15 : 0.15;
      const score = wave + season;
      out.push(score < -0.25 ? 0 : score < 0.2 ? 1 : score < 0.65 ? 2 : score < 1.0 ? 3 : 4);
      idx++;
    }
    return out;
  }, []);
  const lvl = (v: number) => (v <= 0 ? "" : `l${v}`);
  return (
    <div className="heat" aria-label={`Every day of ${CURRENT_YEAR}`} role="img">
      {cells.map((v, i) => (
        <i key={i} className={lvl(v)} style={v < 0 ? { visibility: "hidden" } : undefined} />
      ))}
    </div>
  );
}

const HABIT_TAGS = [
  "FIX THIS ERROR",
  "MAKE IT SHORTER",
  "REWRITE THIS",
  "CHECK MY MATH",
  "ARE YOU SURE?",
  "WAIT TRY AGAIN",
  "EXPLAIN LIKE I'M 5",
  "SORRY MY BAD",
  "ONE MORE QUESTION",
  "WHY DOES THIS BREAK",
];

export function Landing({
  saved,
  onUnwrap,
}: {
  saved: SubmissionRecord | null;
  onUnwrap: (record: SubmissionRecord) => void;
}) {
  const studioRef = useRef<HTMLElement>(null);
  const pasteRef = useRef<HTMLTextAreaElement>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [stepDir, setStepDir] = useState<1 | -1>(1);
  const [copied, setCopied] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [rawJson, setRawJson] = useState("");
  const [nameOverride, setNameOverride] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [err, setErr] = useState("");
  const [repairCopied, setRepairCopied] = useState(false);
  const [showRepairText, setShowRepairText] = useState(false);
  const [memoryCopied, setMemoryCopied] = useState(false);
  const [showMemoryText, setShowMemoryText] = useState(false);
  const [limitedPrompt, setLimitedPrompt] = useState<{ data: WrappedPayload; sparse: boolean } | null>(null);
  const [hasReceipts, setHasReceipts] = useState(() => loadReceipts().length > 0);

  const goStep = (next: 1 | 2) => {
    if (next === step) return;
    setStepDir(next > step ? 1 : -1);
    setStep(next);
  };

  useEffect(() => {
    const sync = () => setHasReceipts(loadReceipts().length > 0);
    window.addEventListener(RECEIPTS_CHANGED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(RECEIPTS_CHANGED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const detected = useMemo(() => peekMetaFromRaw(rawJson), [rawJson]);
  const hasPaste = rawJson.trim().length > 10;

  useEffect(() => {
    if (!nameTouched) {
      setNameOverride(detected.displayName ?? "");
    }
  }, [detected.displayName, nameTouched]);

  const scrollToStudio = () => {
    studioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const copyPrompt = async () => {
    const ok = await copyTextSafe(WRAPPED_PROMPT);
    if (ok) {
      setCopied(true);
      pingFunnelMilestone("prompt_copy");
      window.setTimeout(() => {
        setStepDir(1);
        setStep(2);
        window.setTimeout(() => pasteRef.current?.focus({ preventScroll: true }), 320);
      }, 520);
      window.setTimeout(() => setCopied(false), 2400);
    } else {
      setShowPrompt(true);
    }
  };

  const copyRepair = async () => {
    const ok = await copyTextSafe(REPAIR_PROMPT);
    if (ok) {
      setRepairCopied(true);
      setTimeout(() => setRepairCopied(false), 2600);
    } else {
      setShowRepairText(true);
    }
  };

  const copyMemoryReminder = async () => {
    const ok = await copyTextSafe(MEMORY_REMINDER_PROMPT);
    if (ok) {
      setMemoryCopied(true);
      setTimeout(() => setMemoryCopied(false), 2800);
    } else {
      setShowMemoryText(true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setLimitedPrompt(null);
    setShowRepairText(false);
    setShowMemoryText(false);
    const res = parseWrappedJson(rawJson);
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    const finalName = nameTouched ? sanitizeDisplayName(nameOverride) : res.data.local_profile.display_name;
    const finalData = {
      ...res.data,
      local_profile: { display_name: finalName },
    };
    if (res.limitedHistory || res.sparseHistory) {
      pingFunnelMilestone("unwrap_limited_history", finalData.meta.chatbot_id, finalData.meta.coverage);
      setLimitedPrompt({ data: finalData, sparse: res.sparseHistory });
      return;
    }
    const rec = recordSubmission(finalData);
    pingFunnelMilestone("unwrap_local", finalData.meta.chatbot_id, finalData.meta.coverage);
    onUnwrap(rec);
  };

  const cards = [
    { bg: "var(--cobalt)", fg: "var(--paper)", k: "Awards", v: "3", s: "nobody voted, your chats decided" },
    { bg: "var(--tangerine)", fg: "var(--ink)", k: "Swears", v: "14", s: "and zero apologies" },
    { bg: "var(--ink)", fg: "var(--lime)", k: "Peak hour", v: "2AM", s: "when the real questions hit" },
    { bg: "var(--pink)", fg: "var(--ink)", k: "Prompts", v: "1.9k", s: "and counting" },
  ];

  return (
    <div className="page landing">
      <a href="#unwrap" className="skip-link label">
        Skip to unwrap studio
      </a>
      <header className="wrap nav">
        <Logo />
        <div className="nav-links">
          <a href="#/about" className="nav-text label">
            About
          </a>
          {saved ? (
            <a href="#/story" className="navcta label">
              Replay <Arrow size={14} />
            </a>
          ) : (
            <button type="button" className="navcta label" onClick={scrollToStudio}>
              Unwrap <Arrow size={14} />
            </button>
          )}
        </div>
      </header>

      <main className="wrap lhero">
        <div className="lcopy">
          <h1 className="display">
            One year.
            <br />
            Zero filter.
          </h1>
          <p className="lead">
            Every 2 AM panic prompt, argument with a bot, unfinished side project, and apology to software from{" "}
            <b>{CURRENT_YEAR}</b>, packed into one story. Your own card waits at the end.
          </p>
          <div className="lctas">
            <button type="button" className="btn big" onClick={scrollToStudio}>
              Unwrap {CURRENT_YEAR} <Arrow />
            </button>
            {saved && (
              <a href="#/story/card" className="btn ghost big2">
                Skip to my card
              </a>
            )}
          </div>
          <div className="label hint">Takes about 3 minutes · tap to skip</div>
        </div>

        <button type="button" className="fan" onClick={scrollToStudio} aria-label="Start your 2026 AI Wrapped">
          {cards.map((c, i) => (
            <div key={c.k} className={`mini m${i}`} style={{ background: c.bg, color: c.fg }}>
              <div className="bars">
                <i />
                <i />
                <i />
                <i />
              </div>
              <div className="label">{c.k}</div>
              <div className="display v">{c.v}</div>
              <div className="body s">{c.s}</div>
            </div>
          ))}
          <span className="play" aria-hidden>
            <span className="playlab">Unwrap {CURRENT_YEAR}</span>
            <Arrow size={26} />
          </span>
        </button>
      </main>

      <section ref={studioRef} id="unwrap" className="wrap studio-section" aria-labelledby="unwrap-heading">
        <div className="unwrap-morph-shell">
          <div className="unwrap-stepper" role="tablist" aria-label="Unwrap steps">
            <button
              type="button"
              role="tab"
              aria-selected={step === 1}
              className={`unwrap-step-tab label${step === 1 ? " on" : ""}`}
              onClick={() => goStep(1)}
            >
              <span>01</span> Copy prompt
            </button>
            <span className="unwrap-step-arrow" aria-hidden>
              <Arrow size={14} />
            </span>
            <button
              type="button"
              role="tab"
              aria-selected={step === 2}
              className={`unwrap-step-tab label${step === 2 ? " on" : ""}`}
              onClick={() => goStep(2)}
            >
              <span>02</span> Paste reply
            </button>
          </div>

          <MotionConfig reducedMotion="user">
            <div className="unwrap-morph-stage">
              <AnimatePresence mode="wait" initial={false} custom={stepDir}>
                {step === 1 ? (
                  <motion.div
                    key="step-1"
                    className="step-card step-one"
                    initial={{ opacity: 0, x: stepDir * 44, scale: 0.96, rotateY: stepDir * -6 }}
                    animate={{ opacity: 1, x: 0, scale: 1, rotateY: 0 }}
                    exit={{ opacity: 0, x: stepDir * -44, scale: 0.96, rotateY: stepDir * 6 }}
                    transition={{ type: "spring", stiffness: 360, damping: 29, mass: 0.85 }}
                  >
                    <h2 id="unwrap-heading" className="display step-h">
                      1. Copy the prompt.
                    </h2>
                    <p className="step-copy">
                      Paste this into <b>ChatGPT, Claude, or Gemini</b>. Once it replies, drop the JSON right here.
                    </p>
                    <div className="step-actions">
                      <button type="button" className="btn lime copy-btn" onClick={copyPrompt}>
                        {copied ? (
                          <>
                            <CheckIcon /> Copied! Opening paste...
                          </>
                        ) : (
                          <>
                            <CopyIcon /> Copy {CURRENT_YEAR} prompt
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() => setShowPrompt((v) => !v)}
                        aria-expanded={showPrompt}
                      >
                        {showPrompt ? "Hide prompt" : "View prompt"}
                      </button>
                    </div>
                    <div className="step-foot-row">
                      <span className="step-tip">Make sure chat history or memory is on in settings.</span>
                      <button type="button" className="step-skip-link label" onClick={() => goStep(2)}>
                        Already copied? Paste reply <Arrow size={13} />
                      </button>
                    </div>
                    {showPrompt && (
                      <pre className="prompt-preview" tabIndex={0}>
                        {WRAPPED_PROMPT}
                      </pre>
                    )}
                  </motion.div>
                ) : (
                  <motion.form
                    key="step-2"
                    className="step-card step-two"
                    onSubmit={handleSubmit}
                    initial={{ opacity: 0, x: stepDir * 44, scale: 0.96, rotateY: stepDir * -6 }}
                    animate={{ opacity: 1, x: 0, scale: 1, rotateY: 0 }}
                    exit={{ opacity: 0, x: stepDir * -44, scale: 0.96, rotateY: stepDir * 6 }}
                    transition={{ type: "spring", stiffness: 360, damping: 29, mass: 0.85 }}
                  >
                    <div className="step-two-head">
                      <h2 id="unwrap-heading" className="display step-h">
                        2. Paste the reply.
                      </h2>
                      <button type="button" className="step-back-pill label" onClick={() => goStep(1)}>
                        <Arrow dir="left" size={12} /> Copy prompt
                      </button>
                    </div>

                    <div className="paste-wrap">
                      <label htmlFor="paste-json-area" className="label paste-label">
                        AI JSON reply
                      </label>
                      <textarea
                        ref={pasteRef}
                        id="paste-json-area"
                        className="paste-area"
                        rows={7}
                        placeholder='Paste everything your AI returned (```json { ... } ```).'
                        value={rawJson}
                        onChange={(e) => {
                          setRawJson(e.target.value);
                          setErr("");
                          setLimitedPrompt(null);
                        }}
                      />
                    </div>

                    {hasPaste && (
                      <label className="local-name-field">
                        <span className="label" style={{ opacity: 0.72 }}>
                          Name on your card (optional, stays local)
                        </span>
                        <input
                          type="text"
                          className="local-name-input"
                          maxLength={22}
                          placeholder="First name or nickname (leave blank to skip)"
                          value={nameOverride}
                          onChange={(e) => {
                            setNameTouched(true);
                            setNameOverride(e.target.value);
                          }}
                        />
                      </label>
                    )}

                    {err && (
                      <div className="err-box" role="alert">
                        <div>{err}</div>
                        <button type="button" className="btn ghost small-btn" onClick={copyRepair}>
                          {repairCopied ? "Fix prompt copied" : "Copy quick fix prompt"}
                        </button>
                        {showRepairText && (
                          <pre className="prompt-preview" tabIndex={0}>
                            {REPAIR_PROMPT}
                          </pre>
                        )}
                      </div>
                    )}

                    {limitedPrompt && (
                      <div className="warn-box" role="status">
                        <div className="body" style={{ fontSize: 16 }}>
                          {limitedPrompt.sparse ? "Your AI returned mostly empty data." : "Your AI saw very little chat history."}
                        </div>
                        <p style={{ margin: "6px 0 12px", fontSize: 14, lineHeight: 1.48 }}>
                          It probably skipped checking your chat memory. Go back to the same chat and remind it:{" "}
                          <b>"You have memory access, why didn't you look into it?"</b> Then paste the updated reply here.
                        </p>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                          <button type="button" className="btn small-btn" onClick={copyMemoryReminder}>
                            {memoryCopied ? (
                              <>
                                <CheckIcon size={15} /> Reminder copied!
                              </>
                            ) : (
                              <>
                                <CopyIcon size={15} /> Copy memory reminder
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            className="btn ghost small-btn"
                            onClick={() => {
                              const rec = recordSubmission(limitedPrompt.data);
                              onUnwrap(rec);
                            }}
                          >
                            Show it anyway <Arrow size={15} />
                          </button>
                        </div>
                        {showMemoryText && (
                          <pre className="prompt-preview" style={{ marginTop: 10 }} tabIndex={0}>
                            {MEMORY_REMINDER_PROMPT}
                          </pre>
                        )}
                      </div>
                    )}

                    <div className="submit-row">
                      <button type="submit" className="btn big unwrap-go">
                        Unwrap {CURRENT_YEAR} <Arrow />
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </MotionConfig>
        </div>
      </section>

      <section className="lstats wrap">
        <div>
          <b className="display">20+</b>
          <span>slides of stats, quizzes, receipts and awards</span>
        </div>
        <div>
          <b className="display">3 min</b>
          <span>interactive story built from your real chats</span>
        </div>
        <div>
          <b className="display">1080px</b>
          <span>poster, grain, and bento cards ready to post</span>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="band-top">
            <div>
              <h2 className="display band-h">Every day of {CURRENT_YEAR}.</h2>
              <p className="sub">One square per day. The brighter it is, the more you asked.</p>
            </div>
            <button type="button" className="btn lime" onClick={scrollToStudio}>
              Unwrap {CURRENT_YEAR} <Arrow />
            </button>
          </div>
          <YearHeat />
        </div>
        <div className="names" aria-hidden>
          {[...HABIT_TAGS, ...HABIT_TAGS].map((n, i) => (
            <span key={i}>{n}</span>
          ))}
        </div>
      </section>

      <footer className="wrap footer footer-flex">
        <span>AI Wrapped {CURRENT_YEAR}. 100% local by default.</span>
        <span className="footer-links">
          <a href="#/about">About</a>
          <a href="#/terms">Terms &amp; Privacy</a>
          {hasReceipts && <a href="#/withdraw">Withdraw Data</a>}
          <a href="#/research">Research</a>
        </span>
      </footer>
    </div>
  );
}
