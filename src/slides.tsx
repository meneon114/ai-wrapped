import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { getBrandTheme, type BrandTheme } from "./brands";
import { calibrateWrapped, hoursKicker } from "./calibrate";
import { CardStudio } from "./Card";
import {
  CADENCE_LABEL,
  COVERAGE_LABEL,
  DEPTH_LABEL,
  MONTHS,
  MONTHS_LONG,
  PEAK_TIME_LABEL,
  SWEAR_LEVEL_LABEL,
  activeSpanLabel,
  buildArchiveEntries,
  chatbotLabel,
  displayNameOrNull,
  fmt,
  isKnown,
  isRealEra,
  languagesList,
  planShortLabel,
  titleize,
  type ArchiveEntry,
  type CalibratedStats,
  type DayVsNight,
  type ExchangeTurn,
  type LeakReport,
  type RomanEmpire,
  type SubmissionRecord,
  type WrappedAward,
} from "./schema";
import { pingFunnelMilestone } from "./telemetry";
import { Arrow, CountUp, FitText, PromptBubble, R, Swap, Tile, ToxicLoopDiagram, UserIcon, useReveal } from "./ui";

export type Ctx = {
  next: () => void;
  hold: (paused: boolean) => void;
  intercept: (fn: (() => boolean) | null) => void;
  restart: () => void;
};
export type Slide = { id: string; bg: string; duration: number; render: (c: Ctx) => ReactNode };

const C = {
  ink: "#0B0B0B",
  paper: "#F6F4EE",
  green: "#39D353",
  lime: "#D4FF3F",
  pink: "#FF4FB0",
  cobalt: "#2E3BFF",
  tangerine: "#FF6A1F",
  sky: "#8EE8FF",
};
const NORMAL = 10500;

/* ----------------------------------------------------- 01 intro (grainy!) */

function Intro({ sub, brand }: { sub: SubmissionRecord; brand: BrandTheme }) {
  const d = sub.data;
  const userName = displayNameOrNull(d);
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name);
  const plan = planShortLabel(sub.plan_tier, d.meta.plan_note);
  const model = d.meta.model_note;
  const cov = COVERAGE_LABEL[d.meta.coverage];
  const Logo = brand.Logo;
  const metaParts = [plan, model, cov].filter(Boolean);

  return (
    <>
      <div className="ibg" aria-hidden>
        <img className="ibg-img" src={brand.introBgImage} alt="" />
      </div>

      <div className="ihead">
        <div
          className="ai-emblem"
          style={
            {
              "--emblem-accent": brand.accent,
              "--emblem-glow": brand.glow,
            } as CSSProperties
          }
        >
          <Logo size={36} />
        </div>
        <FitText className="iword display" size="10.4cqw" lines={1} min={18}>
          {brand.wordmark}
        </FitText>
      </div>

      <div className="icopy">
        <div className="display h ifade" style={{ fontSize: userName ? "13.2cqw" : "15cqw", animationDelay: "320ms" }}>
          {userName ? `${userName}, your ${d.year}` : `Your ${d.year}`}
          <br />
          with{" "}
          <span style={{ color: brand.accent }}>
            {bot}.
          </span>
        </div>
        <div className="body ifade isub" style={{ animationDelay: "560ms" }}>
          Hours, red flags, repeated prompts, and everything you would hate leaked.
        </div>
      </div>

      <div className="grow" />
      <div className="label ifade" style={{ animationDelay: "800ms", opacity: 0.86, lineHeight: 1.55 }}>
        {brand.edition} · {d.year}
        {metaParts.length > 0 && (
          <>
            <br />
            {metaParts.join(" · ")}
          </>
        )}
      </div>
    </>
  );
}

/* ----------------------------------------------------- 02 hours spent */

function HoursSlide({ sub, stats }: { sub: SubmissionRecord; stats: CalibratedStats }) {
  const on = useReveal(1900);
  const d = sub.data;
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name);

  if (!stats.hasMetrics || stats.estHours === null) {
    return (
      <>
        <div className="grow" />
        <div className={on ? "on" : ""}>
          <R i={1}>
            <FitText className="display" size="13cqw" lines={2}>
              {bot} could not see much of {d.year}.
            </FitText>
          </R>
          <R i={2} className="body h2" style={{ marginTop: 16 }}>
            Turn on chat history or memory in settings to unlock your full totals.
          </R>
        </div>
        <div className="grow" />
      </>
    );
  }

  const marqueeRows = [
    d.topics.top_topics[0]?.name || "fix this error",
    d.topics.top_topics[1]?.name || "make it shorter",
    d.topics.top_topics[2]?.name || "are you sure",
  ].map((phrase) => `${phrase} ${phrase} ${phrase}`.toLowerCase());

  return (
    <>
      <div className="marquee display" aria-hidden>
        {marqueeRows.map((row, idx) => (
          <div key={idx}>{row}</div>
        ))}
      </div>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a={`Adding up your ${d.year}...`}
        b="You spent"
      />
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={1} className="display num" style={{ fontSize: "25cqw", lineHeight: 0.88 }}>
          <CountUp to={stats.estHours} start={on} />
          <span style={{ fontSize: "11cqw", marginLeft: 6 }}>hrs</span>
        </R>
      </div>
      <div className="body h2" style={{ marginTop: 14 }}>
        {on ? hoursKicker(d, stats) : "Crunching every late night..."}
      </div>
      <div className={`foot ${on ? "on" : ""}`} style={{ marginTop: 22, justifyContent: "flex-end" }}>
        <R i={3} className="label" style={{ textAlign: "right", lineHeight: 1.55 }}>
          {stats.estActiveDays ? `${fmt(stats.estActiveDays)} active days` : CADENCE_LABEL[stats.effectiveCadence]}
          <br />
          {stats.projectionNote || `across ${activeSpanLabel(d)}`}
        </R>
      </div>
      <Tile color={C.tangerine} style={{ left: -40, bottom: -64, width: 120, height: 120 }} />
    </>
  );
}

/* ----------------------------------------------------- 03 prompts & chats */

function PromptsSlide({ sub, stats }: { sub: SubmissionRecord; stats: CalibratedStats }) {
  const on = useReveal(1900);
  const d = sub.data;
  const v = d.usage;
  const langs = languagesList(d);

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="One quick question never stayed one question."
        b="You kept typing."
      />
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={1} className="display num" style={{ fontSize: "24cqw", lineHeight: 0.88 }}>
          <CountUp to={stats.estPrompts!} start={on} />
        </R>
        <R i={2} className="display" style={{ fontSize: "9cqw", marginTop: 6 }}>
          prompts.
        </R>
        <R i={3} className="body h2" style={{ marginTop: 14 }}>
          {stats.estChats ? `Across ${fmt(stats.estChats)} chats. ` : ""}
          {CADENCE_LABEL[stats.effectiveCadence]}.
        </R>
      </div>
      <div className={`foot ${on ? "on" : ""}`} style={{ marginTop: 22, justifyContent: "space-between" }}>
        <R i={3} className="label" style={{ lineHeight: 1.5 }}>
          {DEPTH_LABEL[v.session_depth]}
        </R>
        <R i={3} className="label" style={{ textAlign: "right", lineHeight: 1.5 }}>
          {langs.length > 1 ? langs.join(" · ") : stats.projectionNote || activeSpanLabel(d)}
        </R>
      </div>
      <Tile color={C.cobalt} style={{ right: -30, bottom: -46, width: 106, height: 106 }} drift />
    </>
  );
}

/* ----------------------------------------------------- 04 peak month (12 bars) */

function RhythmSlide({ sub, stats }: { sub: SubmissionRecord; stats: CalibratedStats }) {
  const on = useReveal(2000);
  const d = sub.data;
  const v = d.usage;
  const bars = stats.monthlyBars;
  const max = Math.max(1, ...bars.map((b) => b.value));

  let topIdx = v.busiest_month ? v.busiest_month - 1 : -1;
  if (topIdx < 0 || topIdx > 11 || bars[topIdx].value <= 0) {
    let bestV = -1;
    bars.forEach((b, i) => {
      if (!b.projected && b.value > bestV) {
        bestV = b.value;
        topIdx = i;
      }
    });
    if (topIdx < 0) {
      topIdx = bars.reduce((best, b, i) => (b.value > bars[best].value ? i : best), 0);
    }
  }
  const bestLabel = topIdx >= 0 && topIdx < 12 ? MONTHS_LONG[topIdx] : "All year";
  const topChats = topIdx >= 0 && topIdx < 12 ? bars[topIdx].value : 0;

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Every year with AI has a peak meltdown month..."
        b="Your loudest month was"
      />
      <div className={on ? "on" : ""}>
        <R i={1} style={{ marginTop: 4 }}>
          <FitText className="display" size="16cqw" lines={1}>
            {bestLabel}.
          </FitText>
        </R>
        {v.busiest_reason && (
          <R i={2} className="body" style={{ marginTop: 10, fontSize: "4.6cqw", lineHeight: 1.24 }}>
            {v.busiest_reason}
          </R>
        )}
        <R i={3} className="label" style={{ marginTop: 10, opacity: 0.82 }}>
          {[topChats > 0 ? `${fmt(topChats)} chats` : "", isKnown(v.peak_time) ? `Peak hour: ${PEAK_TIME_LABEL[v.peak_time]}` : ""]
            .filter(Boolean)
            .join(" · ")}
        </R>
      </div>
      <div className="grow" />
      <div className="months" role="img" aria-label={`Chats per month in ${d.year}`}>
        {MONTHS.map((label, i) => {
          const bar = bars[i] ?? { value: 0, intensity: 0, projected: false };
          const empty = bar.value <= 0;
          const pct = empty ? 0 : Math.max(16, (bar.value / max) * 100);
          const isTop = i === topIdx && !empty;
          return (
            <div className="col" key={label}>
              <div className="bwrap">
                {!empty && (
                  <span
                    className={`bval num${isTop ? " top" : ""}`}
                    style={{ bottom: `${pct}%`, opacity: on ? (bar.projected ? 0.56 : 0.92) : 0 }}
                  >
                    {bar.value >= 1000 ? `${(bar.value / 1000).toFixed(1)}k` : bar.value}
                  </span>
                )}
                <div
                  className={`b${isTop ? " top" : ""}${bar.projected ? " proj" : ""}${empty ? " empty" : ""}`}
                  style={{
                    height: empty ? 6 : `${pct}%`,
                    transform: on ? "scaleY(1)" : "scaleY(0.12)",
                    transitionDelay: `${i * 35}ms`,
                  }}
                />
              </div>
              <span className="label" style={{ fontSize: 11, opacity: empty ? 0.35 : bar.projected ? 0.6 : 1 }}>
                {label[0]}
              </span>
            </div>
          );
        })}
      </div>
      <div className={`label ${on ? "on" : ""}`} style={{ marginTop: 10, fontSize: 10, opacity: 0.78 }}>
        {stats.hasProjectedMonths
          ? "Chats per month · Solid: observed · Hatched: projected"
          : `Chats per month across ${d.year}`}
      </div>
    </>
  );
}

/* ----------------------------------------------------- 05 & 12 quizzes */

type QuizDef = { question: string; answer: string; options: string[]; rightMsg: string; wrongMsg: string };

function buildTopicQuiz(sub: SubmissionRecord): QuizDef | null {
  const topics = sub.data.topics.top_topics;
  if (topics.length < 3) return null;
  const answer = topics[0].name;
  const seen = new Set(topics.map((t) => t.name.toLowerCase()));
  const pool = topics.slice(1, 4).map((t) => t.name);
  const fillers = ["Late-night trivia", "Formal emails", "Cooking & recipes", "Travel plans", "Fitness plans"];
  for (const f of fillers) {
    if (pool.length < 3 && !seen.has(f.toLowerCase())) {
      seen.add(f.toLowerCase());
      pool.push(f);
    }
  }
  const opts = [answer, ...pool.slice(0, 3)];
  const seed = [...sub.data.identity.persona].reduce((a, c) => a + c.charCodeAt(0), 0);
  opts.sort((a, b) => ((a.charCodeAt(0) + seed) % 17) - ((b.charCodeAt(0) + seed) % 17));
  return {
    question: `Before we show you: what was your #1 topic in ${sub.data.year}?`,
    answer,
    options: opts,
    rightMsg: `Spot on. ${topics[0].share_pct}% of your year lived right there.`,
    wrongMsg: `Nope. "${answer}" took #1 at ${topics[0].share_pct}%.`,
  };
}

function buildMannersQuiz(sub: SubmissionRecord): QuizDef | null {
  const peeves = sub.data.manners.pet_peeves;
  if (peeves.length > 0) {
    const answer = peeves[0];
    const decoys = [
      "Replies that are too short",
      "Using too many bullet points",
      "Asking too many follow-ups",
      "Slow typing animations",
    ].filter((x) => x.toLowerCase() !== answer.toLowerCase() && !peeves.some((p) => p.toLowerCase() === x.toLowerCase()));
    const opts = [answer, ...decoys.slice(0, 3)];
    const seed = answer.length * 7 + sub.data.year;
    opts.sort((a, b) => ((a.charCodeAt(0) + seed) % 19) - ((b.charCodeAt(0) + seed) % 19));
    return {
      question: "Self-awareness test: what set you off fastest?",
      answer,
      options: opts,
      rightMsg: "Correct. You knew that immediately.",
      wrongMsg: `Actually, it was "${answer}".`,
    };
  }
  const score = sub.data.manners.politeness_score;
  if (score === null) return null;
  const bucket = score >= 80 ? "80 to 100 (Saint)" : score >= 60 ? "60 to 79 (Mostly civil)" : score >= 40 ? "40 to 59 (Strict boss)" : "Under 40 (Zero mercy)";
  return {
    question: "Quick guess: how polite did your AI rate you?",
    answer: bucket,
    options: ["80 to 100 (Saint)", "60 to 79 (Mostly civil)", "40 to 59 (Strict boss)", "Under 40 (Zero mercy)"],
    rightMsg: `Right on the money (${score}/100).`,
    wrongMsg: `It gave you ${score}/100 (${bucket}).`,
  };
}

function QuizSlide({ q, c }: { q: QuizDef; c: Ctx }) {
  const [pick, setPick] = useState<string | null>(null);
  const timer = useRef<number>(0);
  const pressed = useRef<string | null>(null);
  useEffect(() => {
    c.hold(!pick);
    if (pick) timer.current = window.setTimeout(c.next, 2800);
    return () => clearTimeout(timer.current);
  }, [pick, c]);

  return (
    <>
      <div className="body h t" style={{ marginTop: 10 }}>
        {q.question}
      </div>
      <div style={{ display: "grid", gap: 10, marginTop: 22 }} data-no-nav>
        {q.options.map((opt) => (
          <button
            key={opt}
            className={`opt${pick && opt === q.answer ? " right" : ""}${pick === opt && opt !== q.answer ? " wrong" : ""}`}
            disabled={!!pick}
            onPointerDown={() => (pressed.current = opt)}
            onClick={(e) => {
              if (e.detail === 0 || pressed.current === opt) setPick(opt);
            }}
          >
            {opt}
          </button>
        ))}
      </div>
      <div className="grow" />
      <div className="body" style={{ fontSize: 16, minHeight: 42 }}>
        {pick ? (pick === q.answer ? q.rightMsg : q.wrongMsg) : "Tap your guess to continue."}
      </div>
    </>
  );
}

/* -------------------------------------- 06 AI's Fake Job Description (topics) */

function JobDescSlide({ sub, bot }: { sub: SubmissionRecord; bot: string }) {
  const on = useReveal(1900);
  const rows = sub.data.topics.top_topics.slice(0, 4);
  const maxPct = Math.max(1, ...rows.map((r) => r.share_pct));
  const hasRoles = rows.some((r) => !!r.role);

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a={hasRoles ? `What you actually hired ${bot} to do...` : "What did you actually talk about all year?"}
        b={hasRoles ? `${bot}'s job description.` : "Your top topics."}
      />
      <div className={on ? "on" : ""} style={{ marginTop: 22, display: "grid", gap: 15 }}>
        {rows.map((row, i) => (
          <R i={i + 1} key={row.name}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span className="display" style={{ fontSize: i === 0 ? "6.8cqw" : "5.3cqw", lineHeight: 1.06 }}>
                {row.role || row.name}
              </span>
              <span className="label" style={{ color: i === 0 ? C.lime : "inherit", flexShrink: 0 }}>
                {row.share_pct}%
              </span>
            </div>
            {row.role && (
              <div className="label" style={{ fontSize: 10, opacity: 0.66, marginTop: 2 }}>
                {row.name}
              </div>
            )}
            <div className="sbar-track">
              <div
                className={`sbar-fill${i === 0 ? " top" : ""}`}
                style={{
                  transform: `scaleX(${on ? Math.max(0.12, row.share_pct / maxPct) : 0})`,
                  transitionDelay: `${200 + i * 85}ms`,
                }}
              />
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
      <Tile color={C.pink} style={{ right: -28, bottom: -36, width: 98, height: 98 }} drift />
    </>
  );
}

/* ------------------------------------------- 07 Your 2026 Roman Empire */

function RomanEmpireSlide({ empire, year }: { empire: RomanEmpire; year: number }) {
  const on = useReveal(1900);
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="One obsession lived rent-free in your head..."
        b={`Your ${year} Roman Empire.`}
      />
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={1} className="rabbit-big">
          <FitText className="display" size="8.8cqw" lines={3}>
            {empire.topic}
          </FitText>
          {empire.why && (
            <div className="body" style={{ fontSize: "4.6cqw", lineHeight: 1.24, marginTop: 14, opacity: 0.92 }}>
              {empire.why}
            </div>
          )}
        </R>
      </div>
      <div className="grow" />
      <Tile color={C.tangerine} style={{ right: -26, bottom: -32, width: 96, height: 96 }} drift />
    </>
  );
}

/* ----------------------------------------- 08 Unfinished Ideas Graveyard */

type GraveKind = "gothic" | "shouldered" | "plaque" | "monument";

function pickGraveKind(text: string, idx: number, wideContext: boolean): GraveKind {
  const len = text.trim().length;
  const maxWord = Math.max(0, ...text.split(/\s+/).map((w) => w.length));
  if (len > 54) return "monument";
  if (len > 36 || maxWord > 15 || (wideContext && len > 26)) return "plaque";
  if (len <= 22 && maxWord <= 11) return "gothic";
  // Alternate between gothic and shouldered for medium-length paired stones so neighbors look distinct
  return idx % 2 === 0 ? "shouldered" : "gothic";
}

function GraveShell({ kind }: { kind: GraveKind }) {
  if (kind === "gothic") {
    // Classic tall pointed Gothic arch headstone with inner carved border + tiny chip
    return (
      <svg className="grave-svg" viewBox="0 0 180 210" preserveAspectRatio="none" aria-hidden>
        {/* Hard offset neo-brutalist shadow */}
        <path
          d="M22 192 L22 72 Q22 24 90 8 Q158 24 158 72 L158 192 Z"
          transform="translate(6 6)"
          fill="#0B0B0B"
        />
        <rect x="12" y="190" width="156" height="14" rx="3" transform="translate(6 6)" fill="#0B0B0B" />
        {/* Stone body */}
        <path
          d="M22 192 L22 72 Q22 24 90 8 Q158 24 158 72 L158 118 L150 124 L158 130 L158 192 Z"
          fill="#E5E1D6"
          stroke="#0B0B0B"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Inner engraved arch line */}
        <path
          d="M32 182 L32 76 Q32 36 90 21 Q148 36 148 76 L148 182 Z"
          fill="none"
          stroke="#0B0B0B"
          strokeWidth="1.5"
          strokeOpacity="0.26"
        />
        {/* Carved cross at crown */}
        <path d="M90 32 V50 M83 39 H97" stroke="#0B0B0B" strokeWidth="2.6" strokeLinecap="round" />
        {/* Stepped base */}
        <rect x="12" y="189" width="156" height="14" rx="3" fill="#B5AFA0" stroke="#0B0B0B" strokeWidth="3.5" />
      </svg>
    );
  }

  if (kind === "shouldered") {
    // Classic Victorian shouldered pediment headstone (flat shoulders + central arch crown)
    return (
      <svg className="grave-svg" viewBox="0 0 190 210" preserveAspectRatio="none" aria-hidden>
        <path
          d="M16 192 L16 58 L46 58 Q46 14 95 14 Q144 14 144 58 L174 58 L174 192 Z"
          transform="translate(6 6)"
          fill="#0B0B0B"
        />
        <rect x="8" y="190" width="174" height="14" rx="3" transform="translate(6 6)" fill="#0B0B0B" />
        <path
          d="M16 192 L16 58 L46 58 Q46 14 95 14 Q144 14 144 58 L174 58 L174 192 Z"
          fill="#EFECE4"
          stroke="#0B0B0B"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M26 182 L26 68 L54 68 Q54 27 95 27 Q136 27 136 68 L164 68 L164 182 Z"
          fill="none"
          stroke="#0B0B0B"
          strokeWidth="1.5"
          strokeOpacity="0.24"
        />
        <path d="M95 34 V50 M88 40 H102" stroke="#0B0B0B" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="8" y="189" width="174" height="14" rx="3" fill="#B5AFA0" stroke="#0B0B0B" strokeWidth="3.5" />
      </svg>
    );
  }

  if (kind === "plaque") {
    // Wide chamfered cemetery tablet (horizontal memorial slab with notched corners)
    return (
      <svg className="grave-svg" viewBox="0 0 320 172" preserveAspectRatio="none" aria-hidden>
        <path
          d="M28 10 L292 10 L306 24 L306 154 L14 154 L14 24 Z"
          transform="translate(6 6)"
          fill="#0B0B0B"
        />
        <rect x="6" y="152" width="308" height="14" rx="3" transform="translate(6 6)" fill="#0B0B0B" />
        <path
          d="M28 10 L292 10 L306 24 L306 154 L14 154 L14 24 Z"
          fill="#F6F4EE"
          stroke="#0B0B0B"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M34 20 L286 20 L296 30 L296 144 L24 144 L24 30 Z"
          fill="none"
          stroke="#0B0B0B"
          strokeWidth="1.5"
          strokeOpacity="0.25"
        />
        <circle cx="38" cy="34" r="3" fill="#0B0B0B" fillOpacity="0.4" />
        <circle cx="282" cy="34" r="3" fill="#0B0B0B" fillOpacity="0.4" />
        <rect x="6" y="151" width="308" height="14" rx="3" fill="#B5AFA0" stroke="#0B0B0B" strokeWidth="3.5" />
      </svg>
    );
  }

  // Extra-wide stepped low monument / ledger stone for long sentences
  return (
    <svg className="grave-svg" viewBox="0 0 330 172" preserveAspectRatio="none" aria-hidden>
      <path
        d="M36 10 L294 10 L316 32 L316 154 L14 154 L14 32 Z"
        transform="translate(6 6)"
        fill="#0B0B0B"
      />
      <rect x="6" y="152" width="318" height="14" rx="3" transform="translate(6 6)" fill="#0B0B0B" />
      <path
        d="M36 10 L294 10 L316 32 L316 154 L14 154 L14 32 Z"
        fill="#E5E1D6"
        stroke="#0B0B0B"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M42 20 L288 20 L306 38 L306 144 L24 144 L24 38 Z"
        fill="none"
        stroke="#0B0B0B"
        strokeWidth="1.5"
        strokeOpacity="0.24"
      />
      <rect x="6" y="151" width="318" height="14" rx="3" fill="#B5AFA0" stroke="#0B0B0B" strokeWidth="3.5" />
    </svg>
  );
}

function GraveCard({ text, kind, year, tilt }: { text: string; kind: GraveKind; year: number; tilt: number }) {
  return (
    <div className={`grave-stone kind-${kind}`} style={{ rotate: `${tilt}deg` }}>
      <GraveShell kind={kind} />
      <div className="grave-inner">
        <div className="label grave-rip">R.I.P.</div>
        <div className="display grave-title">{text}</div>
        <div className="label grave-yr">{year}</div>
      </div>
    </div>
  );
}

function GraveyardSlide({ items, year }: { items: string[]; year: number }) {
  const on = useReveal(1900);
  const stones = items.slice(0, 3);

  // Pair compact stones side-by-side; give wide/long stones their own wide monument row
  const indexed = stones.map((text, idx) => ({ text, idx, isWide: text.trim().length > 36 }));
  const compact = indexed.filter((x) => !x.isWide);
  const wide = indexed.filter((x) => x.isWide);

  type RowSpec = { items: { text: string; kind: GraveKind; tilt: number }[]; paired: boolean };
  const rows: RowSpec[] = [];

  if (compact.length >= 2) {
    rows.push({
      paired: true,
      items: [
        { text: compact[0].text, kind: pickGraveKind(compact[0].text, 0, false), tilt: -2.0 },
        { text: compact[1].text, kind: pickGraveKind(compact[1].text, 1, false), tilt: 1.8 },
      ],
    });
    const rest = [...compact.slice(2), ...wide];
    rest.forEach((r, k) => {
      rows.push({
        paired: false,
        items: [{ text: r.text, kind: pickGraveKind(r.text, k + 2, true), tilt: k % 2 === 0 ? -1.1 : 1.1 }],
      });
    });
  } else {
    indexed.forEach((r, k) => {
      rows.push({
        paired: false,
        items: [{ text: r.text, kind: pickGraveKind(r.text, k, true), tilt: k % 2 === 0 ? -1.3 : 1.2 }],
      });
    });
  }

  return (
    <>
      <svg className="grave-sky" viewBox="0 0 390 160" fill="none" aria-hidden>
        <path
          d="M342 36a22 22 0 1 0 26 26 17 17 0 1 1-26-26Z"
          fill="#D4FF3F"
          stroke="#0B0B0B"
          strokeWidth="2.5"
        />
        <path d="M352 94l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" fill="#D4FF3F" opacity="0.85" />
        <circle cx="314" cy="24" r="2.2" fill="#F6F4EE" opacity="0.7" />
      </svg>

      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10, maxWidth: "78%", position: "relative", zIndex: 2 }}
        a="You started these with 100% hype..."
        b="Unfinished ideas graveyard."
      />

      <div className="grow" />

      <div className={`grave-yard ${on ? "on" : ""}`}>
        {rows.map((row, ri) => (
          <div key={ri} className={`grave-row${row.paired ? " paired" : " wide-row"}`}>
            {row.items.map((st, si) => (
              <R i={ri * 2 + si + 1} key={st.text} className="grave-slot">
                <GraveCard text={st.text} kind={st.kind} year={year} tilt={st.tilt} />
              </R>
            ))}
          </div>
        ))}
      </div>

      <svg className="grave-ground" viewBox="0 0 390 360" preserveAspectRatio="none" aria-hidden>
        {/* Back rolling hillside rises up to cradle the top row of graves */}
        <path d="M-12 108 Q 105 56 218 96 T 406 84 L 406 370 L -12 370 Z" fill="#183F25" stroke="#0B0B0B" strokeWidth="3.5" />
        {/* Mid hillside */}
        <path d="M-12 214 Q 120 170 245 204 T 406 188 L 406 370 L -12 370 Z" fill="#256D3B" stroke="#0B0B0B" strokeWidth="3.5" />
        {/* Bright neo-brutalist foreground turf */}
        <path d="M-12 292 Q 112 258 232 288 T 406 276 L 406 370 L -12 370 Z" fill="#39D353" stroke="#0B0B0B" strokeWidth="3.5" />
        {/* Subtle grass tufts along the hill crests */}
        <path
          d="M34 282l-4-10 6 7 3-11 2 11 5-6-3 9M336 272l-4-10 6 7 3-11 2 11 5-6-3 9"
          stroke="#0B0B0B"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    </>
  );
}

/* ----------------------------------------------------- 09 eras (conditional) */

function ErasSlide({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1800);
  const eras = sub.data.topics.eras;
  const items = [
    { k: "JAN - APR", v: eras.q1, bg: C.lime, fg: C.ink },
    { k: "MAY - AUG", v: eras.q2, bg: C.pink, fg: C.ink },
    { k: "SEP - DEC", v: eras.q3_q4, bg: C.ink, fg: C.lime },
  ].filter((e) => isRealEra(e.v));

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="You didn't stay in one lane all year..."
        b={`Your ${sub.data.year} chapters.`}
      />
      <div className={on ? "on" : ""} style={{ marginTop: 22, display: "grid", gap: 11 }}>
        {items.map((e, i) => (
          <R i={i + 1} key={e.k} className="era-card" style={{ background: e.bg, color: e.fg }}>
            <div className="label" style={{ opacity: 0.78 }}>
              {e.k}
            </div>
            <div className="display" style={{ fontSize: "5.4cqw", marginTop: 5, lineHeight: 1.12 }}>
              {e.v}
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
    </>
  );
}

/* --------------------------------------- 10 Your Toxic 4-Step Prompt Loop */

function ToxicLoopSlide({ steps }: { steps: string[] }) {
  const on = useReveal(1450);
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 4 }}
        a="Every session ran the exact same loop..."
        b="Your toxic prompt loop."
      />
      <div className={`loop-slide-body${on ? " on" : ""}`}>
        <R i={1} className="loop-slide-inner">
          <ToxicLoopDiagram steps={steps} compact active={on} />
        </R>
      </div>
      <div className={on ? "on" : ""}>
        <R i={2} className="label" style={{ color: C.lime, opacity: 0.92 }}>
          ON REPEAT ALL YEAR · TAP ANY CARD
        </R>
      </div>
    </>
  );
}

/* -------------------------------------- 11 Red Flags & Green Flags */

function deriveFlags(sub: SubmissionRecord): { red: string[]; green: string[] } {
  const m = sub.data.manners;
  if (m.red_flags.length > 0 || m.green_flags.length > 0) {
    return { red: m.red_flags.slice(0, 2), green: m.green_flags.slice(0, 2) };
  }
  const red: string[] = [];
  const green: string[] = [];
  if (m.apologized_to_ai === "never") red.push("Never apologized to AI once all year");
  if (m.says_please_thanks === "rare" || m.says_please_thanks === "never") red.push("Skips please and thank you completely");
  if (m.pet_peeves[0] && red.length < 2) red.push(`Snaps fast over ${m.pet_peeves[0].toLowerCase()}`);

  if (m.pushed_back === "often") green.push("Fact-checks and calls out wrong answers fast");
  if (sub.data.research.prompt_style === "iterative") green.push("Iterates until the result is actually right");
  if (m.talking_habits[0] && green.length < 2) green.push(m.talking_habits[0]);
  return { red: red.slice(0, 2), green: green.slice(0, 2) };
}

function FlagsSlide({ red, green }: { red: string[]; green: string[] }) {
  const on = useReveal(1900);
  const items = [
    ...red.map((text, idx) => ({ kind: "red" as const, text, tilt: idx % 2 === 0 ? -1.4 : 1.1 })),
    ...green.map((text, idx) => ({ kind: "green" as const, text, tilt: idx % 2 === 0 ? 1.2 : -1.2 })),
  ];

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Honest review of how you treat software..."
        b="Red flags & green flags."
      />
      <div className={`flag-deck ${on ? "on" : ""}`}>
        {items.map((item, i) => (
          <R i={i + 1} key={`${item.kind}-${item.text}`}>
            <div className={`flag-card ${item.kind}`} style={{ rotate: `${item.tilt}deg` }}>
              <span className="flag-stamp label">{item.kind === "red" ? "RED FLAG" : "GREEN FLAG"}</span>
              <div className="body flag-text">{item.text}</div>
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
      <Tile color={C.lime} style={{ right: -28, bottom: -36, width: 96, height: 96 }} drift />
    </>
  );
}

/* ----------------------------------------------------- 13 swears & manners */

function hasMannersSignal(sub: SubmissionRecord, stats: CalibratedStats): boolean {
  const m = sub.data.manners;
  return stats.estSwears !== null || m.politeness_score !== null || m.pet_peeves.length > 0;
}

function MannersSlide({ sub, stats }: { sub: SubmissionRecord; stats: CalibratedStats }) {
  const on = useReveal(1900);
  const m = sub.data.manners;

  let unit = "";
  let hero: ReactNode = null;
  let subline = "";

  if (stats.estSwears !== null && stats.estSwears > 0) {
    unit = stats.estSwears === 1 ? "swear remembered." : "swears remembered.";
    hero = <CountUp to={stats.estSwears} start={on} />;
    subline = m.top_swear_word
      ? `Go-to word: "${m.top_swear_word}".`
      : SWEAR_LEVEL_LABEL[m.swearing_level] || "Unfiltered when stuck.";
  } else if (stats.estSwears === 0 && stats.canClaimZeroSwears) {
    unit = "swears remembered.";
    hero = "0";
    subline = "Too polite. Not a single curse word spotted.";
  } else if (m.politeness_score !== null) {
    unit = "polite.";
    hero = (
      <>
        <CountUp to={m.politeness_score} start={on} />
        <span style={{ fontSize: "11cqw" }}>%</span>
      </>
    );
    subline = m.politeness_score >= 70 ? "Civil even when code broke." : "Strict boss energy. Zero fluff.";
  }

  const pills: { k: string; v: string }[] = [];
  if (stats.estSwears !== null && m.politeness_score !== null) {
    pills.push({ k: "Politeness", v: `${m.politeness_score}%` });
  }
  if (isKnown(m.apologized_to_ai)) pills.push({ k: "Said sorry", v: titleize(m.apologized_to_ai) });
  if (isKnown(m.pushed_back)) pills.push({ k: "Pushed back", v: titleize(m.pushed_back) });

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="When the AI got it wrong..."
        b="Swears & manners."
      />
      <div className={on ? "on" : ""} style={{ marginTop: 14 }}>
        <R i={1} className="display num" style={{ fontSize: "24cqw", lineHeight: 0.88 }}>
          {hero}
        </R>
        {unit && (
          <R i={1} className="display" style={{ fontSize: "8.5cqw", marginTop: 4 }}>
            {unit}
          </R>
        )}
        {subline && (
          <R i={2} className="body" style={{ fontSize: "4.8cqw", marginTop: 10, lineHeight: 1.24 }}>
            {subline}
          </R>
        )}

        {pills.length > 0 && (
          <R i={3} className="etq-pills">
            {pills.slice(0, 2).map((p) => (
              <div key={p.k} className="etq-pill">
                <span className="label">{p.k}</span>
                <b className="display">{p.v}</b>
              </div>
            ))}
          </R>
        )}

        {m.pet_peeves.length > 0 && (
          <R i={4} className="peeve-wrap">
            <div className="body" style={{ fontSize: "4.2cqw" }}>
              Set you off fastest:
            </div>
            <div className="peeve-chips">
              {m.pet_peeves.slice(0, 2).map((pv) => (
                <span key={pv} className="peeve-chip">
                  {pv}
                </span>
              ))}
            </div>
          </R>
        )}
      </div>
      <div className="grow" />
      <Tile color={C.lime} style={{ right: -36, bottom: -46, width: 92, height: 92 }} drift />
    </>
  );
}

/* -------------------------------------- 14 If AI Takes Over (Survival) */

function UprisingSlide({ sub, stats }: { sub: SubmissionRecord; stats: CalibratedStats }) {
  const on = useReveal(1900);
  const { survival_pct, verdict } = stats.robotUprising;
  const m = sub.data.manners;
  const proof: string[] = [];
  if (stats.estSwears !== null && stats.estSwears > 0) {
    proof.push(`${fmt(stats.estSwears)} ${stats.estSwears === 1 ? "swear" : "swears"} remembered`);
  } else if (stats.estSwears === 0 && stats.canClaimZeroSwears) {
    proof.push("0 swears remembered");
  }
  if (isKnown(m.apologized_to_ai)) {
    proof.push(m.apologized_to_ai === "never" ? "0 apologies" : `apologized ${m.apologized_to_ai}`);
  }
  if (m.politeness_score !== null) proof.push(`${m.politeness_score}% polite`);

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="If AI ever takes over the world..."
        b="Your chance of being spared."
      />
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={1} className="display num" style={{ fontSize: "27cqw", lineHeight: 0.86 }}>
          <CountUp to={survival_pct} start={on} />
          <span style={{ fontSize: "13cqw" }}>%</span>
        </R>
        <R i={2} className="uprising-track">
          <div className="uprising-fill" style={{ transform: `scaleX(${on ? Math.max(0.06, survival_pct / 100) : 0})` }} />
        </R>
        <R i={3} className="body h2" style={{ marginTop: 18 }}>
          {verdict}
        </R>
        {proof.length > 0 && (
          <R i={4} className="label" style={{ marginTop: 14, opacity: 0.78 }}>
            Based on {proof.join(" · ")}
          </R>
        )}
      </div>
      <div className="grow" />
      <Tile color={C.pink} style={{ left: -32, bottom: -42, width: 98, height: 98 }} drift />
    </>
  );
}

/* -------------------------------------------- 15 2 PM You vs 2 AM You */

function DayVsNightSlide({ split }: { split: DayVsNight }) {
  const on = useReveal(1900);
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Two completely different people used this account..."
        b="2 PM you vs 2 AM you."
      />
      <div className={`split-stack ${on ? "on" : ""}`}>
        <R i={1} className="split-card day">
          <div className="label" style={{ opacity: 0.7 }}>
            2 PM YOU
          </div>
          <div className="display" style={{ fontSize: "6.4cqw", lineHeight: 1.08, marginTop: 8 }}>
            {split.daytime}
          </div>
        </R>
        <R i={3} className="split-card night">
          <div className="label" style={{ color: C.lime }}>
            2 AM YOU
          </div>
          <div className="display" style={{ fontSize: "6.4cqw", lineHeight: 1.08, marginTop: 8 }}>
            {split.midnight}
          </div>
        </R>
      </div>
      <div className="grow" />
    </>
  );
}

/* -------------------------------------------- 16 Out-of-Context Prompts */

function OutOfContextSlide({ items }: { items: string[] }) {
  const on = useReveal(1900);
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Zero explanation. Just things you typed..."
        b="Out of context."
      />
      <div className={`ooc-list ${on ? "on" : ""}`}>
        {items.slice(0, 4).map((q, i) => (
          <R i={i + 1} key={`${i}-${q}`} className="ooc-row">
            <span className="body" style={{ fontSize: "4.6cqw", lineHeight: 1.24 }}>
              {q}
            </span>
          </R>
        ))}
      </div>
      <div className="grow" />
      <Tile color={C.tangerine} style={{ right: -28, bottom: -34, width: 92, height: 92 }} />
    </>
  );
}

/* ------------------------------------- 17 If Your Chat History Leaked */

function LeakReportSlide({ report }: { report: LeakReport }) {
  const on = useReveal(1900);
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Suppose your chat log leaked tomorrow..."
        b="Damage report."
      />
      <div className={on ? "on" : ""} style={{ marginTop: 16 }}>
        <R i={1} className="leak-head">
          <span className="label">CRINGE LEVEL</span>
          <span className="display" style={{ fontSize: "10cqw", lineHeight: 1 }}>
            {report.cringe_score}/10
          </span>
        </R>
        <R i={2} className="leak-meter" aria-hidden>
          {Array.from({ length: 10 }, (_, idx) => (
            <i key={idx} className={idx < report.cringe_score ? "hit" : ""} />
          ))}
        </R>
        <div className="leak-cards">
          {report.hardest_to_explain && (
            <R i={3} className="leak-card dark">
              <div className="label" style={{ color: C.lime }}>
                HARDEST TO EXPLAIN
              </div>
              <div className="body" style={{ fontSize: "4.5cqw", lineHeight: 1.24, marginTop: 6 }}>
                {report.hardest_to_explain}
              </div>
            </R>
          )}
          {report.makes_you_look_smart && (
            <R i={4} className="leak-card light">
              <div className="label" style={{ opacity: 0.72 }}>
                MAKES YOU LOOK LIKE A GENIUS
              </div>
              <div className="body" style={{ fontSize: "4.5cqw", lineHeight: 1.24, marginTop: 6 }}>
                {report.makes_you_look_smart}
              </div>
            </R>
          )}
        </div>
      </div>
      <div className="grow" />
    </>
  );
}

/* ------------------------------------------ 18 live self-playing exchange */

const STREAM_START = 750;
const TURN_GAP = 1400;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const exchangeMs = (turns: ExchangeTurn[]) => STREAM_START + turns.length * TURN_GAP + 4500;

function ExchangeSlide({ turns, bot, brand, c }: { turns: ExchangeTurn[]; bot: string; brand: BrandTheme; c: Ctx }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? turns.length : 0));
  const box = useRef<HTMLDivElement>(null);
  const all = shown >= turns.length;
  const [done, setDone] = useState(all);
  const [reading, setReading] = useState(false);
  const Logo = brand.Logo;
  const aiAvBg = brand.id === "chatgpt" ? C.ink : "#FFFFFF";
  const aiAvFg = brand.id === "chatgpt" ? "#FFFFFF" : C.ink;

  useEffect(() => {
    if (!all || done) return;
    const t = setTimeout(() => setDone(true), 450);
    return () => clearTimeout(t);
  }, [all, done]);

  useEffect(() => c.hold(reading), [reading, c]);

  useEffect(() => {
    if (shown >= turns.length) return;
    const t = setTimeout(() => setShown((k) => k + 1), shown === 0 ? STREAM_START : TURN_GAP);
    return () => clearTimeout(t);
  }, [shown, turns.length]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (el.scrollHeight > el.clientHeight) {
      el.scrollTo({ top: el.scrollHeight, behavior: reducedMotion() ? "auto" : "smooth" });
    }
  }, [shown]);

  const engage = () => {
    if (done && !reading) setReading(true);
  };

  return (
    <>
      <div className="display t" style={{ fontSize: "9.2cqw", marginTop: 6 }}>
        A typical chat with you.
      </div>
      <div className="chat-win" data-no-nav={done || undefined} data-swipe-x>
        <div className="chat-win-bar">
          <div className="chat-win-who">
            <span
              className="chat-win-ico"
              style={{ background: aiAvBg, color: aiAvFg }}
              aria-hidden
            >
              <Logo size={14} />
            </span>
            <span className="label">{bot} · transcript</span>
          </div>
          <span className={`chat-win-live label${all ? " done" : ""}`}>
            {all ? "REPLAYED" : "● LIVE"}
          </span>
        </div>

        <div
          className={`rstream${done ? " done" : ""}`}
          ref={box}
          aria-live="polite"
          onPointerDown={engage}
          onWheel={engage}
          onTouchStart={engage}
        >
          <div className="chain">
            {turns.slice(0, shown).map((turn, i) => (
              <div key={i} className="sin">
                <div className="msg compact">
                  <div className={`mrow${turn.who === "user" ? " mrow-user" : ""}`}>
                    <span
                      className={`av${turn.who === "ai" ? " av-brand" : ""}`}
                      style={{
                        width: 30,
                        height: 30,
                        background: turn.who === "user" ? C.ink : aiAvBg,
                        color: turn.who === "user" ? C.paper : aiAvFg,
                      }}
                      aria-hidden
                    >
                      {turn.who === "user" ? <UserIcon size={15} /> : <Logo size={16} />}
                    </span>
                    <div className="mcol">
                      <div className="mhead">{turn.who === "user" ? "You" : bot}</div>
                      <div className={`mb${turn.who === "ai" ? " mb-reply" : ""}`}>
                        <div className="mtxt">{turn.text}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {!all && (
              <div className="chat-typing label" aria-hidden>
                <span>{shown % 2 === 0 ? "You" : bot} typing</span>
                <span className="chat-dots">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="chat-win-foot label">
          <span>Every session in 2026</span>
          <span>
            {Math.min(shown, turns.length)}/{turns.length} turns
          </span>
        </div>
      </div>
    </>
  );
}

/* ------------------------------ 19 Prompt Hall of Fame (5+ Chat Archive!) */

const DECK_COLORS = [C.paper, C.lime, C.pink, C.sky, C.tangerine, "#A6F4C5", "#FDE08D"];
const DEAL_GAP = 120;
const DEAL_DEPTH = 5;
const dealDelay = (i: number) => Math.max(0, DEAL_DEPTH - 1 - i) * DEAL_GAP;

const DeckCard = memo(function DeckCard({
  item,
  bot,
  brand,
  n,
  total,
  color,
}: {
  item: ArchiveEntry;
  bot: string;
  brand: BrandTheme;
  n: number;
  total: number;
  color: string;
}) {
  const Logo = brand.Logo;
  const aiAvBg = brand.id === "chatgpt" ? C.ink : "#FFFFFF";
  const hasReply = Boolean(item.reply?.trim());
  return (
    <div className="lcard" style={{ background: color }}>
      <div className="arc-top">
        <div className="arc-idx label">
          <b className="display">{String(n).padStart(2, "0")}</b>
          <span>/{String(total).padStart(2, "0")}</span>
        </div>
        <div className="arc-pill label">{item.badge}</div>
      </div>

      <div className="arc-main">
        <div className="arc-kicker label">{item.kicker}</div>
        <div className="arc-quote-box">
          <span className="arc-qmark display" aria-hidden>
            &ldquo;
          </span>
          <FitText className="body arc-quote" size="25px" lines={5} min={15}>
            {item.prompt}
          </FitText>
        </div>
      </div>

      <div className="arc-foot">
        <span className="arc-bot-av" style={{ background: aiAvBg, color: brand.id === "chatgpt" ? C.paper : C.ink }} aria-hidden>
          <Logo size={15} />
        </span>
        <div className="arc-foot-col">
          <div className="arc-foot-who label">{hasReply ? `${bot} verdict` : item.kicker}</div>
          <div className="arc-foot-txt">{hasReply ? item.reply : item.meta || `Archived from your ${bot} history`}</div>
        </div>
      </div>
    </div>
  );
});

function HallOfFameSlide({
  entries,
  bot,
  brand,
  c,
}: {
  entries: ArchiveEntry[];
  bot: string;
  brand: BrandTheme;
  c: Ctx;
}) {
  const n = entries.length;
  const deckRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const held = useRef(false);
  const cRef = useRef(c);
  cRef.current = c;
  const [activeIdx, setActiveIdx] = useState(0);

  const holdOnce = () => {
    if (!held.current) {
      held.current = true;
      cRef.current.hold(true);
    }
  };
  useEffect(() => () => cRef.current.hold(false), []);

  const nextCard = useRef<(() => void) | null>(null);
  const jumpToCard = useRef<((idx: number) => void) | null>(null);
  const found = useRef(false);
  useEffect(() => {
    c.intercept(() => {
      if (found.current || !nextCard.current || n <= 1) return false;
      found.current = true;
      nextCard.current();
      return true;
    });
    return () => c.intercept(null);
  }, [c, n]);

  useEffect(() => {
    const t = window.setTimeout(() => deckRef.current?.classList.add("dealt"), DEAL_DEPTH * DEAL_GAP + 650);
    return () => window.clearTimeout(t);
  }, [n]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || n === 0) return;

    let pos = 0;
    let dragging = false;
    let pointerId = -1;
    let startX = 0;
    let startY = 0;
    let startPos = 0;
    let movedDist = 0;
    let axis: "" | "y" = "";
    let cardH = 340;
    let lastY = 0;
    let lastT = 0;
    let vel = 0;
    let rafId = 0;
    let animId = 0;
    let wheelCooldown = 0;

    const prevHidden = new Array<boolean | null>(n).fill(null);
    const prevZ = new Array<number>(n).fill(-999);

    const prefersReduced = () =>
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const apply = () => {
      rafId = 0;
      const inMotion = !prefersReduced() && (dragging || animId !== 0);
      for (let i = 0; i < n; i++) {
        const el = slideRefs.current[i];
        if (!el) continue;
        let raw = (((pos - i) % n) + n) % n;
        const wrapLimit = n <= 5 ? n / 2 : 2;
        if (raw > wrapLimit) raw -= n;
        const hidden = raw > 1.001 || raw < -4.5;
        if (hidden !== prevHidden[i]) {
          prevHidden[i] = hidden;
          el.style.visibility = hidden ? "hidden" : "";
        }
        if (hidden) continue;
        const progress = Math.min(Math.max(raw, -4), 4);
        const absP = Math.abs(progress);
        const tZ = -90 * absP;
        let tX = 0;
        let scale = 1 - Math.min(absP, 3.5) * 0.032;
        let rotate = 0;
        let tYAdd = 6 - absP * 0.5;
        if (inMotion && raw > 0 && raw < 1) {
          const subVal = Math.sqrt(1 - Math.abs((absP - 0.5) / 0.5));
          rotate = -22 * progress * subVal;
          scale = 1 - 0.36 * subVal * absP;
          tYAdd += 90 * subVal;
          tX = -20 * subVal * absP;
        }
        const tY = progress < 0 ? tYAdd * absP : -tYAdd * absP;
        const z = Math.round((n - absP) * 10) + (raw >= 0 ? 1 : 0);
        if (z !== prevZ[i]) {
          prevZ[i] = z;
          el.style.zIndex = String(z);
        }
        el.style.transform = `translate3d(${tX}%,${tY}%,${tZ}px) rotateZ(${rotate}deg) scale(${scale})`;
      }
    };

    const syncActive = (val: number) => {
      const idx = ((Math.round(val) % n) + n) % n;
      setActiveIdx(idx);
    };

    const scheduleApply = () => {
      if (!rafId) rafId = requestAnimationFrame(apply);
    };
    const stopAnim = () => {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = 0;
      }
    };
    const animateTo = (target: number, duration = 260) => {
      stopAnim();
      const from = pos;
      const delta = target - from;
      if (prefersReduced() || Math.abs(delta) < 0.0005) {
        pos = ((target % n) + n) % n;
        syncActive(pos);
        apply();
        return;
      }
      syncActive(target);
      const t0 = performance.now();
      const step = (now: number) => {
        const u = Math.min(1, (now - t0) / duration);
        const ease = 1 - (1 - u) ** 3;
        pos = from + delta * ease;
        if (u < 1) {
          apply();
          animId = requestAnimationFrame(step);
        } else {
          animId = 0;
          pos = ((target % n) + n) % n;
          syncActive(pos);
          apply();
        }
      };
      animId = requestAnimationFrame(step);
    };

    nextCard.current = () => {
      holdOnce();
      stopAnim();
      animateTo(Math.round(pos) + 1, 300);
    };

    jumpToCard.current = (targetIdx: number) => {
      holdOnce();
      found.current = true;
      stopAnim();
      const cur = ((Math.round(pos) % n) + n) % n;
      if (cur === targetIdx) return;
      const fwd = (targetIdx - cur + n) % n;
      const bwd = fwd - n;
      const diff = Math.abs(fwd) <= Math.abs(bwd) ? fwd : bwd;
      animateTo(Math.round(pos) + diff, 280);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
      holdOnce();
      stopAnim();
      dragging = true;
      axis = "";
      movedDist = 0;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      startPos = pos;
      cardH = stage.clientHeight || 340;
      lastY = e.clientY;
      lastT = performance.now();
      vel = 0;
      stage.classList.add("grabbing");
      try {
        stage.setPointerCapture(pointerId);
      } catch {}
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      movedDist = Math.max(movedDist, Math.hypot(dx, dy));
      if (!axis) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          dragging = false;
          stage.classList.remove("grabbing");
          try {
            stage.releasePointerCapture(pointerId);
          } catch {}
          animateTo(Math.round(startPos), 200);
          return;
        }
        if (Math.abs(dy) > 10) {
          axis = "y";
          found.current = true;
        }
      }
      const now = performance.now();
      const dt = now - lastT;
      if (dt > 0) {
        const instVel = -(e.clientY - lastY) / cardH / dt;
        vel = vel * 0.4 + instVel * 0.6;
        lastY = e.clientY;
        lastT = now;
      }
      pos = startPos - (e.clientY - startY) / cardH;
      scheduleApply();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      stage.classList.remove("grabbing");
      try {
        stage.releasePointerCapture(pointerId);
      } catch {}
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (movedDist < 8 && n > 1) {
        found.current = true;
        animateTo(Math.round(pos) + 1, 280);
        return;
      }
      let target = Math.round(pos);
      if (Math.abs(vel) > 0.00045) target = vel > 0 ? Math.ceil(pos) : Math.floor(pos);
      animateTo(target, 260);
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      found.current = true;
      holdOnce();
      const now = performance.now();
      if (now < wheelCooldown || Math.abs(e.deltaY) < 4) return;
      wheelCooldown = now + 240;
      animateTo(Math.round(pos) + (e.deltaY > 0 ? 1 : -1), 260);
    };

    apply();
    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerup", onPointerUp);
    stage.addEventListener("pointercancel", onPointerUp);
    stage.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      nextCard.current = null;
      jumpToCard.current = null;
      stopAnim();
      if (rafId) cancelAnimationFrame(rafId);
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerup", onPointerUp);
      stage.removeEventListener("pointercancel", onPointerUp);
      stage.removeEventListener("wheel", onWheel);
    };
  }, [n]);

  return (
    <>
      <FitText className="body t" size="7.6cqw" lines={1} style={{ marginTop: 4 }}>
        Prompt Hall of Fame
      </FitText>
      <div className="arc-subrow">
        <div className="label larphint on">
          Chat archive · {n} receipts · tap or swipe
        </div>
        <div className="arc-dots" data-no-nav role="tablist" aria-label="Archive cards">
          {entries.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={activeIdx === i}
              className={`arc-dot${activeIdx === i ? " on" : ""}`}
              onClick={() => jumpToCard.current?.(i)}
              aria-label={`View archive card ${i + 1} of ${n}`}
            />
          ))}
        </div>
      </div>
      <div ref={deckRef} className="ldeck" data-no-nav data-swipe-x>
        <div ref={stageRef} className="larpswiper">
          {entries.map((item, i) => (
            <div
              key={`${item.kind}-${i}`}
              ref={(el) => {
                slideRefs.current[i] = el;
              }}
              className="lslide"
            >
              <div
                className={i < DEAL_DEPTH ? "ldeal" : "ldeal nod"}
                style={i < DEAL_DEPTH ? { animationDelay: `${dealDelay(i)}ms` } : undefined}
              >
                <DeckCard item={item} bot={bot} brand={brand} n={i + 1} total={n} color={DECK_COLORS[i % DECK_COLORS.length]} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------- 20..23 tap-to-reveal awards */

function AwardsIntro({ count }: { count: number }) {
  return (
    <>
      <div className="grow" />
      <div className="display t" style={{ fontSize: "17cqw", marginTop: 12, animationDelay: "120ms" }}>
        {count} {count === 1 ? "award." : "awards."}
      </div>
      <div className="body h2 t" style={{ marginTop: 14, animationDelay: "240ms" }}>
        Nobody voted. Your chats decided.
      </div>
      <div className="grow" />
      <Tile color={C.lime} style={{ right: 30, top: 120, width: 110, height: 110 }} drift />
      <Tile color={C.pink} style={{ left: -30, bottom: 40, width: 90, height: 90 }} />
    </>
  );
}

function SingleAwardSlide({
  a,
  n,
  total,
  bg,
  c,
}: {
  a: WrappedAward;
  n: number;
  total: number;
  bg: string;
  c: Ctx;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    c.hold(!on);
  }, [on, c]);
  useEffect(() => {
    c.intercept(
      on
        ? null
        : () => {
            setOn(true);
            return true;
          },
    );
    return () => c.intercept(null);
  }, [on, c]);

  const dark = bg === C.ink || bg === C.cobalt;
  const cardBg = dark ? C.lime : C.ink;
  const cardFg = dark ? C.ink : C.lime;

  return (
    <>
      <div className="body h t" style={{ marginTop: 10 }}>
        {on ? "And the trophy goes to..." : `Award ${n} of ${total}.`}
      </div>
      <div className={`award-stage${on ? " on" : ""}`}>
        {!on && (
          <div className="taphint label" aria-live="polite">
            Tap to reveal
          </div>
        )}
        <div
          className="award-reveal-box"
          style={{
            background: cardBg,
            color: cardFg,
            boxShadow: `8px 8px 0 ${C.paper}`,
          }}
        >
          <FitText className="display" size="10.4cqw" lines={2}>
            {a.title}
          </FitText>
          {a.stat && (
            <div className="label" style={{ marginTop: 14, color: dark ? C.ink : C.paper }}>
              {a.stat}
            </div>
          )}
          {a.receipt && (
            <div className="body" style={{ marginTop: 10, fontSize: "4.6cqw", lineHeight: 1.24, color: dark ? C.ink : C.paper }}>
              {a.receipt}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ----------------------------------------------------- 24 persona & roast */

function PersonaSlide({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1900);
  const id = sub.data.identity;
  const userName = displayNameOrNull(sub.data);

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="After a whole year of prompts..."
        b={userName ? `${userName} is...` : "You are..."}
      />
      <div className={on ? "on" : ""} style={{ marginTop: 22 }}>
        <R i={1}>
          <div
            style={{
              background: C.ink,
              color: C.lime,
              borderRadius: 24,
              padding: "24px 20px",
              rotate: "-3.5deg",
              boxShadow: `8px 8px 0 ${C.paper}`,
            }}
          >
            <div style={{ fontSize: "14cqw", lineHeight: 1, marginBottom: 10 }}>{id.emoji}</div>
            <FitText className="display" size="10cqw" lines={2}>
              {id.persona}
            </FitText>
            <div className="label" style={{ marginTop: 10, color: C.paper, opacity: 0.82 }}>
              {id.dynamic}
            </div>
          </div>
        </R>
        <R i={3} className="body" style={{ marginTop: 28, fontSize: "5.4cqw", lineHeight: 1.24 }}>
          {id.roast}
        </R>
      </div>
      <div className="grow" />
      <Tile color={C.cobalt} style={{ right: -22, bottom: -24, width: 104, height: 104 }} drift />
    </>
  );
}

/* ----------------------------------------------------- 25 share card studio */

function SeeMore() {
  return (
    <a className="rbtn more" href="#/me" aria-label="See full deep-dive">
      <span className="rico">
        <Arrow />
      </span>
      <span className="rlab">See more</span>
    </a>
  );
}

function FinalCard({
  sub,
  c,
  onUpdateSub,
}: {
  sub: SubmissionRecord;
  c: Ctx;
  onUpdateSub?: (next: SubmissionRecord) => void;
}) {
  useEffect(() => {
    c.hold(true);
    pingFunnelMilestone("story_complete", sub.detected_chatbot, sub.data.meta.coverage);
  }, [c, sub.detected_chatbot, sub.data.meta.coverage]);
  return <CardStudio sub={sub} compact extra={<SeeMore />} onUpdateSub={onUpdateSub} />;
}

/* ------------------------------------------------------------------- builder */

const AWARD_BG = [C.cobalt, C.lime, C.tangerine];

export function buildSlides(sub: SubmissionRecord, onUpdateSub?: (next: SubmissionRecord) => void): Slide[] {
  const brand = getBrandTheme(sub.detected_chatbot);
  const stats = calibrateWrapped(sub.data, sub.submitted_at);
  const bot = chatbotLabel(sub.detected_chatbot, sub.data.meta.chatbot_name);
  const d = sub.data;

  const out: Slide[] = [
    { id: "intro", bg: brand.introBgColor, duration: 5600, render: () => <Intro sub={sub} brand={brand} /> },
    { id: "hours", bg: C.pink, duration: NORMAL, render: () => <HoursSlide sub={sub} stats={stats} /> },
  ];

  if (stats.hasMetrics && stats.estPrompts !== null) {
    out.push({ id: "prompts", bg: C.lime, duration: 9500, render: () => <PromptsSlide sub={sub} stats={stats} /> });
  }

  if (stats.hasMetrics) {
    out.push({ id: "rhythm", bg: C.tangerine, duration: NORMAL, render: () => <RhythmSlide sub={sub} stats={stats} /> });
  }

  const topicQuiz = buildTopicQuiz(sub);
  if (topicQuiz) {
    out.push({ id: "quiz-topic", bg: C.cobalt, duration: Infinity, render: (c) => <QuizSlide q={topicQuiz} c={c} /> });
  }

  if (d.topics.top_topics.length > 0) {
    out.push({ id: "job-desc", bg: C.ink, duration: NORMAL, render: () => <JobDescSlide sub={sub} bot={bot} /> });
  }

  const romanEmpire: RomanEmpire | null =
    d.topics.roman_empire ??
    (d.topics.weirdest_rabbit_hole ? { topic: d.topics.weirdest_rabbit_hole, why: "" } : null);
  if (romanEmpire) {
    out.push({
      id: "roman-empire",
      bg: C.sky,
      duration: 9500,
      render: () => <RomanEmpireSlide empire={romanEmpire} year={d.year} />,
    });
  }

  if (d.topics.graveyard.length > 0) {
    out.push({
      id: "graveyard",
      bg: "#0F1326",
      duration: 10500,
      render: () => <GraveyardSlide items={d.topics.graveyard} year={d.year} />,
    });
  }

  const realEras = [d.topics.eras.q1, d.topics.eras.q2, d.topics.eras.q3_q4].filter(isRealEra);
  if (realEras.length >= 2) {
    out.push({ id: "eras", bg: C.green, duration: 9500, render: () => <ErasSlide sub={sub} /> });
  }

  if (d.manners.toxic_loop.length >= 3) {
    out.push({ id: "toxic-loop", bg: C.cobalt, duration: NORMAL, render: () => <ToxicLoopSlide steps={d.manners.toxic_loop} /> });
  }

  const flags = deriveFlags(sub);
  if (flags.red.length + flags.green.length >= 2) {
    out.push({ id: "flags", bg: C.paper, duration: NORMAL, render: () => <FlagsSlide red={flags.red} green={flags.green} /> });
  }

  const mannersQuiz = buildMannersQuiz(sub);
  if (mannersQuiz) {
    out.push({ id: "quiz-manners", bg: C.tangerine, duration: Infinity, render: (c) => <QuizSlide q={mannersQuiz} c={c} /> });
  }

  if (hasMannersSignal(sub, stats)) {
    out.push({ id: "manners", bg: C.pink, duration: NORMAL, render: () => <MannersSlide sub={sub} stats={stats} /> });
  }

  out.push({ id: "uprising", bg: C.lime, duration: 9500, render: () => <UprisingSlide sub={sub} stats={stats} /> });

  const split: DayVsNight | null =
    d.day_vs_night ??
    (d.identity.contrast ? { daytime: d.identity.contrast.smartest, midnight: d.identity.contrast.wildest } : null);
  if (split) {
    out.push({ id: "day-vs-night", bg: C.cobalt, duration: 9500, render: () => <DayVsNightSlide split={split} /> });
  }

  if (d.out_of_context.length >= 2) {
    out.push({
      id: "out-of-context",
      bg: C.paper,
      duration: 10000,
      render: () => <OutOfContextSlide items={d.out_of_context} />,
    });
  }

  if (d.leak_report) {
    out.push({
      id: "leak-report",
      bg: C.tangerine,
      duration: NORMAL,
      render: () => <LeakReportSlide report={d.leak_report!} />,
    });
  }

  if (d.classic_exchange.length >= 2) {
    out.push({
      id: "exchange",
      bg: C.sky,
      duration: exchangeMs(d.classic_exchange),
      render: (c) => <ExchangeSlide turns={d.classic_exchange} bot={bot} brand={brand} c={c} />,
    });
  }

  const deckEntries = buildArchiveEntries(d);

  if (deckEntries.length > 0) {
    out.push({
      id: "hall-of-fame",
      bg: C.green,
      duration: DEAL_DEPTH * DEAL_GAP + 12000,
      render: (c) => <HallOfFameSlide entries={deckEntries} bot={bot} brand={brand} c={c} />,
    });
  }

  const awards = d.identity.awards.slice(0, 3);
  if (awards.length > 0) {
    out.push({ id: "awards-intro", bg: C.ink, duration: 3600, render: () => <AwardsIntro count={awards.length} /> });
    awards.forEach((a, i) => {
      const bg = AWARD_BG[i % AWARD_BG.length];
      out.push({
        id: `award-${i}`,
        bg,
        duration: 8000,
        render: (c) => <SingleAwardSlide a={a} n={i + 1} total={awards.length} bg={bg} c={c} />,
      });
    });
  }

  out.push(
    { id: "persona", bg: C.pink, duration: 10000, render: () => <PersonaSlide sub={sub} /> },
    { id: "card", bg: C.ink, duration: Infinity, render: (c) => <FinalCard sub={sub} c={c} onUpdateSub={onUpdateSub} /> },
  );

  // Guard against adjacent identical colors if optional slides were omitted
  const alts = [C.paper, C.lime, C.sky, C.tangerine, C.cobalt, C.pink, C.green];
  for (let i = 1; i < out.length - 1; i++) {
    if (out[i].bg === out[i - 1].bg) {
      out[i].bg = alts.find((col) => col !== out[i - 1].bg && col !== out[i + 1]?.bg) ?? C.paper;
    }
  }

  return out;
}
