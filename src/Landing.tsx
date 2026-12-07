import { useMemo, useRef, useState } from "react";
import { BRAND_THEMES } from "./brands";
import { parseWrappedJson, peekMetaFromRaw } from "./parser";
import { REPAIR_PROMPT, WRAPPED_PROMPT } from "./prompt";
import { recordSubmission } from "./research";
import {
  CHATBOTS,
  CURRENT_YEAR,
  PLAN_LABELS,
  chatbotLabel,
  sampleForBot,
  type ChatbotId,
  type PlanTier,
  type SubmissionRecord,
} from "./schema";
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

const ARCHETYPES = [
  "THE 2 AM CODE HOSTAGE",
  "CHIEF APOLOGIZER",
  "POLITE OVERTHINKER",
  "RABBIT HOLE ARCHITECT",
  "DEBUGGING BESTIE",
  "MIDNIGHT PHILOSOPHER",
  "CTRL+C CONFIDANT",
  "FACT-CHECK MENACE",
  "CHAOTIC NEUTRAL PROMPTER",
  "EXISTENTIAL SPEEDRUNNER",
];

const THEME_PREVIEW_BOTS: ChatbotId[] = ["chatgpt", "claude", "gemini", "deepseek", "perplexity", "copilot", "grok"];

export function Landing({
  saved,
  onUnwrap,
}: {
  saved: SubmissionRecord | null;
  onUnwrap: (record: SubmissionRecord) => void;
}) {
  const studioRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [rawJson, setRawJson] = useState("");
  const [chatbotOverride, setChatbotOverride] = useState<ChatbotId | null>(null);
  const [planOverride, setPlanOverride] = useState<PlanTier | null>(null);
  const [showAdjust, setShowAdjust] = useState(false);
  const [err, setErr] = useState("");
  const [repairCopied, setRepairCopied] = useState(false);
  const [limitedPrompt, setLimitedPrompt] = useState<SubmissionRecord | null>(null);

  const detected = useMemo(() => peekMetaFromRaw(rawJson), [rawJson]);
  const effectiveBot: ChatbotId = chatbotOverride ?? detected.chatbot ?? "chatgpt";
  const effectivePlan: PlanTier = planOverride ?? detected.plan ?? "unknown";
  const hasDetected = detected.chatbot !== null;

  const scrollToStudio = () => {
    studioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(WRAPPED_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    } catch {
      setShowPrompt(true);
    }
  };

  const copyRepair = async () => {
    try {
      await navigator.clipboard.writeText(REPAIR_PROMPT);
      setRepairCopied(true);
      setTimeout(() => setRepairCopied(false), 2600);
    } catch {
      /* ignore */
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setLimitedPrompt(null);
    const res = parseWrappedJson(rawJson);
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    const finalBot = chatbotOverride ?? res.data.meta.chatbot_self_id;
    const finalPlan = planOverride ?? res.data.meta.plan_tier;
    const rec = recordSubmission(res.data, finalBot, finalPlan);
    if (res.limitedHistory) {
      setLimitedPrompt(rec);
      return;
    }
    onUnwrap(rec);
  };

  const fillSample = (bot: ChatbotId) => {
    setRawJson(JSON.stringify(sampleForBot(bot).data, null, 2));
    setChatbotOverride(null);
    setPlanOverride(null);
    setErr("");
    setLimitedPrompt(null);
  };

  const cards = [
    { bg: "var(--cobalt)", fg: "var(--paper)", k: "Archetype", v: "🦉", s: "your 2026 AI persona" },
    { bg: "var(--tangerine)", fg: "var(--ink)", k: "Swears", v: "19", s: "and 43 apologies" },
    { bg: "var(--ink)", fg: "var(--lime)", k: "Peak hour", v: "2AM", s: "when the spirals hit" },
    { bg: "var(--pink)", fg: "var(--ink)", k: "Chats", v: "~614", s: "one year, zero filter" },
  ];

  return (
    <div className="page landing">
      <div className="wrap nav">
        <Logo />
        <div className="nav-links">
          <a href="#/about" className="nav-text label">
            About
          </a>
          <a href="#/sample/chatgpt" className="navcta label">
            Sample <Arrow size={14} />
          </a>
        </div>
      </div>

      <main className="wrap lhero">
        <div className="lcopy">
          <div className="label kicker">
            1 JAN – DEC {CURRENT_YEAR} · CHATGPT, CLAUDE, GEMINI, GROK &amp; MORE
          </div>
          <h1 className="display">
            One year.
            <br />
            Zero filter.
          </h1>
          <p className="lead">
            Every 2 AM panic prompt, apology to a robot, coding rabbit hole, and favorite obsession from{" "}
            <b>{CURRENT_YEAR}</b> — unpacked into a custom-themed story for your AI. Copy one prompt, paste the reply,
            done.
          </p>
          <div className="lctas">
            <button type="button" className="btn big" onClick={scrollToStudio}>
              Unwrap {CURRENT_YEAR} <Arrow />
            </button>
            {saved ? (
              <a href="#/story" className="btn ghost big2">
                Open my Wrapped
              </a>
            ) : (
              <a href="#/sample/chatgpt" className="btn ghost big2">
                Preview sample
              </a>
            )}
          </div>
          <div className="label hint">Takes 15 seconds · auto-detects your AI &amp; plan · zero personal info</div>
        </div>

        <a href="#/sample/chatgpt" className="fan" aria-label="Preview a sample AI Wrapped story">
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
            <span className="playlab">Preview sample</span>
            <Arrow size={26} />
          </span>
        </a>
      </main>

      {/* Per-AI intro theme showcase strip */}
      <section className="wrap theme-strip" aria-label="Preview intro themes by AI">
        <div className="label" style={{ opacity: 0.7 }}>
          CUSTOM INTRO THEME PER AI — TAP TO PREVIEW
        </div>
        <div className="theme-pills">
          {THEME_PREVIEW_BOTS.map((id) => {
            const theme = BRAND_THEMES[id];
            const BrandLogo = theme.Logo;
            return (
              <a
                key={id}
                href={`#/sample/${id}`}
                className="theme-pill"
                style={{ "--t-accent": theme.accent, "--t-bg": theme.introBgColor } as React.CSSProperties}
              >
                <span className="theme-dot">
                  <BrandLogo size={16} />
                </span>
                <span>{theme.name}</span>
              </a>
            );
          })}
        </div>
      </section>

      {/* Frictionless 2-step studio */}
      <section ref={studioRef} id="unwrap" className="wrap studio-section" aria-labelledby="unwrap-heading">
        <div className="unwrap-grid">
          <div className="step-card step-one">
            <div className="label step-tag">STEP 01 · COPY THE PROMPT</div>
            <h2 id="unwrap-heading" className="display step-h">
              Ask your AI for the receipts.
            </h2>
            <p className="step-copy">
              Paste this prompt into <b>ChatGPT, Claude, Gemini, DeepSeek, Perplexity, Copilot, or Grok</b>. It scans
              back to 1 January, detects your AI &amp; plan automatically, refuses to fake counts, and scrubs all
              personal info.
            </p>
            <div className="step-actions">
              <button type="button" className="btn lime copy-btn" onClick={copyPrompt}>
                {copied ? (
                  <>
                    <CheckIcon /> Copied! Paste in your chatbot
                  </>
                ) : (
                  <>
                    <CopyIcon /> Copy {CURRENT_YEAR} prompt
                  </>
                )}
              </button>
              <button
                type="button"
                className="btn ghost small-btn"
                onClick={() => setShowPrompt((v) => !v)}
                aria-expanded={showPrompt}
              >
                {showPrompt ? "Hide prompt" : "View prompt"}
              </button>
            </div>
            <div className="label step-tip">Tip: Make sure chat history / memory is turned on in your chatbot settings.</div>
            {showPrompt && (
              <pre className="prompt-preview" tabIndex={0}>
                {WRAPPED_PROMPT}
              </pre>
            )}
          </div>

          <form className="step-card step-two" onSubmit={handleSubmit}>
            <div className="label step-tag">STEP 02 · PASTE &amp; UNWRAP</div>
            <h2 className="display step-h">Drop the reply here.</h2>

            <label className="paste-wrap">
              <div className="paste-head">
                <span className="label">AI JSON reply</span>
                <div style={{ display: "flex", gap: 10 }}>
                  <button type="button" className="label paste-sample" onClick={() => fillSample("chatgpt")}>
                    Sample ChatGPT
                  </button>
                  <button type="button" className="label paste-sample" onClick={() => fillSample("claude")}>
                    Sample Claude
                  </button>
                  <button type="button" className="label paste-sample" onClick={() => fillSample("gemini")}>
                    Sample Gemini
                  </button>
                </div>
              </div>
              <textarea
                className="paste-area"
                rows={7}
                placeholder='Paste everything your chatbot returned (```json { ... } ```) — your AI, plan, and intro theme are detected automatically.'
                value={rawJson}
                onChange={(e) => {
                  setRawJson(e.target.value);
                  setChatbotOverride(null);
                  setPlanOverride(null);
                  setErr("");
                  setLimitedPrompt(null);
                }}
              />
            </label>

            {/* Auto-detected badge + optional 1-click override if AI couldn't tell its plan */}
            <div className="detect-bar">
              <div className="detect-info">
                <span className="label" style={{ opacity: 0.7 }}>
                  {hasDetected ? "Detected from JSON" : "Auto-detects AI & plan from JSON"}
                </span>
                {hasDetected && (
                  <div className="detect-vals">
                    <span className="dchip">{chatbotLabel(effectiveBot)}</span>
                    <span className="dchip">
                      {detected.planNote && !planOverride ? detected.planNote : PLAN_LABELS[effectivePlan]}
                    </span>
                  </div>
                )}
              </div>
              <button
                type="button"
                className="label paste-sample"
                onClick={() => setShowAdjust((v) => !v)}
              >
                {showAdjust ? "Hide override" : hasDetected ? "Adjust" : "Pick manually"}
              </button>
            </div>

            {(showAdjust || (hasDetected && effectivePlan === "unknown")) && (
              <div className="quick-taps">
                <div className="tap-group">
                  <span className="label">Chatbot (auto-filled from JSON)</span>
                  <div className="tap-pills" role="radiogroup" aria-label="Chatbot used">
                    {CHATBOTS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        role="radio"
                        aria-checked={effectiveBot === b.id}
                        className={`tpill${effectiveBot === b.id ? " on" : ""}`}
                        onClick={() => setChatbotOverride(b.id)}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="tap-group">
                  <span className="label">
                    {hasDetected && effectivePlan === "unknown"
                      ? "Your AI couldn't see your plan — tap one (optional)"
                      : "Plan (auto-filled from JSON)"}
                  </span>
                  <div className="tap-pills" role="radiogroup" aria-label="Account plan">
                    {(["free", "paid", "team_enterprise", "unknown"] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        role="radio"
                        aria-checked={effectivePlan === tier}
                        className={`tpill${effectivePlan === tier ? " on" : ""}`}
                        onClick={() => setPlanOverride(tier)}
                      >
                        {tier === "unknown" ? "Skip" : PLAN_LABELS[tier]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {err && (
              <div className="err-box" role="alert">
                <div>{err}</div>
                <button type="button" className="btn ghost small-btn" onClick={copyRepair}>
                  {repairCopied ? "Fix prompt copied ✓" : "Copy quick fix prompt"}
                </button>
              </div>
            )}

            {limitedPrompt && (
              <div className="warn-box" role="status">
                <div className="body" style={{ fontSize: 16 }}>
                  Your chatbot said it couldn't see your past {CURRENT_YEAR} chats (memory or history may be turned off).
                </div>
                <p style={{ margin: "6px 0 12px", fontSize: 14 }}>
                  Turn on Chat History / Memory in your chatbot settings and try again for a full Wrapped — or continue anyway.
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button type="button" className="btn small-btn" onClick={() => onUnwrap(limitedPrompt)}>
                    Show it anyway <Arrow size={15} />
                  </button>
                  <a href="#/sample/chatgpt" className="btn ghost small-btn">
                    Preview sample
                  </a>
                </div>
              </div>
            )}

            <div className="submit-row">
              <button type="submit" className="btn big unwrap-go">
                Unwrap my {CURRENT_YEAR} <Arrow />
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="lstats wrap">
        <div>
          <b className="display">15s</b>
          <span>copy one prompt, paste the reply, unwrap</span>
        </div>
        <div>
          <b className="display">8 AIs</b>
          <span>custom logo &amp; grainy sphere intro theme per chatbot</span>
        </div>
        <div>
          <b className="display">0 PII</b>
          <span>no names, no emails, no private chat uploads</span>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="label" style={{ color: "var(--lime)" }}>
            Every day of {CURRENT_YEAR}
          </div>
          <p className="sub">From January quick lookups to December 2 AM spirals — see how you actually used AI.</p>
          <YearHeat />
        </div>
        <div className="names" aria-hidden>
          {[...ARCHETYPES, ...ARCHETYPES].map((n, i) => (
            <span key={i}>{n}</span>
          ))}
        </div>
      </section>

      <footer className="wrap footer footer-flex">
        <span>AI Wrapped {CURRENT_YEAR} · Works with ChatGPT, Claude, Gemini, DeepSeek, Perplexity, Copilot &amp; Grok.</span>
        <span className="footer-links">
          <a href="#/about">About &amp; Privacy</a>
          <a href="#/sample/chatgpt">Sample Wrapped</a>
          <a href="#/research">Research Vault</a>
        </span>
      </footer>
    </div>
  );
}
