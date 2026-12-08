import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { MotionConfig, motion, useInView, type Variants } from "motion/react";
import { getBrandTheme } from "./brands";
import { calibrateWrapped } from "./calibrate";
import { CardStudio } from "./Card";
import { Logo } from "./Landing";
import { nav } from "./research";
import {
  CADENCE_LABEL,
  COLLABORATION_LABEL,
  COVERAGE_LABEL,
  DEPENDENCY_LABEL,
  DEPTH_LABEL,
  LITERACY_LABEL,
  MONTHS,
  MONTHS_LONG,
  PEAK_TIME_LABEL,
  PROMPT_STYLE_LABEL,
  PUSHBACK_LABEL,
  SWEAR_LEVEL_LABEL,
  VERIFICATION_LABEL,
  activeSpanLabel,
  chatbotLabel,
  displayNameOrNull,
  fmt,
  isKnown,
  isRealEra,
  languagesList,
  planShortLabel,
  titleize,
  type SubmissionRecord,
} from "./schema";
import { Arrow, CountUp, FitText, PromptBubble, ToxicLoopDiagram } from "./ui";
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
  tone,
  title,
  children,
  refCb,
}: {
  ch: Chapter;
  tone: string;
  title: ReactNode;
  children: ReactNode;
  refCb: (el: HTMLElement | null) => void;
}) {
  return (
    <section ref={refCb} className={`me-band t-${tone}`} aria-labelledby={`me-h-${ch.id}`}>
      <div className="me-in">
        <motion.header className="me-head" {...rise}>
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

export function MePage({
  sub,
  onUpdateSub,
}: {
  sub: SubmissionRecord | null;
  onUpdateSub?: (next: SubmissionRecord) => void;
}) {
  const sections = useRef<(HTMLElement | null)[]>([]);
  const dashes = useRef<(HTMLElement | null)[]>([]);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [sub?.id]);

  useChapterProgress(sections, dashes, sub?.id ?? "none");

  const stats = useMemo(() => (sub ? calibrateWrapped(sub.data, sub.submitted_at) : null), [sub]);

  if (!sub || !stats) {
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
            Copy the prompt on the homepage and paste your AI's reply to generate your 2026 breakdown.
          </p>
          <a className="btn" href="#/">
            Back to home <Arrow />
          </a>
        </main>
      </div>
    );
  }

  const d = sub.data;
  const userName = displayNameOrNull(d);
  const brand = getBrandTheme(sub.detected_chatbot);
  const BotLogo = brand.Logo;
  const botAvBg = brand.id === "chatgpt" ? "#0B0B0B" : "#FFFFFF";
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name);
  const plan = planShortLabel(sub.plan_tier, d.meta.plan_note);

  const hasRepeated = d.repeated_prompts.length > 0;
  const hasHall = hasRepeated || d.receipts.length > 0;
  const chapters: Chapter[] = [
    { id: "you", name: "You" },
    { id: "numbers", name: "Time & prompts" },
    { id: "when", name: "When you talked" },
    { id: "topics", name: "Job description & obsessions" },
    { id: "manners", name: "Swears, flags & uprising" },
    { id: "habits", name: "Loop, leak & 2PM vs 2AM" },
    ...(hasHall ? [{ id: "receipts", name: "Prompt Hall of Fame" }] : []),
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

  const v = d.usage;
  const r = d.research;
  const m = d.manners;
  const langs = languagesList(d);
  const bars = stats.monthlyBars;
  const maxM = Math.max(1, ...bars.map((b) => b.value));
  const topM = v.busiest_month ? v.busiest_month - 1 : bars.reduce((best, b, i) => (b.value > bars[best].value ? i : best), 0);

  const footprintRows: { k: string; v: ReactNode; s: string }[] = [];
  if (stats.hasMetrics && stats.estPrompts !== null) {
    footprintRows.push({
      k: "Prompts sent",
      v: <Num to={stats.estPrompts} />,
      s: stats.estChats ? `across ${fmt(stats.estChats)} chats` : CADENCE_LABEL[stats.effectiveCadence],
    });
  }
  if (stats.hasMetrics && stats.estActiveDays !== null) {
    footprintRows.push({
      k: "Active days",
      v: <Num to={stats.estActiveDays} />,
      s: stats.projectionNote || activeSpanLabel(d),
    });
  }
  footprintRows.push({ k: "Sessions", v: DEPTH_LABEL[v.session_depth], s: CADENCE_LABEL[stats.effectiveCadence] });
  if (isKnown(v.peak_time)) {
    footprintRows.push({ k: "Peak hour", v: PEAK_TIME_LABEL[v.peak_time], s: COVERAGE_LABEL[d.meta.coverage] });
  } else if (langs.length) {
    footprintRows.push({ k: "Languages", v: langs.join(" · "), s: "detected languages" });
  }

  const realEras = [
    { k: "Jan - Apr", v: d.topics.eras.q1 },
    { k: "May - Aug", v: d.topics.eras.q2 },
    { k: "Sep - Dec", v: d.topics.eras.q3_q4 },
  ].filter((e) => isRealEra(e.v));

  const mannersCells: { k: string; v: ReactNode; s: string; small?: boolean }[] = [];
  if (stats.estSwears !== null && stats.estSwears > 0) {
    mannersCells.push({
      k: "Swears remembered",
      v: <Num to={stats.estSwears} />,
      s: m.top_swear_word ? `go-to: "${m.top_swear_word}"` : SWEAR_LEVEL_LABEL[m.swearing_level],
    });
  } else if (stats.estSwears === 0 && stats.canClaimZeroSwears) {
    mannersCells.push({ k: "Swears remembered", v: "0", s: "zero curse words spotted" });
  }
  mannersCells.push({
    k: "If AI rebels",
    v: (
      <>
        <Num to={stats.robotUprising.survival_pct} />%
      </>
    ),
    s: stats.robotUprising.verdict,
  });
  if (m.politeness_score !== null) {
    mannersCells.push({
      k: "Politeness",
      v: (
        <>
          <Num to={m.politeness_score} />%
        </>
      ),
      s: isKnown(m.says_please_thanks) ? `please & thanks: ${m.says_please_thanks}` : "overall tone",
    });
  }
  if (isKnown(m.pushed_back)) {
    mannersCells.push({ k: "Pushed back", v: titleize(m.pushed_back), s: "corrected or argued with AI", small: true });
  }

  const split = d.day_vs_night ?? (d.identity.contrast ? { daytime: d.identity.contrast.smartest, midnight: d.identity.contrast.wildest } : null);

  const habitRows: { k: string; v: string }[] = [];
  if (PROMPT_STYLE_LABEL[r.prompt_style]) habitRows.push({ k: "Prompt style", v: PROMPT_STYLE_LABEL[r.prompt_style] });
  const collabLabel = COLLABORATION_LABEL[r.collaboration_mode] || DEPENDENCY_LABEL[r.dependency_style];
  if (collabLabel) habitRows.push({ k: "Collaboration", v: collabLabel });
  const verifyLabel = VERIFICATION_LABEL[r.verification_habit] || PUSHBACK_LABEL[r.pushback_level];
  if (verifyLabel) habitRows.push({ k: "Fact-checking", v: verifyLabel });
  if (LITERACY_LABEL[r.ai_literacy]) habitRows.push({ k: "AI level", v: LITERACY_LABEL[r.ai_literacy] });

  const stickerSub = isKnown(v.peak_time)
    ? `Peak: ${PEAK_TIME_LABEL[v.peak_time]}`
    : v.busiest_month
      ? `Peak month: ${MONTHS_LONG[v.busiest_month - 1]}`
      : DEPTH_LABEL[v.session_depth];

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
              AI WRAPPED · {bot.toUpperCase()} {d.year}
            </span>
            <a href="#/story" className="label me-link">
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
          <section ref={reg(0)} className="me-band me-intro t-ink" aria-label={d.identity.persona}>
            <div className="me-tile a" aria-hidden />
            <div className="me-tile b" aria-hidden />
            <div className="me-in me-hero-in">
              <div className="me-hero-text">
                <motion.div className="me-pills" {...rise}>
                  <span className="label me-pill lime">{bot}</span>
                  {plan && <span className="label me-pill pink">{plan}</span>}
                </motion.div>
                <motion.h1
                  tabIndex={-1}
                  className="display me-name"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, ease: EASE }}
                >
                  <FitText size="clamp(44px, 10vw, 96px)" lines={2}>
                    {d.identity.persona}
                  </FitText>
                </motion.h1>
                <motion.div
                  className="me-sticker"
                  initial={{ opacity: 0, rotate: 4, scale: 0.92 }}
                  animate={{ opacity: 1, rotate: -3, scale: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.25 }}
                >
                  <div className="display">{d.identity.dynamic}</div>
                  <div className="label">{stickerSub}</div>
                </motion.div>
                <motion.p className="me-line" {...rise}>
                  {d.identity.roast}
                </motion.p>
                <motion.div className="me-cta" {...rise}>
                  <button className="btn lime" onClick={toCard}>
                    Get your share card <Arrow dir="down" />
                  </button>
                  <a className="btn ghost" href="#/story">
                    Replay story <Arrow />
                  </a>
                </motion.div>
              </div>

              <div className={`me-hero-side${d.identity.awards.length > 0 ? " with-sig" : ""}`}>
                {d.identity.awards.length > 0 && (
                  <div className="me-awards">
                    <motion.div className="label me-sub" {...rise}>
                      Your {d.year} awards
                    </motion.div>
                    {d.identity.awards.map((a, idx) => (
                      <motion.div key={a.title} className="me-award" {...rise}>
                        <span className={`me-medal p${idx + 1}`}>#{idx + 1}</span>
                        <div className="me-award-t">
                          <div className="display">{a.title}</div>
                          {a.receipt && <div className="me-award-l">{a.receipt}</div>}
                        </div>
                        {a.stat && <div className="label me-award-s">{a.stat}</div>}
                      </motion.div>
                    ))}
                  </div>
                )}
                <motion.div
                  className={`me-sig${d.identity.awards.length ? " extra" : ""}`}
                  initial={{ opacity: 0, rotate: 0, scale: 0.9 }}
                  animate={{ opacity: 1, rotate: -6, scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 16, delay: 0.35 }}
                >
                  <div className="label">Your {d.year} vibe</div>
                  <div className="emo">{d.identity.emoji}</div>
                  <div className="label">{plan ? `${bot} · ${plan}` : bot}</div>
                </motion.div>
              </div>
            </div>
          </section>

          {/* 02 · Time & Prompts */}
          <Band
            ch={chapters[1]}
            tone="lime"
            title={CADENCE_LABEL[stats.effectiveCadence] + "."}
            refCb={reg(1)}
          >
            <motion.div className="me-hero-num" {...rise} style={{ containerType: "inline-size" }}>
              <FitText className="display me-big" size="clamp(68px, 24cqw, 168px)" lines={1}>
                {stats.hasMetrics && stats.estHours !== null ? (
                  <>
                    <Num to={stats.estHours} />h
                  </>
                ) : (
                  activeSpanLabel(d)
                )}
              </FitText>
              <div className="label">
                {stats.hasMetrics
                  ? `hours spent in ${d.year} (${stats.projectionNote || activeSpanLabel(d)})`
                  : "limited history available for annual totals"}
              </div>
            </motion.div>

            <div className="me-rows two">
              {footprintRows.slice(0, 4).map((row) => (
                <Row key={row.k} stack k={row.k} v={row.v} s={row.s} />
              ))}
            </div>
          </Band>

          {/* 03 · When (always 12 bars with hatched projected) */}
          <Band
            ch={chapters[2]}
            tone="cobalt"
            title={v.busiest_month ? `${MONTHS_LONG[v.busiest_month - 1]} was peak.` : "Steady momentum."}
            refCb={reg(2)}
          >
            {stats.hasMetrics && (
              <>
                <motion.div className="me-months" role="img" aria-label={`Chats per month in ${d.year}`} {...chart}>
                  {bars.map((bar, i) => {
                    const pct = bar.value > 0 ? Math.max(14, (bar.value / maxM) * 100) : 0;
                    return (
                      <div className="col" key={MONTHS[i]}>
                        <div className="track">
                          <motion.i
                            custom={i}
                            variants={growY}
                            className={`${i === topM && bar.value > 0 ? "top" : ""}${bar.projected ? " proj" : ""}`}
                            style={{ height: bar.value > 0 ? `${pct}%` : "0%" }}
                          />
                          {bar.value > 0 && (
                            <motion.span
                              className={`n num${bar.projected ? " proj" : ""}`}
                              custom={i}
                              variants={fadeN}
                              style={{ bottom: `${pct}%` }}
                            >
                              {bar.value >= 1000 ? `${(bar.value / 1000).toFixed(1)}k` : bar.value}
                            </motion.span>
                          )}
                        </div>
                        <span className="m label" style={{ opacity: bar.value > 0 ? (bar.projected ? 0.58 : 1) : 0.35 }}>
                          {MONTHS[i][0]}
                        </span>
                      </div>
                    );
                  })}
                </motion.div>
                <div className="label" style={{ opacity: 0.82 }}>
                  {stats.hasProjectedMonths
                    ? "Chats per month · Solid: observed · Hatched: projected 2026 pace"
                    : `Chats per month across ${d.year}`}
                </div>
              </>
            )}

            {v.busiest_reason && (
              <div className="me-rows">
                <Row stack k="Why it peaked" v={v.busiest_month ? MONTHS_LONG[v.busiest_month - 1] : "Year-round"} s={v.busiest_reason} />
              </div>
            )}

            {realEras.length > 0 && (
              <motion.div className="me-era-cards" {...rise}>
                {realEras.map((e, idx) => (
                  <div key={e.k} className={`me-era-card e${idx}`}>
                    <span className="label">{e.k}</span>
                    <div className="body">{e.v}</div>
                  </div>
                ))}
              </motion.div>
            )}
          </Band>

          {/* 04 · Job Description, Roman Empire & Graveyard */}
          <Band
            ch={chapters[3]}
            tone="pink"
            title={`${bot}'s job description.`}
            refCb={reg(3)}
          >
            <motion.div className="me-vibes" {...chart}>
              {d.topics.top_topics.map((topic, i) => (
                <div className={`me-vibe${i === 0 ? " top" : ""}`} key={topic.name}>
                  <div className="display k">
                    {topic.role || topic.name}
                    {topic.role && <span className="label me-role-sub"> · {topic.name}</span>}
                  </div>
                  <div className="display pct">{topic.share_pct}%</div>
                  <div className="track">
                    <motion.i custom={i} variants={growX} style={{ width: `${topic.share_pct}%` }} />
                  </div>
                </div>
              ))}
            </motion.div>

            {(d.topics.roman_empire || d.topics.weirdest_rabbit_hole) && (
              <motion.div className="me-empire-card" {...rise}>
                <span className="me-stamp lime label">Your {d.year} Roman Empire</span>
                <div className="display me-empire-topic">
                  {d.topics.roman_empire?.topic || d.topics.weirdest_rabbit_hole}
                </div>
                {d.topics.roman_empire?.why && <p className="me-empire-why">{d.topics.roman_empire.why}</p>}
              </motion.div>
            )}

            {d.topics.graveyard.length > 0 && (
              <motion.div className="me-grave-panel" {...rise}>
                <div className="me-grave-head">
                  <span className="label">Unfinished ideas graveyard</span>
                  <span className="label" style={{ opacity: 0.65 }}>{d.year}</span>
                </div>
                <div className="me-graves">
                  {d.topics.graveyard.map((idea) => (
                    <div key={idea} className="me-grave-stone">
                      <span className="label me-grave-rip">R.I.P.</span>
                      <div className="body me-grave-txt">{idea}</div>
                      <span className="label me-grave-yr">{d.year}</span>
                    </div>
                  ))}
                </div>
                <div className="me-grave-turf" aria-hidden />
              </motion.div>
            )}
          </Band>

          {/* 05 · Swears, Red/Green Flags & Uprising */}
          <Band
            ch={chapters[4]}
            tone="tangerine"
            title={
              stats.estSwears !== null && stats.estSwears > 0
                ? "Unfiltered when stuck."
                : stats.estSwears === 0 && stats.canClaimZeroSwears
                  ? "Certified saint."
                  : "Direct & sharp."
            }
            refCb={reg(4)}
          >
            {mannersCells.length > 0 && (
              <div className="me-hid">
                {mannersCells.slice(0, 4).map((cell) => (
                  <motion.div className="cell" key={cell.k} {...rise}>
                    <div className="label">{cell.k}</div>
                    <div className="display v" style={cell.small ? { fontSize: "min(40px, 14cqw)" } : undefined}>
                      {cell.v}
                    </div>
                    <div className="s">{cell.s}</div>
                  </motion.div>
                ))}
              </div>
            )}

            {(m.red_flags.length > 0 || m.green_flags.length > 0) && (
              <motion.div className="me-flags-grid" {...rise}>
                {m.red_flags.map((flag) => (
                  <div key={`r-${flag}`} className="me-flag-card red">
                    <span className="me-stamp ink label">Red flag</span>
                    <div className="body">{flag}</div>
                  </div>
                ))}
                {m.green_flags.map((flag) => (
                  <div key={`g-${flag}`} className="me-flag-card green">
                    <span className="me-stamp ink-lime label">Green flag</span>
                    <div className="body">{flag}</div>
                  </div>
                ))}
              </motion.div>
            )}

            {m.pet_peeves.length > 0 && (
              <motion.div {...rise}>
                <div className="label">What set you off fastest</div>
                <div className="chips" style={{ marginTop: 10 }}>
                  {m.pet_peeves.map((tr) => (
                    <span key={tr} className="chip">
                      {tr}
                    </span>
                  ))}
                </div>
              </motion.div>
            )}
          </Band>

          {/* 06 · 2PM vs 2AM, Toxic Loop, Leak Report & Out-of-Context */}
          <Band
            ch={chapters[5]}
            tone="paper"
            title={d.identity.dynamic + "."}
            refCb={reg(5)}
          >
            {split && (
              <motion.div className="me-split-grid" {...rise}>
                <div className="me-split-card day">
                  <span className="me-stamp ink label">2 PM you</span>
                  <div className="display me-split-txt">{split.daytime}</div>
                </div>
                <div className="me-split-card night">
                  <span className="me-stamp lime label">2 AM you</span>
                  <div className="display me-split-txt">{split.midnight}</div>
                </div>
              </motion.div>
            )}

            {m.toxic_loop.length >= 2 && (
              <motion.div className="me-loop-stage" {...rise}>
                <div className="me-loop-head">
                  <span className="me-stamp lime label">Your toxic prompt loop</span>
                  <span className="label me-loop-hint">On repeat all year</span>
                </div>
                <ToxicLoopDiagram steps={m.toxic_loop} />
              </motion.div>
            )}

            {d.leak_report && (
              <motion.div className="me-leak-panel" {...rise}>
                <div className="me-leak-top">
                  <div>
                    <div className="label">If your chat history leaked</div>
                    <div className="me-leak-meter" aria-hidden>
                      {Array.from({ length: 10 }, (_, idx) => (
                        <i key={idx} className={idx < d.leak_report!.cringe_score ? "hit" : ""} />
                      ))}
                    </div>
                  </div>
                  <div className="display num me-leak-score">{d.leak_report.cringe_score}/10</div>
                </div>
                <div className="me-leak-grid">
                  {d.leak_report.hardest_to_explain && (
                    <div className="me-leak-card dark">
                      <span className="me-stamp pink label">Hardest to explain</span>
                      <div className="body me-leak-txt">{d.leak_report.hardest_to_explain}</div>
                    </div>
                  )}
                  {d.leak_report.makes_you_look_smart && (
                    <div className="me-leak-card light">
                      <span className="me-stamp ink label">Saves your reputation</span>
                      <div className="body me-leak-txt">{d.leak_report.makes_you_look_smart}</div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {d.out_of_context.length > 0 && (
              <motion.div className="me-ooc-block" {...rise}>
                <div className="label">Out of context</div>
                <div className="me-ooc-grid">
                  {d.out_of_context.map((q) => (
                    <div key={q} className="me-ooc-card">
                      <div className="body">{q}</div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {habitRows.length > 0 && (
              <div className="me-rows two">
                {habitRows.slice(0, 4).map((hr) => (
                  <Row key={hr.k} stack k={hr.k} v={hr.v} />
                ))}
              </div>
            )}
          </Band>

          {/* 07 · Prompt Hall of Fame (Most Repeated Prompts or fallback Receipts) */}
          {hasHall && (
            <Band
              ch={chapters[6]}
              tone="lilac"
              title={hasRepeated ? "Your most repeated prompts." : "The receipts that survived."}
              refCb={reg(6)}
            >
              <ol className="me-bangers">
                {hasRepeated
                  ? d.repeated_prompts.map((item, i) => (
                      <motion.li key={`${item.frequency}-${i}`} {...rise}>
                        <span className="display rank">{i + 1}</span>
                        <PromptBubble
                          who={`You · ${item.frequency}`}
                          text={item.prompt}
                          note={item.reply || undefined}
                          noteWho={bot}
                          noteIcon={<BotLogo size={16} />}
                          noteAccent={botAvBg}
                        />
                      </motion.li>
                    ))
                  : d.receipts.map((item, i) => (
                      <motion.li key={`${item.tag}-${i}`} {...rise}>
                        <span className="display rank">{i + 1}</span>
                        <PromptBubble
                          who={`You · ${item.label}`}
                          text={item.prompt}
                          note={item.reply || undefined}
                          noteWho={bot}
                          noteIcon={<BotLogo size={16} />}
                          noteAccent={botAvBg}
                          time={item.month || undefined}
                        />
                      </motion.li>
                    ))}
              </ol>
            </Band>
          )}

          {/* Last · Share Card */}
          <section ref={reg(cardAt)} className="me-band me-outro t-ink" aria-labelledby="me-h-card">
            <div className="me-in me-outro-in">
              <motion.div className="me-outro-head" {...rise}>
                <h2 id="me-h-card" className="display">
                  {userName ? `That was your ${d.year}, ${userName}.` : `That was your ${d.year},`}
                  <FitText size="clamp(36px, 7vw, 76px)" lines={2}>
                    {d.identity.persona}.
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
                <CardStudio sub={sub} onUpdateSub={onUpdateSub} />
              </motion.div>
              <motion.div className="me-outro-end" {...rise}>
                <div className="acts">
                  <a className="btn ghost" href="#/story">
                    Replay story <Arrow />
                  </a>
                  <a className="btn ghost" href="#/">
                    Unwrap another AI
                  </a>
                  <a className="btn ghost" href="#/audit">
                    Verify real logs
                  </a>
                  <a className="btn ghost" href="#/withdraw">
                    Withdraw data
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
