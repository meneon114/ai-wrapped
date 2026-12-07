import { useEffect, useRef, type ReactNode } from "react";
import { MotionConfig, motion, useInView, type Variants } from "motion/react";
import { CardStudio } from "./Card";
import { Logo } from "./Landing";
import { nav } from "./research";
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
  SWEAR_TIER_LABEL,
  USE_CASE_LABELS,
  activeMonthsCount,
  activeSpanLabel,
  chatbotLabel,
  isKnown,
  isRealEra,
  languagesList,
  planShortLabel,
  smartRoleTitle,
  titleize,
  type SubmissionRecord,
} from "./schema";
import { Arrow, CountUp, FitText, PromptBubble } from "./ui";
import "./me.css";

const EASE = [0.16, 1, 0.3, 1] as const;
const rise = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.7, ease: EASE },
};
const growY: Variants = {
  off: { scaleY: 0 },
  on: (i: number) => ({ scaleY: 1, transition: { delay: 0.15 + i * 0.035, duration: 0.6, ease: EASE } }),
};
const growX: Variants = {
  off: { scaleX: 0 },
  on: (i: number) => ({ scaleX: 1, transition: { delay: 0.1 + i * 0.08, duration: 0.8, ease: EASE } }),
};
const fadeN: Variants = {
  off: { opacity: 0 },
  on: (i: number) => ({ opacity: 1, transition: { delay: 0.45 + i * 0.035, duration: 0.3 } }),
};
const chart = { initial: "off", whileInView: "on", viewport: { once: true, amount: 0.35 } } as const;

function Num({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  return (
    <span ref={ref} className="me-num">
      <CountUp to={to} start={seen} ms={1100} />
    </span>
  );
}

const Row = ({ k, v, s, stack }: { k: string; v: ReactNode; s?: ReactNode; stack?: boolean }) => (
  <motion.div className={`me-row${stack ? " stack" : ""}`} {...rise}>
    <div className="label k">{k}</div>
    <div className="v">{v}</div>
    {s && <div className="s">{s}</div>}
  </motion.div>
);

type Chapter = { id: string; name: string };

function Band({
  ch,
  n,
  total,
  tone,
  kicker,
  title,
  children,
  refCb,
}: {
  ch: Chapter;
  n: number;
  total: number;
  tone: string;
  kicker: string;
  title: ReactNode;
  children: ReactNode;
  refCb: (el: HTMLElement | null) => void;
}) {
  return (
    <section ref={refCb} className={`me-band t-${tone}`} aria-labelledby={`me-h-${ch.id}`}>
      <div className="me-in">
        <motion.header className="me-head" {...rise}>
          <div className="label">
            {String(n).padStart(2, "0")} / {String(total).padStart(2, "0")} · {kicker}
          </div>
          <h2 id={`me-h-${ch.id}`} className="display">
            {title}
          </h2>
        </motion.header>
        <div className="me-body">{children}</div>
      </div>
    </section>
  );
}

function useChapterProgress(
  sections: React.RefObject<(HTMLElement | null)[]>,
  dashes: React.RefObject<(HTMLElement | null)[]>,
  id: string,
) {
  useEffect(() => {
    dashes.current.forEach((d) => d?.style.setProperty("--p", "0"));
    let raf = 0;
    const update = () => {
      raf = 0;
      const mid = window.innerHeight * 0.35;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      sections.current.forEach((el, i) => {
        const d = dashes.current[i];
        if (!el || !d) return;
        const r = el.getBoundingClientRect();
        const last = i === sections.current.length - 1;
        const p = atEnd || (last && r.top <= 64) ? 1 : Math.min(1, Math.max(0, (mid - r.top) / r.height));
        d.style.setProperty("--p", String(p));
      });
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, [sections, dashes, id]);
}

export function MePage({ sub }: { sub: SubmissionRecord | null }) {
  const sections = useRef<(HTMLElement | null)[]>([]);
  const dashes = useRef<(HTMLElement | null)[]>([]);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [sub?.id]);

  useChapterProgress(sections, dashes, sub?.id ?? "none");

  if (!sub) {
    return (
      <div className="page">
        <div className="wrap nav">
          <Logo />
        </div>
        <main className="wrap" style={{ padding: "60px 24px" }}>
          <h1 className="display" style={{ fontSize: 48 }}>
            Nothing unwrapped yet.
          </h1>
          <p style={{ fontSize: 18, margin: "16px 0 28px" }}>
            Copy the prompt on the homepage and paste your chatbot's reply to generate your 2026 deep-dive.
          </p>
          <a className="btn" href="#/">
            Back to home <Arrow />
          </a>
        </main>
      </div>
    );
  }

  const d = sub.data;
  const bot = chatbotLabel(sub.selected_chatbot);
  const plan = planShortLabel(sub.plan_tier, d.meta.plan_note);
  const storyHref = sub.is_sample ? `#/sample/${sub.selected_chatbot}` : "#/story";
  const pad2 = (n: number) => String(n).padStart(2, "0");

  const chapters: Chapter[] = [
    { id: "you", name: "You" },
    { id: "numbers", name: "Your 2026 footprint" },
    { id: "when", name: "When you talked" },
    { id: "topics", name: "What you talked about" },
    { id: "etiquette", name: "Politeness & pet peeves" },
    { id: "dynamic", name: "Your AI dynamic" },
    ...(d.prompts_hall_of_fame.length ? [{ id: "prompts", name: "Prompt Hall of Fame" }] : []),
    { id: "card", name: "Your share card" },
  ];
  const total = chapters.length;
  const cardAt = total - 1;
  const reg = (i: number) => (el: HTMLElement | null) => {
    sections.current[i] = el;
  };
  const smooth = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") as ScrollBehavior;
  const jump = (i: number) => sections.current[i]?.scrollIntoView({ behavior: smooth() });
  const toCard = () => cardRef.current?.scrollIntoView({ behavior: smooth() });

  const v = d.volume;
  const r = d.research_deep_signals;
  const langs = languagesList(d);
  const months = activeMonthsCount(d);
  const hasChatsNum = v.chats_estimate.value !== null && v.chats_estimate.confidence !== "unknown";
  const hasChatsTier = isKnown(v.chats_tier);
  const maxM = Math.max(1, ...v.monthly_intensity);
  const hasGoodMonthChart = months >= 4;
  const topM = v.busiest_month ? v.busiest_month - 1 : v.monthly_intensity.indexOf(Math.max(...v.monthly_intensity));

  // Build Band 02 rows strictly from KNOWN stats (never "Unverified" / "Unknown")
  const footprintRows: { k: string; v: ReactNode; s: string }[] = [];
  if (v.active_days_estimate.value !== null && v.active_days_estimate.confidence !== "unknown") {
    footprintRows.push({
      k: "Active days",
      v: (
        <>
          {v.active_days_estimate.confidence !== "high" && "~"}
          <Num to={v.active_days_estimate.value} />
        </>
      ),
      s: CONFIDENCE_LABEL[v.active_days_estimate.confidence],
    });
  } else if (isKnown(v.active_days_tier)) {
    footprintRows.push({ k: "Active days", v: DAYS_TIER_LABEL[v.active_days_tier], s: activeSpanLabel(d) });
  }
  footprintRows.push({ k: "Session style", v: DEPTH_LABEL[v.avg_session_depth], s: CADENCE_LABEL[v.cadence] });
  if (isKnown(v.peak_time_of_day)) {
    footprintRows.push({
      k: "Peak hour",
      v: PEAK_TIME_LABEL[v.peak_time_of_day],
      s: isKnown(v.late_night_frequency) ? `late-night: ${titleize(v.late_night_frequency)}` : activeSpanLabel(d),
    });
  }
  if (LITERACY_LABEL[r.ai_literacy_tier]) {
    footprintRows.push({
      k: "AI mode",
      v: LITERACY_LABEL[r.ai_literacy_tier],
      s: PROMPT_STYLE_LABEL[r.prompt_style] || "observed prompt style",
    });
  }
  if (langs.length) {
    footprintRows.push({
      k: "Languages",
      v: langs.join(" · "),
      s: isKnown(r.multilingual_use.code_switching) ? `code-switching: ${r.multilingual_use.code_switching}` : "detected languages",
    });
  }
  if (isKnown(d.meta.primary_platform) && footprintRows.length < 4) {
    footprintRows.push({ k: "Platform", v: titleize(d.meta.primary_platform), s: COVERAGE_LABEL[d.meta.coverage] });
  }

  const realEras = [
    { k: "Jan – Apr", v: d.topics.year_evolution.early_2026 },
    { k: "May – Aug", v: d.topics.year_evolution.mid_2026 },
    { k: "Sep – Dec", v: d.topics.year_evolution.late_2026 },
  ].filter((e) => isRealEra(e.v));

  const useCases = USE_CASE_LABELS.map(([k, label]) => [label, d.topics.use_case_mix[k]] as [string, number])
    .filter(([, val]) => val > 0)
    .sort((a, b) => b[1] - a[1]);

  const eq = d.etiquette_and_conflict;
  const hasSwearNum = eq.swear_count_estimate.value !== null && eq.swear_count_estimate.confidence !== "unknown";

  // Build Band 05 2x2 grid strictly from KNOWN etiquette signals
  const eqCells: { k: string; v: ReactNode; s: string; small?: boolean }[] = [];
  if (eq.politeness_score !== null) {
    eqCells.push({
      k: "Politeness",
      v: (
        <>
          <Num to={eq.politeness_score} />%
        </>
      ),
      s: isKnown(eq.please_thanks_frequency) ? `please & thanks: ${eq.please_thanks_frequency}` : "overall tone score",
    });
  }
  if (hasSwearNum) {
    eqCells.push({ k: "Swears", v: <Num to={eq.swear_count_estimate.value!} />, s: CONFIDENCE_LABEL[eq.swear_count_estimate.confidence] });
  } else if (isKnown(eq.swearing_tier)) {
    eqCells.push({ k: "Swears", v: SWEAR_TIER_LABEL[eq.swearing_tier], s: "observed swearing tier" });
  }
  if (isKnown(eq.argued_or_corrected)) {
    eqCells.push({ k: "Pushed back", v: titleize(eq.argued_or_corrected), s: "argued or corrected it", small: true });
  }
  if (isKnown(eq.apologized_to_ai)) {
    eqCells.push({ k: "Apologized", v: titleize(eq.apologized_to_ai), s: "said sorry to software", small: true });
  }
  if (eqCells.length < 4 && PUSHBACK_LABEL[r.critical_pushback_level]) {
    eqCells.push({ k: "Critique style", v: PUSHBACK_LABEL[r.critical_pushback_level], s: "how you verify AI", small: true });
  }
  if (eqCells.length < 4 && isKnown(d.emotional_and_relationship.validation_seeking)) {
    eqCells.push({ k: "Validation", v: titleize(d.emotional_and_relationship.validation_seeking), s: "validation seeking", small: true });
  }

  const em = d.emotional_and_relationship;
  const vibes: [string, number][] = [
    ["Curious", em.vibe_split.curious],
    ["Chaotic", em.vibe_split.chaotic],
    ["Polite", em.vibe_split.polite],
    ["Existential", em.vibe_split.existential],
  ];

  const stickerSub = isKnown(v.peak_time_of_day)
    ? `Peak: ${PEAK_TIME_LABEL[v.peak_time_of_day]}`
    : v.busiest_month
      ? `Peak month: ${MONTHS_LONG[v.busiest_month - 1]}`
      : DEPTH_LABEL[v.avg_session_depth];

  return (
    <MotionConfig reducedMotion="user">
      <div className="page me-page">
        <div className="me-top">
          <div className="me-bar">
            <a
              href="#/"
              className="label me-link"
              onClick={(e) => {
                if (nav.moved) {
                  e.preventDefault();
                  history.back();
                }
              }}
            >
              <Arrow dir="left" size={14} />
              <span>{nav.moved ? "Back" : "Home"}</span>
            </a>
            <span className="label me-title">
              {sub.is_sample ? "SAMPLE · " : ""}AI WRAPPED · {bot.toUpperCase()} {d.year}
            </span>
            <a href={storyHref} className="label me-link">
              <span>Replay story</span>
              <Arrow dir="up" size={14} />
            </a>
          </div>
          <nav className="me-dashes" aria-label="Chapters">
            {chapters.map((c, i) => (
              <button key={c.id} onClick={() => jump(i)} aria-label={`Jump to ${c.name}`} title={c.name}>
                <i
                  ref={(el) => {
                    dashes.current[i] = el;
                  }}
                />
              </button>
            ))}
          </nav>
        </div>

        <main>
          {/* 01 · You */}
          <section ref={reg(0)} className="me-band me-intro t-ink" aria-label={d.wrapped_identity.archetype_title}>
            <div className="me-tile a" aria-hidden />
            <div className="me-tile b" aria-hidden />
            <div className="me-in me-hero-in">
              <div className="me-hero-text">
                <motion.div className="me-pills" {...rise}>
                  <span className="label me-pill">01 / {pad2(total)}</span>
                  <span className="label me-pill lime">{bot}</span>
                  <span className="label me-pill pink">{plan}</span>
                  {d.meta.model_note && <span className="label me-pill">{d.meta.model_note}</span>}
                  <span className="label me-pill">{COVERAGE_LABEL[d.meta.coverage]}</span>
                </motion.div>
                <motion.h1
                  tabIndex={-1}
                  className="display me-name"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, ease: EASE }}
                >
                  <FitText size="clamp(44px, 10vw, 96px)" lines={2}>
                    {d.wrapped_identity.archetype_title}
                  </FitText>
                </motion.h1>
                <motion.div
                  className="me-sticker"
                  initial={{ opacity: 0, rotate: 4, scale: 0.92 }}
                  animate={{ opacity: 1, rotate: -3, scale: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.25 }}
                >
                  <div className="display">{smartRoleTitle(d)}</div>
                  <div className="label">{stickerSub}</div>
                </motion.div>
                <motion.p className="me-line" {...rise}>
                  {d.wrapped_identity.archetype_tagline}
                </motion.p>
                <motion.div className="me-cta" {...rise}>
                  <button className="btn lime" onClick={toCard}>
                    Get your share card <Arrow dir="down" />
                  </button>
                  <a className="btn ghost" href={storyHref}>
                    Replay story <Arrow />
                  </a>
                </motion.div>
              </div>

              <div className={`me-hero-side${d.wrapped_identity.awards.length > 0 ? " with-sig" : ""}`}>
                {d.wrapped_identity.awards.length > 0 && (
                  <div className="me-awards">
                    <motion.div className="label me-sub" {...rise}>
                      Your {d.year} awards
                    </motion.div>
                    {d.wrapped_identity.awards.map((a, idx) => (
                      <motion.div key={a.title} className="me-award" {...rise}>
                        <span className={`me-medal p${idx + 1}`}>#{idx + 1}</span>
                        <div className="me-award-t">
                          <div className="display">{a.title}</div>
                          {a.reason && <div className="me-award-l">{a.reason}</div>}
                        </div>
                        <div className="label me-award-s">{a.stat}</div>
                      </motion.div>
                    ))}
                  </div>
                )}
                <motion.div
                  className={`me-sig${d.wrapped_identity.awards.length ? " extra" : ""}`}
                  initial={{ opacity: 0, rotate: 0, scale: 0.9 }}
                  animate={{ opacity: 1, rotate: -6, scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 16, delay: 0.35 }}
                >
                  <div className="label">Your {d.year} vibe</div>
                  <div className="emo">{d.wrapped_identity.archetype_emoji}</div>
                  <div className="label">
                    {bot} · {plan}
                  </div>
                </motion.div>
              </div>
            </div>
          </section>

          {/* 02 · Footprint (zero Unverified ever!) */}
          <Band
            ch={chapters[1]}
            n={2}
            total={total}
            tone="lime"
            kicker="Your 2026 footprint"
            title={CADENCE_LABEL[v.cadence] + "."}
            refCb={reg(1)}
          >
            <motion.div className="me-hero-num" {...rise} style={{ containerType: "inline-size" }}>
              <FitText className="display me-big" size="clamp(68px, 24cqw, 168px)" lines={1}>
                {hasChatsNum ? (
                  <>
                    {v.chats_estimate.confidence !== "high" && "~"}
                    <Num to={v.chats_estimate.value!} />
                  </>
                ) : hasChatsTier ? (
                  CHATS_TIER_LABEL[v.chats_tier]
                ) : months >= 4 ? (
                  <>
                    <Num to={months} />/12
                  </>
                ) : v.cadence === "multiple_daily" ? (
                  "Daily+"
                ) : v.cadence === "daily" ? (
                  "Daily"
                ) : (
                  <>
                    <Num to={Math.max(1, months)} /> mos
                  </>
                )}
              </FitText>
              <div className="label">
                {hasChatsNum
                  ? `chats in ${d.year} · ${CONFIDENCE_LABEL[v.chats_estimate.confidence]}`
                  : hasChatsTier
                    ? `chats tier in ${d.year}`
                    : months >= 4
                      ? `active months tracked (${activeSpanLabel(d)})`
                      : `${CADENCE_LABEL[v.cadence]} · ${activeSpanLabel(d)}`}
              </div>
            </motion.div>

            <div className="me-rows two">
              {footprintRows.slice(0, 4).map((row) => (
                <Row key={row.k} stack k={row.k} v={row.v} s={row.s} />
              ))}
            </div>

            <motion.div className="me-also" {...rise} style={{ marginTop: 0 }}>
              <span className="label">Honesty &amp; coverage check</span>
              <span style={{ gridColumn: "1 / -1", fontSize: 15, lineHeight: 1.45 }}>
                {d.meta.honesty_note}
              </span>
            </motion.div>
          </Band>

          {/* 03 · When */}
          <Band
            ch={chapters[2]}
            n={3}
            total={total}
            tone="cobalt"
            kicker="When you talked"
            title={v.busiest_month ? `${MONTHS_LONG[v.busiest_month - 1]} was your peak.` : "Steady momentum."}
            refCb={reg(2)}
          >
            {hasGoodMonthChart ? (
              <motion.div className="me-months" role="img" aria-label={`Monthly intensity across ${d.year}`} {...chart}>
                {v.monthly_intensity.map((val, i) => (
                  <div className="col" key={MONTHS[i]}>
                    <div className="track">
                      <motion.i
                        custom={i}
                        variants={growY}
                        className={i === topM && val > 0 ? "top" : ""}
                        style={{ height: val > 0 ? `${Math.max(14, (val / maxM) * 100)}%` : "0%" }}
                      />
                      {val > 0 && (
                        <motion.span className="n" custom={i} variants={fadeN} style={{ bottom: `${(val / maxM) * 100}%` }}>
                          {val}
                        </motion.span>
                      )}
                    </div>
                    <span className="m label" style={{ opacity: val > 0 ? 1 : 0.35 }}>
                      {MONTHS[i][0]}
                    </span>
                  </div>
                ))}
              </motion.div>
            ) : (
              <motion.p className="me-empty" {...rise}>
                {v.busiest_era_note}
              </motion.p>
            )}

            <div className="me-rows">
              {hasGoodMonthChart && (
                <Row stack k="Why it peaked" v={v.busiest_month ? MONTHS_LONG[v.busiest_month - 1] : "Year-round"} s={v.busiest_era_note} />
              )}
              {realEras.map((e, idx) => (
                <Row
                  key={e.k}
                  stack
                  k={e.k}
                  v={e.v}
                  s={idx === realEras.length - 1 ? d.topics.year_evolution.shift_summary : undefined}
                />
              ))}
              {realEras.length === 0 && (
                <Row stack k="Observed shift" v={activeSpanLabel(d)} s={d.topics.year_evolution.shift_summary} />
              )}
            </div>
          </Band>

          {/* 04 · Topics */}
          <Band
            ch={chapters[3]}
            n={4}
            total={total}
            tone="pink"
            kicker="What you talked about"
            title={d.topics.top_topics[0]?.name ? `Mostly ${d.topics.top_topics[0].name}.` : "A bit of everything."}
            refCb={reg(3)}
          >
            <motion.div className="me-vibes" {...chart}>
              {(d.topics.top_topics.length >= 3
                ? d.topics.top_topics.map((x) => [x.name, x.share_pct] as [string, number])
                : useCases
              ).map(([label, pct], i) => (
                <div className={`me-vibe${i === 0 ? " top" : ""}`} key={label}>
                  <div className="display k">{label}</div>
                  <div className="display pct">{pct}%</div>
                  <div className="track">
                    <motion.i custom={i} variants={growX} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ))}
            </motion.div>

            <motion.div className="me-rows" {...rise}>
              <Row stack k="Biggest rabbit hole" v="Down the spiral." s={d.topics.biggest_rabbit_hole} />
            </motion.div>
          </Band>

          {/* 05 · Etiquette & Pet Peeves */}
          <Band
            ch={chapters[4]}
            n={5}
            total={total}
            tone="tangerine"
            kicker="Politeness & pet peeves"
            title={eq.politeness_score !== null && eq.politeness_score >= 70 ? "Sharp & civil." : "Zero tolerance for fluff."}
            refCb={reg(4)}
          >
            <div className="me-hid">
              {eqCells.slice(0, 4).map((cell) => (
                <motion.div className="cell" key={cell.k} {...rise}>
                  <div className="label">{cell.k}</div>
                  <div className="display v" style={cell.small ? { fontSize: "min(40px, 14cqw)" } : undefined}>
                    {cell.v}
                  </div>
                  <div className="s">{cell.s}</div>
                </motion.div>
              ))}
            </div>

            <motion.div {...rise}>
              <p className="me-empty" style={{ borderTop: 0 }}>
                {eq.etiquette_verdict}
              </p>
              {eq.frustration_triggers.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div className="label">What annoyed you fastest</div>
                  <div className="chips" style={{ marginTop: 10 }}>
                    {eq.frustration_triggers.map((tr) => (
                      <span key={tr} className="chip">
                        {tr}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </Band>

          {/* 06 · Dynamic */}
          <Band
            ch={chapters[5]}
            n={6}
            total={total}
            tone="paper"
            kicker="Your AI dynamic"
            title={smartRoleTitle(d) + "."}
            refCb={reg(5)}
          >
            <motion.div className="me-vs" {...rise}>
              <div className="side twin">
                <div className="label">Human-ness score</div>
                <div className="display pct">{em.anthropomorphism_score !== null ? `${em.anthropomorphism_score}%` : "—"}</div>
                <div className="s">how much you talked to AI like a person</div>
              </div>
              <div className="side opp">
                <div className="label">
                  {isKnown(em.emotional_venting_frequency) ? "Venting & life calls" : "Decision gut-checks"}
                </div>
                <div className="display pct" style={{ fontSize: "min(38px, 12cqw)" }}>
                  {isKnown(em.emotional_venting_frequency)
                    ? titleize(em.emotional_venting_frequency)
                    : isKnown(em.life_decisions_delegated)
                      ? titleize(em.life_decisions_delegated)
                      : "Selective"}
                </div>
                <div className="s">
                  {isKnown(em.life_decisions_delegated)
                    ? `decisions: ${titleize(em.life_decisions_delegated)}`
                    : "how often you asked for life advice"}
                </div>
              </div>
            </motion.div>

            <motion.div className="me-vibes" {...chart}>
              {vibes.map(([label, pct], i) => (
                <div className="me-vibe" key={label}>
                  <div className="display k">{label}</div>
                  <div className="display pct">{pct}%</div>
                  <div className="track">
                    <motion.i custom={i} variants={growX} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ))}
            </motion.div>

            <motion.div {...rise}>
              <PromptBubble who={`${bot}'s Final Verdict`} badge="AI" accent="#D4FF3F" text={d.wrapped_identity.final_verdict_letter} />
            </motion.div>
          </Band>

          {/* 07 · Prompt Hall of Fame */}
          {d.prompts_hall_of_fame.length > 0 && (
            <Band
              ch={chapters[6]}
              n={7}
              total={total}
              tone="lilac"
              kicker="Prompt Hall of Fame"
              title="The receipts that survived."
              refCb={reg(6)}
            >
              <ol className="me-bangers">
                {d.prompts_hall_of_fame.map((item, i) => (
                  <motion.li key={`${item.category}-${i}`} {...rise}>
                    <span className="display rank">{i + 1}</span>
                    <PromptBubble
                      who={item.label}
                      hideAvatar
                      text={item.prompt_scrubbed}
                      note={item.ai_commentary}
                      noteWho={bot}
                      time={item.approx_month}
                    />
                  </motion.li>
                ))}
              </ol>
            </Band>
          )}

          {/* 08 · Share Card */}
          <section ref={reg(cardAt)} className="me-band me-outro t-ink" aria-labelledby="me-h-card">
            <div className="me-in me-outro-in">
              <motion.div className="me-outro-head" {...rise}>
                <div className="label">
                  {pad2(total)} / {pad2(total)} · Your share card
                </div>
                <h2 id="me-h-card" className="display">
                  That was your {d.year},
                  <FitText size="clamp(36px, 7vw, 76px)" lines={2}>
                    {d.wrapped_identity.archetype_title}.
                  </FitText>
                </h2>
                <p className="me-line">Pick a style and a colour, then save it at 1080px and post it.</p>
              </motion.div>
              <motion.div
                ref={cardRef}
                className="me-card"
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.6 }}
              >
                <CardStudio sub={sub} />
              </motion.div>
              <motion.div className="me-outro-end" {...rise}>
                <div className="acts">
                  <a className="btn ghost" href={storyHref}>
                    Replay story <Arrow />
                  </a>
                  <a className="btn ghost" href="#/">
                    Unwrap another AI
                  </a>
                </div>
              </motion.div>
            </div>
          </section>
        </main>
      </div>
    </MotionConfig>
  );
}
