import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { getBrandTheme } from "./brands";
import { CardStudio } from "./Card";
import {
  CADENCE_LABEL,
  CHATS_TIER_LABEL,
  CONFIDENCE_LABEL,
  COVERAGE_LABEL,
  DAYS_TIER_LABEL,
  DEPTH_LABEL,
  LITERACY_LABEL,
  MONTHS,
  MONTHS_LONG,
  PEAK_TIME_LABEL,
  PROMPT_STYLE_LABEL,
  PUSHBACK_LABEL,
  ROLE_LABEL,
  SWEAR_TIER_LABEL,
  USE_CASE_LABELS,
  activeMonthsCount,
  activeSpanLabel,
  chatbotLabel,
  fmt,
  isKnown,
  isRealEra,
  languagesList,
  planShortLabel,
  smartRoleTitle,
  titleize,
  type PromptHighlight,
  type RelationshipRole,
  type SubmissionRecord,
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

/* ------------------------------------------------------------------ 01 intro */

function Intro({ sub }: { sub: SubmissionRecord }) {
  const theme = getBrandTheme(sub.selected_chatbot);
  const bot = chatbotLabel(sub.selected_chatbot);
  const plan = planShortLabel(sub.plan_tier, sub.data.meta.plan_note);
  const model = sub.data.meta.model_note;
  const cov = COVERAGE_LABEL[sub.data.meta.coverage];
  const Logo = theme.Logo;

  return (
    <>
      <div className="ibg" aria-hidden>
        <img src={theme.introBgImg} alt="" />
      </div>

      <div className="ihead">
        <div
          className="ai-emblem"
          style={
            {
              "--emblem-accent": theme.accent,
              "--emblem-glow": theme.glow,
            } as CSSProperties
          }
        >
          <Logo size={42} />
        </div>
        <div className="iword display">{theme.wordmark}</div>
      </div>

      <div style={{ marginTop: 28 }}>
        <div className="display h ifade" style={{ fontSize: "15.5cqw", animationDelay: "340ms" }}>
          Hey,
          <br />
          <span className="igrad" style={{ backgroundImage: theme.gradient }}>
            HUMAN.
          </span>
        </div>
        <div className="body ifade" style={{ fontSize: "6cqw", marginTop: 16, animationDelay: "580ms" }}>
          You spent {sub.data.year} talking to {bot}. Let's rewind the chaos — honestly.
        </div>
      </div>

      <div className="grow" />
      <div className="label ifade" style={{ animationDelay: "820ms", opacity: 0.84, lineHeight: 1.55 }}>
        {theme.edition} · {sub.data.year}
        <br />
        {plan}
        {model ? ` · ${model}` : ""} · {cov}
      </div>
    </>
  );
}

/* ----------------------------------------------------- 02 volume / footprint */

function Volume({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1900);
  const d = sub.data;
  const v = d.volume;
  const est = v.chats_estimate;
  const hasExactNum = est.value !== null && est.confidence !== "unknown";
  const hasTier = isKnown(v.chats_tier);
  const months = activeMonthsCount(d);
  const langs = languagesList(d);
  const literacy = LITERACY_LABEL[d.research_deep_signals.ai_literacy_tier];

  // Build crisp hero display with ZERO "Unverified" or "Unknown" ever
  let eyebrow = `Chats in ${d.year}`;
  let heroNode: ReactNode;
  let heroLine = "";

  if (hasExactNum) {
    eyebrow = `Chats in ${d.year} · ${CONFIDENCE_LABEL[est.confidence]}`;
    heroNode = (
      <div className="display" style={{ fontSize: "26cqw", lineHeight: 0.9 }}>
        {est.confidence !== "high" && <span style={{ opacity: 0.65 }}>~</span>}
        <CountUp to={est.value!} start={on} />
      </div>
    );
    const daysPart =
      v.active_days_estimate.value !== null && v.active_days_estimate.confidence !== "unknown"
        ? `Across ~${fmt(v.active_days_estimate.value)} active days of ${DEPTH_LABEL[v.avg_session_depth].toLowerCase()}.`
        : isKnown(v.active_days_tier)
          ? `${DAYS_TIER_LABEL[v.active_days_tier]} of ${DEPTH_LABEL[v.avg_session_depth].toLowerCase()}.`
          : `${CADENCE_LABEL[v.cadence]} — ${DEPTH_LABEL[v.avg_session_depth].toLowerCase()}.`;
    heroLine = daysPart;
  } else if (hasTier) {
    eyebrow = `Chats in ${d.year}`;
    heroNode = (
      <FitText className="display" size="21cqw" lines={1}>
        {CHATS_TIER_LABEL[v.chats_tier]}
      </FitText>
    );
    heroLine = `${CADENCE_LABEL[v.cadence]}. ${DEPTH_LABEL[v.avg_session_depth]}.`;
  } else if (months >= 4) {
    eyebrow = `Active months tracked · ${activeSpanLabel(d)}`;
    heroNode = (
      <div className="display" style={{ fontSize: "28cqw", lineHeight: 0.88 }}>
        <CountUp to={months} start={on} />
        <span style={{ fontSize: "12cqw", opacity: 0.6 }}>/12</span>
      </div>
    );
    heroLine = `${CADENCE_LABEL[v.cadence]}. ${DEPTH_LABEL[v.avg_session_depth]} all the way through ${MONTHS_LONG[(d.meta.latest_month_seen ?? 12) - 1]}.`;
  } else {
    eyebrow = `Your ${d.year} rhythm · ${activeSpanLabel(d)}`;
    heroNode = (
      <FitText className="display" size="16cqw" lines={2}>
        {isKnown(v.cadence) ? CADENCE_LABEL[v.cadence] : DEPTH_LABEL[v.avg_session_depth]}
      </FitText>
    );
    const plat = isKnown(d.meta.primary_platform) ? ` on ${titleize(d.meta.primary_platform).toLowerCase()}` : "";
    heroLine = `${DEPTH_LABEL[v.avg_session_depth]}${plat}. ${COVERAGE_LABEL[d.meta.coverage]}.`;
  }

  const footTop = isKnown(v.peak_time_of_day)
    ? `Peak: ${PEAK_TIME_LABEL[v.peak_time_of_day]}`
    : literacy || DEPTH_LABEL[v.avg_session_depth];
  const footBot = langs.length > 1 ? langs.join(" · ") : COVERAGE_LABEL[d.meta.coverage];

  return (
    <>
      <div className="marquee display" aria-hidden>
        <div>please fix this please fix this please fix this</div>
        <div>wait try again wait try again wait try again</div>
        <div>are you sure? are you sure? are you sure?</div>
      </div>
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R className="label">{eyebrow}</R>
        <R i={1} style={{ marginTop: 8 }}>
          {heroNode}
        </R>
      </div>
      <div className="body h2" style={{ marginTop: 14 }}>
        {on ? heroLine : "All year, one prompt at a time."}
      </div>
      <div className={`foot ${on ? "on" : ""}`} style={{ marginTop: 22, justifyContent: "flex-end" }}>
        <R i={3} className="label" style={{ textAlign: "right", lineHeight: 1.55 }}>
          {footTop}
          <br />
          {footBot}
        </R>
      </div>
      <Tile color={C.tangerine} style={{ left: -40, bottom: -64, width: 120, height: 120 }} />
    </>
  );
}

/* ----------------------------------------------------------------- 03 rhythm */

function Rhythm({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1900);
  const d = sub.data;
  const v = d.volume;
  const series = v.monthly_intensity;
  const max = Math.max(1, ...series);
  const activeMonths = activeMonthsCount(d);
  const showMonthChart = activeMonths >= 4;
  const topIdx = v.busiest_month ? v.busiest_month - 1 : series.indexOf(Math.max(...series));
  const bestLabel = topIdx >= 0 && topIdx < 12 ? MONTHS_LONG[topIdx] : "All year";

  const metaBits: string[] = [];
  if (isKnown(v.peak_time_of_day)) metaBits.push(`Peak: ${PEAK_TIME_LABEL[v.peak_time_of_day]}`);
  if (isKnown(v.late_night_frequency) && v.late_night_frequency !== "never") {
    metaBits.push(`Late-night: ${titleize(v.late_night_frequency)}`);
  }
  if (!metaBits.length) {
    metaBits.push(`${activeSpanLabel(d)} · ${DEPTH_LABEL[v.avg_session_depth]}`);
  }

  // Spotlight tiles when only recent 1–3 months were visible (no sad 10-empty-bar chart!)
  const spotlightTiles: { k: string; v: string }[] = [];
  if (isKnown(v.peak_time_of_day)) spotlightTiles.push({ k: "Peak hour", v: PEAK_TIME_LABEL[v.peak_time_of_day] });
  if (isKnown(v.cadence)) spotlightTiles.push({ k: "Cadence", v: CADENCE_LABEL[v.cadence] });
  if (isKnown(v.avg_session_depth)) spotlightTiles.push({ k: "Sessions", v: DEPTH_LABEL[v.avg_session_depth] });
  if (isKnown(d.meta.primary_platform)) spotlightTiles.push({ k: "Platform", v: titleize(d.meta.primary_platform) });
  if (spotlightTiles.length < 4) spotlightTiles.push({ k: "Window", v: activeSpanLabel(d) });

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Every year with AI has a peak meltdown month…"
        b="Your loudest month was"
      />
      <div className={on ? "on" : ""}>
        <R i={1} style={{ marginTop: 4 }}>
          <FitText className="display" size="15cqw" lines={1}>
            {bestLabel}.
          </FitText>
        </R>
        <R i={2} className="body" style={{ marginTop: 8, fontSize: "4.1cqw", lineHeight: 1.26 }}>
          {v.busiest_era_note}
        </R>
        <R i={3} className="label" style={{ marginTop: 8, opacity: 0.78 }}>
          {metaBits.join(" · ")}
        </R>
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

/* ----------------------------------------------------------------- 04 topics */

function Topics({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1800);
  const t = sub.data.topics;
  const rows = useMemo(() => {
    if (t.top_topics.length >= 2) {
      return t.top_topics.slice(0, 4).map((x) => ({ name: x.name, pct: x.share_pct, note: x.era_note }));
    }
    return USE_CASE_LABELS.map(([k, label]) => ({ name: label, pct: t.use_case_mix[k], note: "" }))
      .filter((x) => x.pct > 0)
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 4);
  }, [t]);
  const maxPct = Math.max(1, ...rows.map((r) => r.pct));

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="What did you actually talk about all year?"
        b="Your top obsessions."
      />
      <div className={on ? "on" : ""} style={{ marginTop: 16, display: "grid", gap: 12 }}>
        {rows.map((row, i) => (
          <R i={i + 1} key={row.name}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span className="display" style={{ fontSize: i === 0 ? "6.6cqw" : "5.2cqw", lineHeight: 1.06 }}>
                {row.name}
              </span>
              <span className="label" style={{ color: i === 0 ? C.lime : "inherit", flexShrink: 0 }}>
                {row.pct}%
              </span>
            </div>
            <div className="sbar-track">
              <div
                className={`sbar-fill${i === 0 ? " top" : ""}`}
                style={{ width: on ? `${Math.max(12, (row.pct / maxPct) * 100)}%` : "0%", transitionDelay: `${200 + i * 85}ms` }}
              />
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={5} className="rabbit-box">
          <div className="label" style={{ color: C.lime }}>
            Biggest rabbit hole
          </div>
          <div className="body" style={{ fontSize: "4.2cqw", marginTop: 5, lineHeight: 1.28 }}>
            {t.biggest_rabbit_hole}
          </div>
        </R>
      </div>
    </>
  );
}

/* --------------------------------------------- 05 evolution OR prompt DNA */

function EvolutionOrDna({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1800);
  const d = sub.data;
  const evo = d.topics.year_evolution;
  const r = d.research_deep_signals;
  const langs = languagesList(d);

  const realEras = [
    { k: "JAN – APR", v: evo.early_2026, bg: C.lime, fg: C.ink },
    { k: "MAY – AUG", v: evo.mid_2026, bg: C.pink, fg: C.ink },
    { k: "SEP – DEC", v: evo.late_2026, bg: C.ink, fg: C.lime },
  ].filter((e) => isRealEra(e.v));

  if (realEras.length >= 2) {
    return (
      <>
        <Swap
          on={on}
          className="body h"
          style={{ marginTop: 10 }}
          a="You didn't stay the same from Jan to Dec…"
          b={`Your ${d.year} character arc.`}
        />
        <div className={on ? "on" : ""} style={{ marginTop: 16, display: "grid", gap: 9 }}>
          {realEras.map((e, i) => (
            <R i={i + 1} key={e.k} className="era-card" style={{ background: e.bg, color: e.fg }}>
              <div className="label" style={{ opacity: 0.78 }}>
                {e.k}
              </div>
              <div className="display" style={{ fontSize: "6cqw", marginTop: 4, lineHeight: 1.04 }}>
                {e.v}
              </div>
            </R>
          ))}
        </div>
        <div className="grow" />
        <div className={on ? "on" : ""}>
          <R i={4} className="body" style={{ fontSize: "4.4cqw", lineHeight: 1.28 }}>
            {evo.shift_summary}
          </R>
        </div>
      </>
    );
  }

  // Partial-year fallback (e.g. Free-tier recent months): never show "Insufficient historical evidence"!
  const dnaCards = [
    {
      k: "AI MODE",
      v: LITERACY_LABEL[r.ai_literacy_tier] || PROMPT_STYLE_LABEL[r.prompt_style] || "Power Prompter",
      bg: C.lime,
      fg: C.ink,
    },
    {
      k: "PUSHBACK STYLE",
      v: PUSHBACK_LABEL[r.critical_pushback_level] || "Calls Out Fluff",
      bg: C.pink,
      fg: C.ink,
    },
    {
      k: langs.length > 1 ? "LANGUAGES · CODE-SWITCHES" : "LANGUAGE",
      v: langs.length ? langs.join(" + ") : "Multilingual",
      bg: C.ink,
      fg: C.lime,
    },
  ];

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="How do you actually talk to an AI?"
        b="Your prompt DNA."
      />
      <div className={on ? "on" : ""} style={{ marginTop: 16, display: "grid", gap: 9 }}>
        {dnaCards.map((c, i) => (
          <R i={i + 1} key={c.k} className="era-card" style={{ background: c.bg, color: c.fg }}>
            <div className="label" style={{ opacity: 0.78 }}>
              {c.k}
            </div>
            <div className="display" style={{ fontSize: "6cqw", marginTop: 4, lineHeight: 1.04 }}>
              {c.v}
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={4} className="body" style={{ fontSize: "4.4cqw", lineHeight: 1.28 }}>
          {evo.shift_summary}
        </R>
      </div>
    </>
  );
}

/* ------------------------------------------- 06 etiquette & pet peeves */

function Etiquette({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1900);
  const eq = sub.data.etiquette_and_conflict;
  const est = eq.swear_count_estimate;
  const hasExactSwear = est.value !== null && est.confidence !== "unknown";
  const hasSwearTier = isKnown(eq.swearing_tier);
  const hasPoliteness = eq.politeness_score !== null;

  // Lead with exact swear count ONLY when known; otherwise shine the spotlight on Politeness Score!
  const leadWithSwears = hasExactSwear;

  const knownPills: { k: string; v: string }[] = [];
  if (leadWithSwears && hasPoliteness) knownPills.push({ k: "Politeness", v: `${eq.politeness_score}/100` });
  if (!leadWithSwears && hasSwearTier) knownPills.push({ k: "Swears", v: SWEAR_TIER_LABEL[eq.swearing_tier] });
  if (isKnown(eq.argued_or_corrected)) knownPills.push({ k: "Pushed back", v: titleize(eq.argued_or_corrected) });
  if (isKnown(eq.apologized_to_ai)) knownPills.push({ k: "Apologized", v: titleize(eq.apologized_to_ai) });
  if (isKnown(eq.please_thanks_frequency)) knownPills.push({ k: "Please / thx", v: titleize(eq.please_thanks_frequency) });

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="When the AI got it wrong…"
        b="Here is how you treated it."
      />
      <div className={on ? "on" : ""} style={{ marginTop: 12 }}>
        <R i={1} className="label" style={{ opacity: 0.75 }}>
          {leadWithSwears
            ? `Times you swore · ${CONFIDENCE_LABEL[est.confidence]}`
            : hasPoliteness
              ? "AI Politeness Score"
              : "Swears logged"}
        </R>
        <R i={2} className="display" style={{ fontSize: "24cqw", color: C.lime, lineHeight: 0.9, marginTop: 4 }}>
          {leadWithSwears ? (
            <CountUp to={est.value!} start={on} />
          ) : hasPoliteness ? (
            <>
              <CountUp to={eq.politeness_score!} start={on} />
              <span style={{ fontSize: "10cqw", opacity: 0.65 }}>/100</span>
            </>
          ) : (
            SWEAR_TIER_LABEL[eq.swearing_tier] || "Sharp"
          )}
        </R>

        {knownPills.length > 0 && (
          <R i={3} className="etq-pills">
            {knownPills.slice(0, 3).map((p) => (
              <div key={p.k} className="etq-pill">
                <span className="label">{p.k}</span>
                <b className="display">{p.v}</b>
              </div>
            ))}
          </R>
        )}

        {eq.frustration_triggers.length > 0 && (
          <R i={4} className="triggers-box">
            <div className="label" style={{ color: C.pink, fontSize: 10.5 }}>
              What sets you off fastest
            </div>
            <ul className="trigger-list">
              {eq.frustration_triggers.slice(0, 3).map((tr) => (
                <li key={tr}>{tr}</li>
              ))}
            </ul>
          </R>
        )}
      </div>
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={5} className="body" style={{ fontSize: "4.3cqw", lineHeight: 1.26 }}>
          {eq.etiquette_verdict}
        </R>
      </div>
      <Tile color={C.pink} style={{ right: -38, bottom: -48, width: 92, height: 92 }} drift />
    </>
  );
}

/* ------------------------------------------------------------------- 07 quiz */

function buildQuiz(sub: SubmissionRecord) {
  const topics = sub.data.topics.top_topics;
  if (topics.length >= 3) {
    const answer = topics[0].name;
    const pool = [...topics.slice(1, 4).map((t) => t.name)];
    const fillers = ["Random 2 AM trivia", "Writing formal emails", "Cooking & recipes", "Travel itineraries"];
    for (const f of fillers) {
      if (pool.length < 3 && f.toLowerCase() !== answer.toLowerCase() && !pool.includes(f)) pool.push(f);
    }
    const opts = [answer, ...pool.slice(0, 3)];
    const seed = [...sub.data.wrapped_identity.archetype_title].reduce((a, c) => a + c.charCodeAt(0), 0);
    opts.sort((a, b) => ((a.charCodeAt(0) + seed) % 17) - ((b.charCodeAt(0) + seed) % 17));
    return {
      question: `Quick self-awareness test: what was your #1 topic in ${sub.data.year}?`,
      answer,
      options: opts,
      rightMsg: `Spot on. ${topics[0].share_pct}% of your year lived right there.`,
      wrongMsg: `Nope — your AI says "${answer}" took the crown (${topics[0].share_pct}%).`,
    };
  }

  const role = sub.data.emotional_and_relationship.relationship_role;
  const answer = ROLE_LABEL[role];
  const others = (Object.keys(ROLE_LABEL) as RelationshipRole[])
    .filter((k) => k !== role)
    .slice(0, 3)
    .map((k) => ROLE_LABEL[k]);
  const opts = [answer, ...others].sort();
  return {
    question: "Quick self-awareness test: what role did your AI say you gave it?",
    answer,
    options: opts,
    rightMsg: "Correct. You know your own dynamic.",
    wrongMsg: `Close! Your AI actually called it "${answer}".`,
  };
}

function Quiz({ sub, c }: { sub: SubmissionRecord; c: Ctx }) {
  const q = useMemo(() => buildQuiz(sub), [sub]);
  const [pick, setPick] = useState<string | null>(null);
  const timer = useRef<number>(0);
  const pressed = useRef<string | null>(null);
  useEffect(() => {
    c.hold(!pick);
    if (pick) timer.current = window.setTimeout(c.next, 3200);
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

/* ----------------------------------------------------------- 08 relationship */

function Relationship({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1900);
  const d = sub.data;
  const em = d.emotional_and_relationship;
  const vibes: [string, number][] = [
    ["Curious", em.vibe_split.curious],
    ["Chaotic", em.vibe_split.chaotic],
    ["Polite", em.vibe_split.polite],
    ["Existential", em.vibe_split.existential],
  ];

  const subFacts: string[] = [];
  if (em.anthropomorphism_score !== null) subFacts.push(`Human-ness: ${em.anthropomorphism_score}/100`);
  if (isKnown(em.emotional_venting_frequency)) subFacts.push(`Venting: ${titleize(em.emotional_venting_frequency)}`);
  else if (isKnown(em.life_decisions_delegated)) subFacts.push(`Life calls: ${titleize(em.life_decisions_delegated)}`);
  const langs = languagesList(d);
  if (subFacts.length < 2 && langs.length) subFacts.push(langs.join(" · "));

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Tool, therapist, or 2 AM confidant?"
        b="Your dynamic was…"
      />
      <div className={on ? "on" : ""} style={{ marginTop: 14 }}>
        <R i={1}>
          <div className="role-pill display">{smartRoleTitle(d)}</div>
        </R>
        {subFacts.length > 0 && (
          <R i={2} className="label" style={{ marginTop: 12 }}>
            {subFacts.join(" · ")}
          </R>
        )}
        <R i={3} className="vibe-mini-list">
          {vibes.map(([k, val]) => (
            <div key={k} className="vibe-mini">
              <div className="label">
                <span>{k}</span>
                <span>{val}%</span>
              </div>
              <div className="vbar">
                <i style={{ width: on ? `${val}%` : "0%" }} />
              </div>
            </div>
          ))}
        </R>
      </div>
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={4} className="body" style={{ fontSize: "4.3cqw", lineHeight: 1.26 }}>
          {em.relationship_summary}
        </R>
      </div>
    </>
  );
}

/* ---------------------------------------------------------- 09 hall of fame */

const DECK_COLORS = [C.paper, C.lime, C.pink, C.lilac, C.tangerine, "#7AD6AE"];
const DEAL_GAP = 150;
const DEAL_DEPTH = 4;
const dealDelay = (i: number) => Math.max(0, DEAL_DEPTH - 1 - i) * DEAL_GAP;

const clampText = (s: string, max: number) =>
  s.length > max ? s.slice(0, max - 1).replace(/\s+\S*$/, "") + "…" : s;

const PromptCard = memo(function PromptCard({
  item,
  bot,
  n,
  total,
  color,
}: {
  item: PromptHighlight;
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
        text={clampText(item.prompt_scrubbed, 195)}
        note={clampText(item.ai_commentary, 145)}
        noteWho={bot}
        time={item.approx_month}
        compact
      />
      <div className="lcorner label flip">{corner}</div>
    </div>
  );
});

function HallOfFame({ sub, c }: { sub: SubmissionRecord; c: Ctx }) {
  const all = sub.data.prompts_hall_of_fame;
  const bot = chatbotLabel(sub.selected_chatbot);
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
              key={`${item.category}-${i}`}
              ref={(el) => {
                slideRefs.current[i] = el;
              }}
              className="lslide"
            >
              <div
                className={i < DEAL_DEPTH ? "ldeal" : "ldeal nod"}
                style={i < DEAL_DEPTH ? { animationDelay: `${dealDelay(i)}ms` } : undefined}
              >
                <PromptCard item={item} bot={bot} n={i + 1} total={n} color={DECK_COLORS[i % DECK_COLORS.length]} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/* -------------------------------------------------------------- 10 archetype */

function Archetype({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1900);
  const id = sub.data.wrapped_identity;
  return (
    <>
      <Swap on={on} className="body h" style={{ marginTop: 10 }} a="After a whole year of prompts…" b="You are…" />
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
            <div style={{ fontSize: "13cqw", lineHeight: 1, marginBottom: 8 }}>{id.archetype_emoji}</div>
            <FitText className="display" size="9.6cqw" lines={3}>
              {id.archetype_title}
            </FitText>
          </div>
        </R>
        <R i={3} className="body" style={{ marginTop: 26, fontSize: "5.2cqw", lineHeight: 1.24 }}>
          {id.archetype_tagline}
        </R>
        {id.contrast_pair && (
          <R i={4} className="contrast-strip">
            <div>
              <span className="label">Highbrow</span>
              <b>{id.contrast_pair.highbrow}</b>
            </div>
            <div>
              <span className="label">Unhinged</span>
              <b>{id.contrast_pair.unhinged}</b>
            </div>
          </R>
        )}
      </div>
      <div className="grow" />
      <Tile color={C.cobalt} style={{ right: -22, bottom: -24, width: 104, height: 104 }} drift />
    </>
  );
}

/* ------------------------------------------------------- 11 dedicated awards */

function AwardsSlide({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1400);
  const awards = sub.data.wrapped_identity.awards.slice(0, 3);
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Nobody voted. Your chats decided."
        b={`Your ${sub.data.year} awards.`}
      />
      <div className={`awards-stack ${on ? "on" : ""}`}>
        {awards.map((a, i) => (
          <R i={i + 1} key={a.title} className="award-card">
            <div className="award-top">
              <span className="award-num display">#{i + 1}</span>
              <div style={{ minWidth: 0 }}>
                <div className="display award-title">{a.title}</div>
                <div className="label award-stat">{a.stat}</div>
              </div>
            </div>
            {a.reason && <div className="award-reason">{a.reason}</div>}
          </R>
        ))}
      </div>
      <div className="grow" />
    </>
  );
}

/* ------------------------------------------------ 12 dedicated final verdict */

function Verdict({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1100);
  const d = sub.data;
  const theme = getBrandTheme(sub.selected_chatbot);
  const bot = chatbotLabel(sub.selected_chatbot);
  const Logo = theme.Logo;
  const langs = languagesList(d);
  const chips = [
    LITERACY_LABEL[d.research_deep_signals.ai_literacy_tier],
    PUSHBACK_LABEL[d.research_deep_signals.critical_pushback_level],
    langs.length ? langs.join(" · ") : "",
  ].filter(Boolean);

  return (
    <>
      <div className="ibg" aria-hidden style={{ opacity: 0.45 }}>
        <img src={theme.introBgImg} alt="" />
      </div>
      <div className="v-head t">
        <span
          className="v-logo"
          style={{ color: theme.accent, borderColor: `color-mix(in srgb, ${theme.accent} 45%, transparent)` }}
        >
          <Logo size={24} />
        </span>
        <div className="label" style={{ opacity: 0.85 }}>
          {bot}'s final verdict on your {d.year}
        </div>
      </div>

      <div className={`verdict-wrap ${on ? "on" : ""}`}>
        <R i={1} className="verdict-quote body">
          “{d.wrapped_identity.final_verdict_letter}”
        </R>
        {chips.length > 0 && (
          <R i={2} className="v-chips">
            {chips.map((ch) => (
              <span key={ch} className="v-chip label">
                {ch}
              </span>
            ))}
          </R>
        )}
      </div>
      <div className="grow" />
      <div className="label t" style={{ opacity: 0.65 }}>
        — {bot} · {planShortLabel(sub.plan_tier, d.meta.plan_note)}
      </div>
    </>
  );
}

/* ------------------------------------------------------------- 13 final card */

function SeeMore({ sub }: { sub: SubmissionRecord }) {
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
  const href = sub.is_sample ? `#/sample-me/${sub.selected_chatbot}` : "#/me";
  return (
    <a className={`rbtn more${wide ? " wide" : ""}`} href={href} aria-label="See full deep-dive">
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
  return <CardStudio sub={sub} compact extra={<SeeMore sub={sub} />} />;
}

/* ------------------------------------------------------------------- builder */

export function buildSlides(sub: SubmissionRecord): Slide[] {
  const introTheme = getBrandTheme(sub.selected_chatbot);
  const out: Slide[] = [
    { id: "intro", bg: introTheme.introBgColor, duration: 5600, render: () => <Intro sub={sub} /> },
    { id: "volume", bg: C.pink, duration: NORMAL, render: () => <Volume sub={sub} /> },
    { id: "rhythm", bg: C.tangerine, duration: NORMAL, render: () => <Rhythm sub={sub} /> },
    { id: "topics", bg: C.cobalt, duration: NORMAL, render: () => <Topics sub={sub} /> },
    { id: "evolution", bg: C.paper, duration: NORMAL, render: () => <EvolutionOrDna sub={sub} /> },
    { id: "etiquette", bg: C.ink, duration: NORMAL, render: () => <Etiquette sub={sub} /> },
    { id: "quiz", bg: C.lilac, duration: Infinity, render: (c) => <Quiz sub={sub} c={c} /> },
    { id: "relationship", bg: C.lime, duration: NORMAL, render: () => <Relationship sub={sub} /> },
  ];

  if (sub.data.prompts_hall_of_fame.length > 0) {
    out.push({
      id: "prompts",
      bg: C.green,
      duration: DEAL_DEPTH * DEAL_GAP + 11000,
      render: (c) => <HallOfFame sub={sub} c={c} />,
    });
  }

  out.push({ id: "archetype", bg: C.pink, duration: 9500, render: () => <Archetype sub={sub} /> });

  if (sub.data.wrapped_identity.awards.length > 0) {
    out.push({ id: "awards", bg: C.cobalt, duration: 11000, render: () => <AwardsSlide sub={sub} /> });
  }

  out.push(
    { id: "verdict", bg: introTheme.introBgColor, duration: 11500, render: () => <Verdict sub={sub} /> },
    { id: "card", bg: C.ink, duration: Infinity, render: (c) => <FinalCard sub={sub} c={c} /> },
  );

  return out;
}
