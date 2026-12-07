import { useMemo, useRef, useState } from "react";
import { parseWrappedJson, peekMetaFromRaw } from "./parser";
import { REPAIR_PROMPT, WRAPPED_PROMPT } from "./prompt";
import { recordSubmission } from "./research";
import {
  CURRENT_YEAR,
  PLAN_LABELS,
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

  const cards = [
    { bg: "var(--cobalt)", fg: "var(--paper)", k: "Awards", v: "3", s: "nobody voted, your chats decided" },
    { bg: "var(--tangerine)", fg: "var(--ink)", k: "Swears", v: "14", s: "and zero apologies" },
    { bg: "var(--ink)", fg: "var(--lime)", k: "Peak hour", v: "2AM", s: "when the real questions hit" },
    { bg: "var(--pink)", fg: "var(--ink)", k: "Prompts", v: "~1.9k", s: "and counting" },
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
              Play <Arrow size={14} />
            </a>
          ) : (
            <button type="button" className="navcta label" onClick={scrollToStudio}>
              Play <Arrow size={14} />
            </button>
          )}
        </div>
      </div>

      <main className="wrap lhero">
        <div className="lcopy">
          <div className="label kicker">AI WRAPPED · {CURRENT_YEAR}</div>
          <h1 className="display">
            One year.
            <br />
            Zero filter.
          </h1>
          <p className="lead">
            Every 2 AM panic prompt, argument with a bot, weird rabbit hole and apology to software from{" "}
            <b>{CURRENT_YEAR}</b>, packed into one story. Your own card waits at the end.
          </p>
          <div className="lctas">
            <button type="button" className="btn big" onClick={scrollToStudio}>
              Unwrap {CURRENT_YEAR} <Arrow />
            </button>
            {saved && (
              <a href="#/story" className="btn ghost big2">
                Skip to my story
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
        <div className="unwrap-grid">
          <div className="step-card step-one">
            <div className="label step-tag">STEP 01 · COPY THE PROMPT</div>
            <h2 id="unwrap-heading" className="display step-h">
              Ask your AI for the receipts.
            </h2>
            <p className="step-copy">
              Paste this into <b>ChatGPT, Claude, or Gemini</b>, then drop the JSON reply on the right.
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
            <div className="label step-tip">Tip: Make sure chat history or memory is turned on in settings.</div>
            {showPrompt && (
              <pre className="prompt-preview" tabIndex={0}>
                {WRAPPED_PROMPT}
              </pre>
            )}
          </div>

          <form className="step-card step-two" onSubmit={handleSubmit}>
            <div className="label step-tag">STEP 02 · PASTE THE REPLY</div>
            <h2 className="display step-h">Drop it here.</h2>

            <label className="paste-wrap">
              <span className="label">AI reply</span>
              <textarea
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
                  Your AI could not see past {CURRENT_YEAR} chats.
                </div>
                <p style={{ margin: "6px 0 12px", fontSize: 14, lineHeight: 1.45 }}>
                  Turn on chat history or memory in your AI settings and run the prompt again, or view what it found.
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
                Unwrap {CURRENT_YEAR} <Arrow />
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="lstats wrap">
        <div>
          <b className="display">18+</b>
          <span>slides of stats, quizzes, receipts and awards</span>
        </div>
        <div>
          <b className="display">3 min</b>
          <span>interactive story built from your real chats</span>
        </div>
        <div>
          <b className="display">1080px</b>
          <span>poster and bento cards ready to post</span>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="label" style={{ color: "var(--lime)" }}>
            Every day of {CURRENT_YEAR}
          </div>
          <p className="sub">One square per day. The brighter it is, the more you asked.</p>
          <YearHeat />
        </div>
        <div className="names" aria-hidden>
          {[...HABIT_TAGS, ...HABIT_TAGS].map((n, i) => (
            <span key={i}>{n}</span>
          ))}
        </div>
      </section>

      <footer className="wrap footer footer-flex">
        <span>AI Wrapped {CURRENT_YEAR}.</span>
        <span className="footer-links">
          <a href="#/about">About</a>
          <a href="#/research">Research</a>
        </span>
      </footer>
    </div>
  );
}
