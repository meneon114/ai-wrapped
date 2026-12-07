import { useMemo, useRef, useState } from "react";
import { BRAND_THEMES } from "./brands";
import { parseWrappedJson, peekMetaFromRaw } from "./parser";
import { REPAIR_PROMPT, WRAPPED_PROMPT } from "./prompt";
import { recordSubmission } from "./research";
import {
  CURRENT_YEAR,
  PLAN_LABELS,
  PRIMARY_CHATBOTS,
  chatbotLabel,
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

const HABIT_TAGS = [
  "FIX THIS ERROR",
  "MAKE IT SHORTER",
  "SORRY MY BAD",
  "EXPLAIN LIKE I'M 5",
  "ARE YOU SURE?",
  "WAIT TRY AGAIN",
  "DON'T APOLOGIZE JUST FIX IT",
  "ONE MORE QUESTION",
  "SUMMARIZE THIS",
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
  const [copied, setCopied] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [rawJson, setRawJson] = useState("");
  const [err, setErr] = useState("");
  const [repairCopied, setRepairCopied] = useState(false);
  const [limitedPrompt, setLimitedPrompt] = useState<SubmissionRecord | null>(null);

  const detected = useMemo(() => peekMetaFromRaw(rawJson), [rawJson]);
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
    const rec = recordSubmission(res.data);
    if (res.limitedHistory) {
      setLimitedPrompt(rec);
      return;
    }
    onUnwrap(rec);
  };

  const teaserCards = [
    { bg: "#141413", fg: "#FAF9F5", k: "Claude", v: "~140h", s: "hours together" },
    { bg: "#1E5ED8", fg: "#F4F7FF", k: "Gemini", v: "2 AM", s: "peak hour" },
    { bg: "#D97757", fg: "#141413", k: "Manners", v: "0", s: "swears found" },
    { bg: "#0B7A5E", fg: "#F7F7F5", k: "ChatGPT", v: "~1.9k", s: "prompts in 2026" },
  ];

  return (
    <div className="page landing">
      <div className="wrap nav">
        <Logo />
        <div className="nav-links">
          <a href="#/about" className="nav-text label">
            About
          </a>
          {saved ? (
            <a href="#/story" className="navcta label">
              My Wrapped <Arrow size={14} />
            </a>
          ) : (
            <button type="button" className="navcta label" onClick={scrollToStudio}>
              Start <Arrow size={14} />
            </button>
          )}
        </div>
      </div>

      <main className="wrap lhero">
        <div className="lcopy">
          <div className="label kicker">CHATGPT · CLAUDE · GEMINI · {CURRENT_YEAR}</div>
          <h1 className="display">
            Your year
            <br />
            with AI.
          </h1>
          <p className="lead">
            Hours spent, prompts sent, swear count, pet peeves, and the real questions you asked in{" "}
            <b>{CURRENT_YEAR}</b>. Copy one universal prompt, paste the reply, and unwrap your story.
          </p>
          <div className="lctas">
            <button type="button" className="btn big" onClick={scrollToStudio}>
              Unwrap {CURRENT_YEAR} <Arrow />
            </button>
            {saved && (
              <a href="#/story" className="btn ghost big2">
                Open my Wrapped
              </a>
            )}
          </div>
          <div className="bot-strip" aria-label="Supported chatbots">
            {PRIMARY_CHATBOTS.map((b) => {
              const theme = BRAND_THEMES[b.id];
              const BrandLogo = theme.Logo;
              return (
                <span key={b.id} className="bot-badge">
                  <span className="bot-badge-ico" style={{ background: theme.bgDark, color: theme.accentOnDark }}>
                    <BrandLogo size={14} />
                  </span>
                  <span>{theme.name}</span>
                </span>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          className="fan"
          onClick={scrollToStudio}
          aria-label="Scroll to unwrap your 2026 AI story"
        >
          {teaserCards.map((c, i) => (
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
        <div className="unwrap-grid">
          <div className="step-card step-one">
            <div className="label step-tag">STEP 01 · COPY ONE PROMPT</div>
            <h2 id="unwrap-heading" className="display step-h">
              Ask your AI for the receipts.
            </h2>
            <p className="step-copy">
              Paste this into <b>ChatGPT, Claude, or Gemini</b> (or any AI with chat history). One prompt works
              everywhere, scrubs personal info, and builds your theme automatically.
            </p>
            <div className="step-actions">
              <button type="button" className="btn lime copy-btn" onClick={copyPrompt}>
                {copied ? (
                  <>
                    <CheckIcon /> Copied! Paste in your AI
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
            <div className="label step-tip">
              Tip: Keep chat history or memory turned on in your AI's settings before pasting.
            </div>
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
              <span className="label">AI JSON reply</span>
              <textarea
                className="paste-area"
                rows={8}
                placeholder='Paste the entire reply from your AI (```json { ... } ```). We detect your chatbot and theme automatically.'
                value={rawJson}
                onChange={(e) => {
                  setRawJson(e.target.value);
                  setErr("");
                  setLimitedPrompt(null);
                }}
              />
            </label>

            {hasDetected && (
              <div className="detect-bar">
                <span className="label" style={{ opacity: 0.72 }}>
                  Detected
                </span>
                <div className="detect-vals">
                  <span className="dchip">{chatbotLabel(detected.chatbot!, detected.chatbotName)}</span>
                  {(detected.planNote || (detected.plan && PLAN_LABELS[detected.plan])) && (
                    <span className="dchip">{detected.planNote || PLAN_LABELS[detected.plan!]}</span>
                  )}
                </div>
              </div>
            )}

            {err && (
              <div className="err-box" role="alert">
                <div>{err}</div>
                <button type="button" className="btn ghost small-btn" onClick={copyRepair}>
                  {repairCopied ? "Fix prompt copied" : "Copy quick fix prompt"}
                </button>
              </div>
            )}

            {limitedPrompt && (
              <div className="warn-box" role="status">
                <div className="body" style={{ fontSize: 16 }}>
                  Your AI said it could not see past {CURRENT_YEAR} chats.
                </div>
                <p style={{ margin: "6px 0 12px", fontSize: 14, lineHeight: 1.45 }}>
                  Check your settings (ChatGPT: Personalization &gt; Reference chat history; Claude: Capabilities &gt;
                  Search past chats; Gemini: Gemini Apps Activity) and run the prompt again, or view what it found.
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button type="button" className="btn small-btn" onClick={() => onUnwrap(limitedPrompt)}>
                    Show it anyway <Arrow size={15} />
                  </button>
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
          <b className="display">20s</b>
          <span>copy one prompt, paste the reply, unwrap on phone or desktop</span>
        </div>
        <div>
          <b className="display">3 themes</b>
          <span>logo-inspired themes for ChatGPT, Claude, and Gemini</span>
        </div>
        <div>
          <b className="display">0 exports</b>
          <span>no waiting on zip downloads, no logins, zero personal info</span>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="label" style={{ color: "var(--lime)" }}>
            Every day of {CURRENT_YEAR}
          </div>
          <p className="sub">From January quick lookups to December debugging, see how you actually used AI.</p>
          <YearHeat />
        </div>
        <div className="names" aria-hidden>
          {[...HABIT_TAGS, ...HABIT_TAGS].map((n, i) => (
            <span key={i}>{n}</span>
          ))}
        </div>
      </section>

      <footer className="wrap footer footer-flex">
        <span>AI Wrapped {CURRENT_YEAR} · ChatGPT, Claude, and Gemini.</span>
        <span className="footer-links">
          <a href="#/about">About &amp; Privacy</a>
          <a href="#/research">Research Vault</a>
        </span>
      </footer>
    </div>
  );
}
