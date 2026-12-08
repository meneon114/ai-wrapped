import { useEffect, useMemo, useRef, useState } from "react";
import { STORY_FORMAT, ShareCard } from "./Card";
import { copyTextSafe } from "./inAppBrowser";
import { normalizeWrappedObject, parseWrappedJson, peekMetaFromRaw, sanitizeDisplayName } from "./parser";
import { MEMORY_REMINDER_PROMPT, REPAIR_PROMPT, WRAPPED_PROMPT } from "./prompt";
import { recordSubmission } from "./research";
import { CURRENT_YEAR, SCHEMA_VERSION, type ChatbotId, type SubmissionRecord, type WrappedPayload } from "./schema";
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

type HeroCardSpec = {
  id: string;
  style: number;
  theme: number;
  displayName: string;
  sub: SubmissionRecord;
};

function makeHeroCard(opts: {
  id: string;
  style: number;
  theme: number;
  chatbot_id: ChatbotId;
  chatbot_name: string;
  displayName: string;
  persona: string;
  dynamic: string;
  roast: string;
  emoji: string;
  cadence: string;
  session_depth: string;
  peak_time: string;
  recent_chats_seen: number;
  avg_user_prompts_per_chat: number;
  politeness_score: number;
  observed_swear_hits: number;
}): HeroCardSpec {
  const { data } = normalizeWrappedObject({
    schema_version: SCHEMA_VERSION,
    year: CURRENT_YEAR,
    local_profile: { display_name: opts.displayName },
    meta: {
      chatbot_id: opts.chatbot_id,
      chatbot_name: opts.chatbot_name,
      plan_tier: "paid",
      model_family: "other",
      history_access: true,
      coverage: "full_year",
      retrieval_method: "full_search_tools",
      earliest_month_seen: 1,
      latest_month_seen: 12,
    },
    usage: {
      recent_chats_seen: opts.recent_chats_seen,
      recent_window_days: 14,
      avg_user_prompts_per_chat: opts.avg_user_prompts_per_chat,
      cadence: opts.cadence,
      session_depth: opts.session_depth,
      peak_time: opts.peak_time,
      monthly_intensity: [5, 6, 7, 7, 8, 7, 8, 9, 9, 10, 10, 9],
      busiest_month: 11,
      busiest_reason: "Late-year shipping sprint.",
    },
    manners: {
      politeness_score: opts.politeness_score,
      swearing_detected: opts.observed_swear_hits > 0,
      swearing_level: opts.observed_swear_hits > 6 ? "spicy" : opts.observed_swear_hits > 0 ? "mild" : "none",
      observed_swear_hits: opts.observed_swear_hits,
    },
    identity: {
      persona: opts.persona,
      dynamic: opts.dynamic,
      roast: opts.roast,
      emoji: opts.emoji,
      awards: [],
    },
  });
  return {
    id: opts.id,
    style: opts.style,
    theme: opts.theme,
    displayName: opts.displayName,
    sub: {
      id: opts.id,
      submitted_at: `${CURRENT_YEAR}-12-08T12:00:00.000Z`,
      detected_chatbot: opts.chatbot_id,
      plan_tier: "paid",
      data,
    },
  };
}

const HERO_SHOWCASE_CARDS: HeroCardSpec[] = [
  makeHeroCard({
    id: "hero-bento-ink",
    style: 2, // Bento / Festival on ink
    theme: 0,
    chatbot_id: "claude",
    chatbot_name: "Claude",
    displayName: "Maya",
    persona: "2AM Stack-Trace Poet",
    dynamic: "Code Partner",
    roast: "Asks for one small refactor, rewrites the whole architecture before sunrise.",
    emoji: "🧠",
    cadence: "multiple_daily",
    session_depth: "deep_dive",
    peak_time: "late_night",
    recent_chats_seen: 30,
    avg_user_prompts_per_chat: 12,
    politeness_score: 76,
    observed_swear_hits: 3,
  }),
  makeHeroCard({
    id: "hero-grain-ocean",
    style: 1, // Grain / Ocean acid
    theme: 1,
    chatbot_id: "gemini",
    chatbot_name: "Gemini",
    displayName: "Sam",
    persona: "Tab-Hoarding Strategist",
    dynamic: "Thinking Partner",
    roast: "Starts every pitch with quick question and leaves forty messages later.",
    emoji: "⚡",
    cadence: "daily",
    session_depth: "deep_dive",
    peak_time: "evening",
    recent_chats_seen: 19,
    avg_user_prompts_per_chat: 11,
    politeness_score: 82,
    observed_swear_hits: 0,
  }),
  makeHeroCard({
    id: "hero-poster-lime",
    style: 0, // Poster / Lime
    theme: 0,
    chatbot_id: "chatgpt",
    chatbot_name: "ChatGPT",
    displayName: "Alex",
    persona: "Polite Bug Interrogator",
    dynamic: "Senior Reviewer",
    roast: "Says please before every prompt, then demands a full rewrite in two words.",
    emoji: "🤖",
    cadence: "multiple_daily",
    session_depth: "marathon",
    peak_time: "afternoon",
    recent_chats_seen: 38,
    avg_user_prompts_per_chat: 16,
    politeness_score: 88,
    observed_swear_hits: 2,
  }),
  makeHeroCard({
    id: "hero-grain-coral",
    style: 1, // Grain / Coral noir
    theme: 2,
    chatbot_id: "chatgpt",
    chatbot_name: "ChatGPT",
    displayName: "Zara",
    persona: "Pixel-Perfect Prosecutor",
    dynamic: "Creative Director",
    roast: "Shipping three projects at once and still spotting a 2px margin shift at 2 AM.",
    emoji: "🔥",
    cadence: "multiple_daily",
    session_depth: "marathon",
    peak_time: "chaotic_2am",
    recent_chats_seen: 42,
    avg_user_prompts_per_chat: 17,
    politeness_score: 64,
    observed_swear_hits: 7,
  }),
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
    if (next === 2) setShowPrompt(false);
    setStep(next);
    if (next === 2) {
      window.setTimeout(() => pasteRef.current?.focus({ preventScroll: true }), 480);
    }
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
        setShowPrompt(false);
        setStep(2);
        window.setTimeout(() => pasteRef.current?.focus({ preventScroll: true }), 480);
      }, 520);
      window.setTimeout(() => setCopied(false), 2200);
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
          {HERO_SHOWCASE_CARDS.map((card, i) => (
            <div key={card.id} className={`mini m${i}`} aria-hidden>
              <div className="mini-card-scale">
                <ShareCard
                  sub={card.sub}
                  style={card.style}
                  theme={card.theme}
                  format={STORY_FORMAT}
                  displayName={card.displayName}
                />
              </div>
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
          <div className="t-page-slide unwrap-slide" data-page={step}>
            <div
              className="t-page step-card step-one"
              data-page-id="1"
              aria-hidden={step !== 1}
              inert={step !== 1 ? true : undefined}
            >
              <div className="step-one-body">
                <h2 id={step === 1 ? "unwrap-heading" : undefined} className="display step-h">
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
                </div>
                {showPrompt && (
                  <pre className="prompt-preview" tabIndex={0}>
                    {WRAPPED_PROMPT}
                  </pre>
                )}
              </div>
              <div className="step-foot-row">
                <span className="step-tip">Make sure chat history or memory is on in settings.</span>
                <button type="button" className="step-skip-link label" onClick={() => goStep(2)}>
                  Already copied? Paste reply <Arrow size={13} />
                </button>
              </div>
            </div>

            <form
              className="t-page step-card step-two"
              data-page-id="2"
              aria-hidden={step !== 2}
              inert={step !== 2 ? true : undefined}
              onSubmit={handleSubmit}
            >
              <div className="step-two-head">
                <h2 id={step === 2 ? "unwrap-heading" : undefined} className="display step-h">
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
                  rows={6}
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
            </form>
          </div>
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
