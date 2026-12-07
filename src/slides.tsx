import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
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
  activeMonthsCount,
  activeSpanLabel,
  chatbotLabel,
  fmt,
  isKnown,
  isRealEra,
  languagesList,
  planShortLabel,
  titleize,
  type CalibratedStats,
  type ExchangeTurn,
  type PromptReceipt,
  type SubmissionRecord,
  type WrappedAward,
} from "./schema";
import { Arrow, CountUp, FitText, PromptBubble, R, Swap, Tile, useReveal } from "./ui";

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
  lilac: "#C9B3FF",
};
const NORMAL = 11500;

/* ----------------------------------------------------- 01 intro (brand!) */

function Intro({ sub, brand }: { sub: SubmissionRecord; brand: BrandTheme }) {
  const d = sub.data;
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name);
  const plan = planShortLabel(sub.plan_tier, d.meta.plan_note);
  const model = d.meta.model_note;
  const cov = COVERAGE_LABEL[d.meta.coverage];
  const Logo = brand.Logo;
  const Backdrop = brand.IntroBackdrop;
  const metaParts = [plan, model, cov].filter(Boolean);

  return (
    <>
      <div className="ibg" aria-hidden>
        <Backdrop />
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
          <Logo size={42} />
        </div>
        <div className="iword display">{brand.wordmark}</div>
      </div>

      <div style={{ marginTop: 30 }}>
        <div className="display h ifade" style={{ fontSize: "15cqw", animationDelay: "320ms" }}>
          Your {d.year}
          <br />
          with{" "}
          <span className="igrad" style={{ backgroundImage: brand.gradient }}>
            {bot}.
          </span>
        </div>
        <div className="body ifade" style={{ fontSize: "5.8cqw", marginTop: 16, animationDelay: "560ms" }}>
          Hours, habits, swears, quizzes, and the real prompts you sent.
        </div>
      </div>

      <div className="grow" />
      <div className="label ifade" style={{ animationDelay: "800ms", opacity: 0.84, lineHeight: 1.55 }}>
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
  const on = useReveal(2000);
  const d = sub.data;
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name);

  if (!stats.hasMetrics || stats.estHours === null) {
    return (
      <>
        <div className="grow" />
        <div className={on ? "on" : ""}>
          <R className="label">Limited history</R>
          <R i={1} style={{ marginTop: 10 }}>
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
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R className="label">Time together in {d.year}</R>
        <R i={1} className="display" style={{ fontSize: "24cqw", lineHeight: 0.88, marginTop: 8 }}>
          <span style={{ opacity: 0.6 }}>~</span>
          <CountUp to={stats.estHours} start={on} />
          <span style={{ fontSize: "11cqw", marginLeft: 4 }}>hrs</span>
        </R>
      </div>
      <div className="body h2" style={{ marginTop: 14 }}>
        {on ? hoursKicker(d, stats) : `Adding up your ${d.year}...`}
      </div>
      <div className={`foot ${on ? "on" : ""}`} style={{ marginTop: 22, justifyContent: "flex-end" }}>
        <R i={3} className="label" style={{ textAlign: "right", lineHeight: 1.55 }}>
          {stats.estActiveDays ? `~${fmt(stats.estActiveDays)} active days` : CADENCE_LABEL[stats.effectiveCadence]}
          <br />
          est. from {activeSpanLabel(d)}
        </R>
      </div>
      <Tile color={C.tangerine} style={{ left: -40, bottom: -64, width: 120, height: 120 }} />
    </>
  );
}

/* ----------------------------------------------------- 03 prompts & chats */

function PromptsSlide({ sub, stats }: { sub: SubmissionRecord; stats: CalibratedStats }) {
  const on = useReveal(2000);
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
        <R className="label">Est. prompts sent</R>
        <R i={1} className="display" style={{ fontSize: "23cqw", lineHeight: 0.88, marginTop: 8 }}>
          <span style={{ opacity: 0.55 }}>~</span>
          <CountUp to={stats.estPrompts!} start={on} />
        </R>
        <R i={2} className="body h2" style={{ marginTop: 14 }}>
          {stats.estChats ? `Across ~${fmt(stats.estChats)} chats. ` : ""}
          {CADENCE_LABEL[stats.effectiveCadence]}.
        </R>
      </div>
      <div className={`foot ${on ? "on" : ""}`} style={{ marginTop: 22, justifyContent: "space-between" }}>
        <R i={3} className="label" style={{ lineHeight: 1.5 }}>
          {DEPTH_LABEL[v.session_depth]}
        </R>
        <R i={3} className="label" style={{ textAlign: "right", lineHeight: 1.5 }}>
          {langs.length > 1 ? langs.join(" · ") : activeSpanLabel(d)}
        </R>
      </div>
      <Tile color={C.cobalt} style={{ right: -30, bottom: -46, width: 106, height: 106 }} drift />
    </>
  );
}

/* ----------------------------------------------------- 04 peak month */

function RhythmSlide({ sub, stats }: { sub: SubmissionRecord; stats: CalibratedStats }) {
  const on = useReveal(2100);
  const d = sub.data;
  const v = d.usage;
  const series = v.monthly_intensity;
  const max = Math.max(1, ...series);
  const activeMonths = activeMonthsCount(d);
  const showMonthChart = activeMonths >= 4;
  const topIdx = v.busiest_month ? v.busiest_month - 1 : series.indexOf(Math.max(...series));
  const bestLabel = topIdx >= 0 && topIdx < 12 ? MONTHS_LONG[topIdx] : "All year";

  const spotlightTiles: { k: string; v: string }[] = [];
  if (isKnown(v.peak_time)) spotlightTiles.push({ k: "Peak hour", v: PEAK_TIME_LABEL[v.peak_time] });
  spotlightTiles.push({ k: "Cadence", v: CADENCE_LABEL[stats.effectiveCadence] });
  spotlightTiles.push({ k: "Sessions", v: DEPTH_LABEL[v.session_depth] });
  if (stats.estActiveDays) spotlightTiles.push({ k: "Active days", v: `~${fmt(stats.estActiveDays)}` });
  if (spotlightTiles.length < 4) spotlightTiles.push({ k: "Window", v: activeSpanLabel(d) });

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
        {isKnown(v.peak_time) && (
          <R i={3} className="label" style={{ marginTop: 10, opacity: 0.78 }}>
            Peak hour: {PEAK_TIME_LABEL[v.peak_time]}
          </R>
        )}
      </div>
      <div className="grow" />
      {showMonthChart ? (
        <div className="months">
          {MONTHS.map((label, i) => {
            const val = series[i] ?? 0;
            const empty = val <= 0;
            const pct = empty ? 0 : Math.max(16, (val / max) * 100);
            return (
              <div className="col" key={label}>
                <div
                  className={`b${i === topIdx ? " top" : ""}${empty ? " empty" : ""}`}
                  style={{ height: on ? (empty ? 6 : `${pct}%`) : 12, transitionDelay: `${i * 35}ms` }}
                />
                <span className="label" style={{ fontSize: 11, opacity: empty ? 0.35 : 1 }}>
                  {label[0]}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`spot-grid ${on ? "on" : ""}`}>
          {spotlightTiles.slice(0, 4).map((t, i) => (
            <R i={i + 3} key={t.k} className="spot-tile">
              <div className="label">{t.k}</div>
              <div className="display">{t.v}</div>
            </R>
          ))}
        </div>
      )}
    </>
  );
}

/* ----------------------------------------------------- 05 quiz #1 (topics) */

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
    if (pick) timer.current = window.setTimeout(c.next, 3000);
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

/* ----------------------------------------------------- 06 top topics */

function TopicsSlide({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1900);
  const rows = sub.data.topics.top_topics.slice(0, 4);
  const maxPct = Math.max(1, ...rows.map((r) => r.share_pct));

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="What did you actually talk about all year?"
        b="Your top topics."
      />
      <div className={on ? "on" : ""} style={{ marginTop: 24, display: "grid", gap: 16 }}>
        {rows.map((row, i) => (
          <R i={i + 1} key={row.name}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span className="display" style={{ fontSize: i === 0 ? "7cqw" : "5.4cqw", lineHeight: 1.06 }}>
                {row.name}
              </span>
              <span className="label" style={{ color: i === 0 ? C.lime : "inherit", flexShrink: 0 }}>
                {row.share_pct}%
              </span>
            </div>
            <div className="sbar-track">
              <div
                className={`sbar-fill${i === 0 ? " top" : ""}`}
                style={{ width: on ? `${Math.max(12, (row.share_pct / maxPct) * 100)}%` : "0%", transitionDelay: `${200 + i * 85}ms` }}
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

/* ----------------------------------------------------- 07 things you chased */

function deriveBuiltItems(sub: SubmissionRecord): string[] {
  const direct = sub.data.topics.things_you_built_or_chased;
  if (direct.length >= 2) return direct.slice(0, 4);
  const out: string[] = [];
  if (sub.data.identity.contrast?.smartest) out.push(sub.data.identity.contrast.smartest);
  if (sub.data.identity.contrast?.wildest) out.push(sub.data.identity.contrast.wildest);
  if (sub.data.usage.busiest_reason) out.push(sub.data.usage.busiest_reason);
  for (const a of sub.data.identity.awards) {
    if (out.length < 4 && a.stat && !out.includes(a.stat)) out.push(a.stat);
  }
  return out.slice(0, 4);
}

function BuiltSlide({ items }: { items: string[] }) {
  const on = useReveal(2000);
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Forget broad categories for a second..."
        b="What you actually built and chased."
      />
      <div className={`built-list ${on ? "on" : ""}`}>
        {items.map((item, i) => (
          <R i={i + 1} key={item} className="built-item">
            <span className="built-num display">{i + 1}</span>
            <span className="display" style={{ fontSize: "5.8cqw", lineHeight: 1.08 }}>
              {item}
            </span>
          </R>
        ))}
      </div>
      <div className="grow" />
      <Tile color={C.lime} style={{ left: -34, bottom: -46, width: 108, height: 108 }} />
    </>
  );
}

/* ----------------------------------------------------- 08 weirdest rabbit hole */

function RabbitHoleSlide({ text }: { text: string }) {
  const on = useReveal(2000);
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="And then there was that one side quest..."
        b="Your weirdest rabbit hole."
      />
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={1} className="rabbit-big">
          <div className="label" style={{ color: C.lime, marginBottom: 10 }}>
            UNEXPLAINED 2026 MOMENT
          </div>
          <div className="display" style={{ fontSize: "7.2cqw", lineHeight: 1.08 }}>
            {text}
          </div>
        </R>
      </div>
      <div className="grow" />
      <Tile color={C.tangerine} style={{ right: -26, bottom: -32, width: 96, height: 96 }} drift />
    </>
  );
}

/* ----------------------------------------------------- 09 eras (conditional) */

function ErasSlide({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1900);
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
            <div className="display" style={{ fontSize: "6.2cqw", marginTop: 5, lineHeight: 1.05 }}>
              {e.v}
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
    </>
  );
}

/* ----------------------------------------------------- 10 talking habits */

function deriveTalkingHabits(sub: SubmissionRecord): string[] {
  const direct = sub.data.manners.talking_habits;
  if (direct.length >= 2) return direct.slice(0, 3);
  const out: string[] = [];
  const m = sub.data.manners;
  if (m.apologized_to_ai === "never") out.push("Never apologized to AI once all year");
  else if (m.apologized_to_ai === "often") out.push("Regularly apologized to software");
  if (m.says_please_thanks === "rare" || m.says_please_thanks === "never") out.push("Skips please and thank you, straight to the point");
  else if (m.says_please_thanks === "always" || m.says_please_thanks === "often") out.push("Says please and thank you like it's a real person");
  if (m.pushed_back === "often") out.push("Calls out wrong answers immediately");
  const langs = languagesList(sub.data);
  if (langs.length > 1) out.push(`Switches between ${langs.join(" and ")}`);
  for (const p of m.pet_peeves) {
    if (out.length < 3) out.push(`Zero tolerance for: ${p.toLowerCase()}`);
  }
  return out.slice(0, 3);
}

function HabitsSlide({ sub, habits }: { sub: SubmissionRecord; habits: string[] }) {
  const on = useReveal(2000);
  const langs = languagesList(sub.data);

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="After reading all your prompts..."
        b="How you actually talk to me."
      />
      <div className={`habit-stack ${on ? "on" : ""}`}>
        {habits.map((h, i) => (
          <R i={i + 1} key={h} className="habit-card">
            <div className="label" style={{ color: C.lime, marginBottom: 4 }}>
              HABIT 0{i + 1}
            </div>
            <div className="body" style={{ fontSize: "4.8cqw", lineHeight: 1.22 }}>
              {h}
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
      {langs.length > 0 && (
        <div className={on ? "on" : ""}>
          <R i={4} className="label" style={{ opacity: 0.72 }}>
            Languages: {langs.join(" · ")}
          </R>
        </div>
      )}
    </>
  );
}

/* ----------------------------------------------------- 12 swears & manners */

function hasMannersSignal(sub: SubmissionRecord, stats: CalibratedStats): boolean {
  const m = sub.data.manners;
  return stats.estSwears !== null || m.politeness_score !== null || m.pet_peeves.length > 0;
}

function MannersSlide({ sub, stats }: { sub: SubmissionRecord; stats: CalibratedStats }) {
  const on = useReveal(2000);
  const m = sub.data.manners;

  let eyebrow = "AI Politeness Score";
  let hero: ReactNode = null;
  let subline = "";

  if (stats.estSwears !== null && stats.estSwears > 0) {
    eyebrow = m.top_swear_word ? `Swears · go-to: "${m.top_swear_word}"` : "Est. swears logged";
    hero = (
      <>
        <span style={{ opacity: 0.6 }}>~</span>
        <CountUp to={stats.estSwears} start={on} />
      </>
    );
    subline = SWEAR_LEVEL_LABEL[m.swearing_level] || "Unfiltered when stuck.";
  } else if (stats.estSwears === 0 && stats.canClaimZeroSwears) {
    eyebrow = "Swears found";
    hero = "0";
    subline = "Too polite. The robot uprising will spare you.";
  } else if (m.politeness_score !== null) {
    eyebrow = "AI Politeness Score";
    hero = (
      <>
        <CountUp to={m.politeness_score} start={on} />
        <span style={{ fontSize: "10cqw", opacity: 0.65 }}>/100</span>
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
        <R i={1} className="label" style={{ opacity: 0.8 }}>
          {eyebrow}
        </R>
        <R i={2} className="display" style={{ fontSize: "24cqw", lineHeight: 0.9, marginTop: 6 }}>
          {hero}
        </R>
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
            <div className="label" style={{ opacity: 0.78 }}>
              What set you off fastest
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

/* ------------------------------------------ 13 live self-playing exchange */

const STREAM_START = 750;
const TURN_GAP = 1400;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const exchangeMs = (turns: ExchangeTurn[]) => STREAM_START + turns.length * TURN_GAP + 4500;

function ExchangeSlide({ turns, bot, c }: { turns: ExchangeTurn[]; bot: string; c: Ctx }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? turns.length : 0));
  const box = useRef<HTMLDivElement>(null);
  const all = shown >= turns.length;
  const [done, setDone] = useState(all);
  const [reading, setReading] = useState(false);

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
    const chain = box.current?.firstElementChild as HTMLElement | null;
    const last = chain?.lastElementChild as HTMLElement | null;
    if (!chain || !last || reducedMotion()) return;
    chain.animate([{ transform: `translateY(${last.offsetHeight + 8}px)` }, { transform: "none" }], {
      duration: 420,
      easing: "cubic-bezier(.2,.8,.2,1)",
    });
  }, [shown]);

  const engage = () => {
    if (done && !reading) setReading(true);
  };

  return (
    <>
      <div className="display t" style={{ fontSize: "9.5cqw", marginTop: 10 }}>
        A typical chat with you.
      </div>
      <div
        className={`rstream${done ? " done" : ""}`}
        ref={box}
        aria-live="polite"
        data-no-nav={done || undefined}
        onPointerDown={engage}
        onWheel={engage}
        onTouchStart={engage}
      >
        <div className="chain">
          {turns.slice(0, shown).map((turn, i) => (
            <div key={i} className="sin">
              <div className="msg compact">
                <div className="mrow">
                  <span
                    className="av"
                    style={{
                      width: 26,
                      height: 26,
                      fontSize: 11,
                      background: turn.who === "user" ? C.ink : C.lime,
                      color: turn.who === "user" ? C.paper : C.ink,
                    }}
                    aria-hidden
                  >
                    {turn.who === "user" ? "U" : "AI"}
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
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------ 14 prompt receipts (swipe deck) */

const DECK_COLORS = [C.paper, C.lime, C.pink, C.lilac, C.tangerine, "#7AD6AE"];
const DEAL_GAP = 150;
const DEAL_DEPTH = 4;
const dealDelay = (i: number) => Math.max(0, DEAL_DEPTH - 1 - i) * DEAL_GAP;

const clampText = (s: string, max: number) =>
  s.length > max ? s.slice(0, max - 3).replace(/\s+\S*$/, "") + "..." : s;

const ReceiptCard = memo(function ReceiptCard({
  item,
  bot,
  n,
  total,
  color,
}: {
  item: PromptReceipt;
  bot: string;
  n: number;
  total: number;
  color: string;
}) {
  const corner = (
    <>
      <b className="display">{n}</b>
      <span>/{total}</span>
    </>
  );
  return (
    <div className="lcard" style={{ background: color }}>
      <div className="lcorner label">{corner}</div>
      <div className="label lcard-cat">{item.label}</div>
      <PromptBubble
        who="You"
        badge="U"
        text={clampText(item.prompt, 155)}
        note={item.reply ? clampText(item.reply, 68) : undefined}
        noteWho={bot}
        time={item.month || undefined}
        accent={C.ink}
        noteAccent={C.lime}
        replyBg={C.ink}
        compact
      />
      <div className="lcorner label flip">{corner}</div>
    </div>
  );
});

function ReceiptsSlide({ sub, c }: { sub: SubmissionRecord; c: Ctx }) {
  const all = sub.data.receipts;
  const bot = chatbotLabel(sub.detected_chatbot, sub.data.meta.chatbot_name);
  const n = all.length;
  const deckRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const held = useRef(false);
  const cRef = useRef(c);
  cRef.current = c;

  const holdOnce = () => {
    if (!held.current) {
      held.current = true;
      cRef.current.hold(true);
    }
  };
  useEffect(() => () => cRef.current.hold(false), []);

  const nextCard = useRef<(() => void) | null>(null);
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
    const t = window.setTimeout(() => deckRef.current?.classList.add("dealt"), DEAL_DEPTH * DEAL_GAP + 800);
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
    let axis: "" | "y" = "";
    let cardH = 380;
    let lastY = 0;
    let lastT = 0;
    let vel = 0;
    let rafId = 0;
    let animId = 0;
    let wheelCooldown = 0;

    const prevHidden = new Array<boolean | null>(n).fill(null);
    const prevZ = new Array<number>(n).fill(-999);

    const apply = () => {
      rafId = 0;
      const inMotion = dragging || animId !== 0;
      for (let i = 0; i < n; i++) {
        const el = slideRefs.current[i];
        if (!el) continue;
        let raw = (((pos - i) % n) + n) % n;
        if (raw > 2) raw -= n;
        const hidden = raw > 1.001 || raw < -4.5;
        if (hidden !== prevHidden[i]) {
          prevHidden[i] = hidden;
          el.style.visibility = hidden ? "hidden" : "";
        }
        if (hidden) continue;
        const progress = Math.min(Math.max(raw, -4), 4);
        const absP = Math.abs(progress);
        const tZ = -100 * absP;
        let tX = 0;
        let scale = 1;
        let rotate = 0;
        let tYAdd = 8 - absP * 0.7;
        if (inMotion && raw > 0 && raw < 1) {
          const subVal = Math.sqrt(1 - Math.abs((absP - 0.5) / 0.5));
          rotate = -26 * progress * subVal;
          scale = 1 - 0.45 * subVal * absP;
          tYAdd += 96 * subVal;
          tX = -24 * subVal * absP;
        }
        const tY = progress < 0 ? tYAdd * absP : -tYAdd * absP;
        const z = n - Math.abs(Math.round(raw));
        if (z !== prevZ[i]) {
          prevZ[i] = z;
          el.style.zIndex = String(z);
        }
        el.style.transform = `translate3d(${tX}%,${tY}%,${tZ}px) rotateZ(${rotate}deg) scale(${scale})`;
      }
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
    const animateTo = (target: number, duration = 280) => {
      stopAnim();
      const from = pos;
      const delta = target - from;
      if (Math.abs(delta) < 0.0005) {
        pos = ((target % n) + n) % n;
        apply();
        return;
      }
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
          apply();
        }
      };
      animId = requestAnimationFrame(step);
    };

    nextCard.current = () => {
      holdOnce();
      stopAnim();
      animateTo(Math.round(pos) + 1, 320);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
      holdOnce();
      stopAnim();
      dragging = true;
      axis = "";
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      startPos = pos;
      cardH = stage.clientHeight || 380;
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
      if (!axis) {
        const dx = e.clientX - startX,
          dy = e.clientY - startY;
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
      wheelCooldown = now + 260;
      animateTo(Math.round(pos) + (e.deltaY > 0 ? 1 : -1), 280);
    };

    apply();
    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerup", onPointerUp);
    stage.addEventListener("pointercancel", onPointerUp);
    stage.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      nextCard.current = null;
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
      <FitText className="body t" size="7.8cqw" lines={1} style={{ marginTop: 4 }}>
        Prompt Hall of Fame
      </FitText>
      <div className="label larphint on" style={{ marginTop: 4 }}>
        Swipe up or down · {n} receipts
      </div>
      <div ref={deckRef} className="ldeck" data-no-nav data-swipe-x>
        <div ref={stageRef} className="larpswiper">
          {all.map((item, i) => (
            <div
              key={`${item.tag}-${i}`}
              ref={(el) => {
                slideRefs.current[i] = el;
              }}
              className="lslide"
            >
              <div
                className={i < DEAL_DEPTH ? "ldeal" : "ldeal nod"}
                style={i < DEAL_DEPTH ? { animationDelay: `${dealDelay(i)}ms` } : undefined}
              >
                <ReceiptCard item={item} bot={bot} n={i + 1} total={n} color={DECK_COLORS[i % DECK_COLORS.length]} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------- 15..18 tap-to-reveal awards */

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
  const shadow = dark ? C.paper : C.paper;

  return (
    <>
      <div className="label t" style={{ opacity: 0.78 }}>
        AWARD {n} OF {total}
      </div>
      <div className="body h t" style={{ marginTop: 10, animationDelay: "100ms" }}>
        {on ? "And the trophy goes to..." : "Tap to open your award."}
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
            boxShadow: `8px 8px 0 ${shadow}`,
          }}
        >
          <div className="label" style={{ opacity: 0.76 }}>
            ★ #{n}
          </div>
          <FitText className="display" size="10.2cqw" lines={2} style={{ marginTop: 8 }}>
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

/* ----------------------------------------------------- 19 persona & roast */

function PersonaSlide({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(2000);
  const id = sub.data.identity;

  return (
    <>
      <Swap on={on} className="body h" style={{ marginTop: 10 }} a="After a whole year of prompts..." b="You are..." />
      <div className={on ? "on" : ""} style={{ marginTop: 18 }}>
        <R i={1}>
          <div
            style={{
              background: C.ink,
              color: C.lime,
              borderRadius: 24,
              padding: "22px 20px",
              rotate: "-3.5deg",
              boxShadow: `8px 8px 0 ${C.paper}`,
            }}
          >
            <div style={{ fontSize: "13cqw", lineHeight: 1, marginBottom: 8 }}>{id.emoji}</div>
            <FitText className="display" size="9.6cqw" lines={2}>
              {id.persona}
            </FitText>
            <div className="label" style={{ marginTop: 10, color: C.paper, opacity: 0.8 }}>
              {id.dynamic}
            </div>
          </div>
        </R>
        <R i={3} className="body" style={{ marginTop: 24, fontSize: "5.1cqw", lineHeight: 1.24 }}>
          {id.roast}
        </R>
        {id.contrast && (
          <R i={4} className="contrast-strip">
            <div>
              <span className="label">Smartest ask</span>
              <b>{id.contrast.smartest}</b>
            </div>
            <div>
              <span className="label">Wildest ask</span>
              <b>{id.contrast.wildest}</b>
            </div>
          </R>
        )}
      </div>
      <div className="grow" />
      <Tile color={C.cobalt} style={{ right: -22, bottom: -24, width: 104, height: 104 }} drift />
    </>
  );
}

/* ----------------------------------------------------- 20 share card studio */

function SeeMore() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    try {
      if (sessionStorage.getItem("aiwrapped.seemore")) return;
    } catch {}
    const a = setTimeout(() => {
      setWide(true);
      try {
        sessionStorage.setItem("aiwrapped.seemore", "1");
      } catch {}
    }, 500);
    const b = setTimeout(() => setWide(false), 3200);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);
  return (
    <a className={`rbtn more${wide ? " wide" : ""}`} href="#/me" aria-label="See full deep-dive">
      <span className="rico">
        <span className="rpill" aria-hidden>
          <span>See more</span>
        </span>
        <Arrow />
      </span>
      <span className="rlab">See more</span>
    </a>
  );
}

function FinalCard({ sub, c }: { sub: SubmissionRecord; c: Ctx }) {
  useEffect(() => c.hold(true), [c]);
  return <CardStudio sub={sub} compact extra={<SeeMore />} />;
}

/* ------------------------------------------------------------------- builder */

const AWARD_BG = [C.cobalt, C.lime, C.tangerine];

export function buildSlides(sub: SubmissionRecord): Slide[] {
  const brand = getBrandTheme(sub.detected_chatbot);
  const stats = calibrateWrapped(sub.data, sub.submitted_at);
  const bot = chatbotLabel(sub.detected_chatbot, sub.data.meta.chatbot_name);

  const out: Slide[] = [
    { id: "intro", bg: brand.introBgColor, duration: 5600, render: () => <Intro sub={sub} brand={brand} /> },
    { id: "hours", bg: C.pink, duration: NORMAL, render: () => <HoursSlide sub={sub} stats={stats} /> },
  ];

  if (stats.hasMetrics && stats.estPrompts !== null) {
    out.push({ id: "prompts", bg: C.lime, duration: 10000, render: () => <PromptsSlide sub={sub} stats={stats} /> });
  }

  out.push({ id: "rhythm", bg: C.tangerine, duration: NORMAL, render: () => <RhythmSlide sub={sub} stats={stats} /> });

  const topicQuiz = buildTopicQuiz(sub);
  if (topicQuiz) {
    out.push({ id: "quiz-topic", bg: C.cobalt, duration: Infinity, render: (c) => <QuizSlide q={topicQuiz} c={c} /> });
  }

  if (sub.data.topics.top_topics.length > 0) {
    out.push({ id: "topics", bg: C.ink, duration: NORMAL, render: () => <TopicsSlide sub={sub} /> });
  }

  const builtItems = deriveBuiltItems(sub);
  if (builtItems.length >= 2) {
    out.push({ id: "built", bg: C.paper, duration: NORMAL, render: () => <BuiltSlide items={builtItems} /> });
  }

  if (sub.data.topics.weirdest_rabbit_hole) {
    out.push({
      id: "rabbit-hole",
      bg: C.lilac,
      duration: 10000,
      render: () => <RabbitHoleSlide text={sub.data.topics.weirdest_rabbit_hole} />,
    });
  }

  const realEras = [sub.data.topics.eras.q1, sub.data.topics.eras.q2, sub.data.topics.eras.q3_q4].filter(isRealEra);
  if (realEras.length >= 2) {
    out.push({ id: "eras", bg: C.green, duration: 10500, render: () => <ErasSlide sub={sub} /> });
  }

  const habits = deriveTalkingHabits(sub);
  if (habits.length >= 2) {
    out.push({ id: "habits", bg: C.ink, duration: NORMAL, render: () => <HabitsSlide sub={sub} habits={habits} /> });
  }

  const mannersQuiz = buildMannersQuiz(sub);
  if (mannersQuiz) {
    out.push({ id: "quiz-manners", bg: C.tangerine, duration: Infinity, render: (c) => <QuizSlide q={mannersQuiz} c={c} /> });
  }

  if (hasMannersSignal(sub, stats)) {
    out.push({ id: "manners", bg: C.pink, duration: NORMAL, render: () => <MannersSlide sub={sub} stats={stats} /> });
  }

  if (sub.data.classic_exchange.length >= 2) {
    out.push({
      id: "exchange",
      bg: C.lilac,
      duration: exchangeMs(sub.data.classic_exchange),
      render: (c) => <ExchangeSlide turns={sub.data.classic_exchange} bot={bot} c={c} />,
    });
  }

  if (sub.data.receipts.length > 0) {
    out.push({
      id: "receipts",
      bg: C.green,
      duration: DEAL_DEPTH * DEAL_GAP + 12000,
      render: (c) => <ReceiptsSlide sub={sub} c={c} />,
    });
  }

  const awards = sub.data.identity.awards.slice(0, 3);
  if (awards.length > 0) {
    out.push({ id: "awards-intro", bg: C.ink, duration: 3800, render: () => <AwardsIntro count={awards.length} /> });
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
    { id: "persona", bg: C.pink, duration: 10500, render: () => <PersonaSlide sub={sub} /> },
    { id: "card", bg: C.ink, duration: Infinity, render: (c) => <FinalCard sub={sub} c={c} /> },
  );

  // Guard against adjacent identical colors if optional slides were omitted
  const alts = [C.paper, C.lime, C.lilac, C.tangerine, C.cobalt];
  for (let i = 1; i < out.length - 1; i++) {
    if (out[i].bg === out[i - 1].bg) {
      out[i].bg = alts.find((col) => col !== out[i - 1].bg && col !== out[i + 1]?.bg) ?? C.paper;
    }
  }

  return out;
}
