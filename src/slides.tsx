import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { buildSlideTheme, fgFor, getBrandTheme, type BrandTheme, type SlideVisualTheme, type SurfaceKey } from "./brands";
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
  planShortLabel,
  titleize,
  type CalibratedStats,
  type PromptReceipt,
  type SubmissionRecord,
} from "./schema";
import { Arrow, CountUp, FitText, PromptBubble, R, Swap, Tile, useReveal } from "./ui";

export type Ctx = {
  next: () => void;
  hold: (paused: boolean) => void;
  intercept: (fn: (() => boolean) | null) => void;
  restart: () => void;
};

export type Slide = {
  id: string;
  theme: SlideVisualTheme;
  duration: number;
  render: (c: Ctx) => ReactNode;
};

const NORMAL = 10500;

/* ------------------------------------------------------------------ 01 intro */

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
              "--emblem-accent": brand.accentOnDark,
              "--emblem-glow": brand.glow,
            } as CSSProperties
          }
        >
          <Logo size={40} />
        </div>
        <div className="iword display">{brand.wordmark}</div>
      </div>

      <div style={{ marginTop: 30 }}>
        <div className="display h ifade" style={{ fontSize: "14.5cqw", animationDelay: "300ms" }}>
          Your {d.year}
          <br />
          with{" "}
          <span className="igrad" style={{ backgroundImage: brand.introGradient }}>
            {bot}.
          </span>
        </div>
        <div className="body ifade" style={{ fontSize: "5.4cqw", marginTop: 16, opacity: 0.88, animationDelay: "540ms" }}>
          Hours, habits, pet peeves, and the prompts you actually sent.
        </div>
      </div>

      <div className="grow" />
      <div className="label ifade" style={{ animationDelay: "780ms", opacity: 0.8, lineHeight: 1.55 }}>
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

/* ---------------------------------------------------- 02 hours & prompts */

function HoursSlide({
  sub,
  stats,
  brand,
}: {
  sub: SubmissionRecord;
  stats: CalibratedStats;
  brand: BrandTheme;
}) {
  const on = useReveal(1600);
  const d = sub.data;
  const v = d.usage;
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name);

  if (!stats.hasMetrics || stats.estHours === null) {
    return (
      <>
        <div className="grow" />
        <div className={on ? "on" : ""}>
          <R className="label">Limited chat history</R>
          <R i={1} style={{ marginTop: 10 }}>
            <FitText className="display" size="13cqw" lines={2}>
              {bot} could not see much of {d.year}.
            </FitText>
          </R>
          <R i={2} className="body" style={{ marginTop: 16, fontSize: "5cqw", lineHeight: 1.28 }}>
            Turn on chat history or memory in {bot}'s settings to unlock hours and prompts.
          </R>
        </div>
        <div className="grow" />
      </>
    );
  }

  const kicker = hoursKicker(d, stats);

  return (
    <>
      <div className="marquee display" aria-hidden>
        <div>fix this error fix this error fix this error</div>
        <div>make it shorter make it shorter make it shorter</div>
        <div>wait try again wait try again wait try again</div>
      </div>
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R className="label">Est. time together in {d.year}</R>
        <R i={1} style={{ marginTop: 8 }}>
          <div className="display" style={{ fontSize: "24cqw", lineHeight: 0.88 }}>
            <span style={{ opacity: 0.6 }}>~</span>
            <CountUp to={stats.estHours} start={on} />
            <span style={{ fontSize: "10.5cqw", marginLeft: 4 }}>hrs</span>
          </div>
        </R>
        <R i={2} className="sub-stat-row" style={{ marginTop: 18 }}>
          {stats.estPrompts !== null && (
            <div className="stat-chip">
              <b className="display">~{fmt(stats.estPrompts)}</b>
              <span className="label">prompts</span>
            </div>
          )}
          {stats.estChats !== null && (
            <div className="stat-chip">
              <b className="display">~{fmt(stats.estChats)}</b>
              <span className="label">chats</span>
            </div>
          )}
        </R>
      </div>
      <div className="body h2" style={{ marginTop: 18, fontSize: "5.4cqw" }}>
        {on ? kicker : `Counting your ${d.year}...`}
      </div>
      <div className={`foot ${on ? "on" : ""}`} style={{ marginTop: 18, justifyContent: "space-between" }}>
        <R i={3} className="label" style={{ opacity: 0.78 }}>
          {CADENCE_LABEL[v.cadence]}
        </R>
        <R i={3} className="label" style={{ opacity: 0.68, textAlign: "right" }}>
          est. from {activeSpanLabel(d)}
        </R>
      </div>
      <Tile color={brand.soft} style={{ left: -44, bottom: -68, width: 112, height: 112 }} />
    </>
  );
}

/* ----------------------------------------------------------- 03 peak month */

function RhythmSlide({ sub, stats }: { sub: SubmissionRecord; stats: CalibratedStats }) {
  const on = useReveal(1600);
  const d = sub.data;
  const v = d.usage;
  const series = v.monthly_intensity;
  const max = Math.max(1, ...series);
  const activeMonths = activeMonthsCount(d);
  const showMonthChart = activeMonths >= 4;
  const topIdx = v.busiest_month ? v.busiest_month - 1 : series.indexOf(Math.max(...series));
  const bestLabel = topIdx >= 0 && topIdx < 12 ? MONTHS_LONG[topIdx] : "All year";

  const spotlightTiles: { k: string; v: string }[] = [];
  if (isKnown(v.peak_time)) spotlightTiles.push({ k: "Peak time", v: PEAK_TIME_LABEL[v.peak_time] });
  if (isKnown(v.cadence)) spotlightTiles.push({ k: "Cadence", v: CADENCE_LABEL[v.cadence] });
  if (isKnown(v.session_depth)) spotlightTiles.push({ k: "Sessions", v: DEPTH_LABEL[v.session_depth] });
  if (stats.estActiveDays) spotlightTiles.push({ k: "Active days", v: `~${fmt(stats.estActiveDays)}` });
  if (spotlightTiles.length < 4) spotlightTiles.push({ k: "Window", v: activeSpanLabel(d) });

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="One month took over the calendar."
        b="Your busiest month was"
      />
      <div className={on ? "on" : ""}>
        <R i={1} style={{ marginTop: 6 }}>
          <FitText className="display" size="15cqw" lines={1}>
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

/* ------------------------------------------- 04 quick quiz (before topics!) */

function buildQuiz(sub: SubmissionRecord) {
  const topics = sub.data.topics.top_topics;
  if (topics.length >= 3) {
    const answer = topics[0].name;
    const seen = new Set(topics.map((t) => t.name.toLowerCase()));
    const pool = topics.slice(1, 4).map((t) => t.name);
    const fillers = ["Late-night trivia", "Formal emails", "Recipes & cooking", "Travel planning", "Fitness plans"];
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
      rightMsg: `Right on. ${topics[0].share_pct}% of your year lived there.`,
      wrongMsg: `Close. "${answer}" took #1 at ${topics[0].share_pct}%.`,
    };
  }

  const answer = sub.data.identity.dynamic || "Thinking Partner";
  const others = ["Debug Partner", "Late-Night Sounding Board", "Quick Lookup Tool", "Study Buddy"].filter(
    (x) => x.toLowerCase() !== answer.toLowerCase(),
  );
  const opts = [answer, ...others.slice(0, 3)].sort();
  return {
    question: "Quick guess: how did your AI describe your dynamic?",
    answer,
    options: opts,
    rightMsg: "Spot on. You know your habits.",
    wrongMsg: `It actually called you "${answer}".`,
  };
}

function QuizSlide({ sub, c }: { sub: SubmissionRecord; c: Ctx }) {
  const q = useMemo(() => buildQuiz(sub), [sub]);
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
      <div className="body" style={{ fontSize: 16, minHeight: 40 }}>
        {pick ? (pick === q.answer ? q.rightMsg : q.wrongMsg) : "Tap your guess to continue."}
      </div>
    </>
  );
}

/* ----------------------------------------------------------- 05 top topics */

function TopicsSlide({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1500);
  const t = sub.data.topics;
  const rows = t.top_topics.slice(0, 4);
  const maxPct = Math.max(1, ...rows.map((r) => r.share_pct));

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Here is what actually took over."
        b="Your top topics."
      />
      <div className={on ? "on" : ""} style={{ marginTop: 18, display: "grid", gap: 14 }}>
        {rows.map((row, i) => (
          <R i={i + 1} key={row.name}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span className="display" style={{ fontSize: i === 0 ? "6.8cqw" : "5.2cqw", lineHeight: 1.06 }}>
                {row.name}
              </span>
              <span className="label" style={{ color: i === 0 ? "var(--s-accent)" : "inherit", flexShrink: 0 }}>
                {row.share_pct}%
              </span>
            </div>
            <div className="sbar-track">
              <div
                className={`sbar-fill${i === 0 ? " top" : ""}`}
                style={{ width: on ? `${Math.max(12, (row.share_pct / maxPct) * 100)}%` : "0%", transitionDelay: `${180 + i * 80}ms` }}
              />
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
      {t.weirdest_rabbit_hole && (
        <div className={on ? "on" : ""}>
          <R i={5} className="rabbit-box">
            <div className="label" style={{ color: "var(--s-accent)" }}>
              Weirdest side quest
            </div>
            <div className="body" style={{ fontSize: "4.3cqw", marginTop: 5, lineHeight: 1.26 }}>
              {t.weirdest_rabbit_hole}
            </div>
          </R>
        </div>
      )}
    </>
  );
}

/* ----------------------------------------------------- 06 eras (conditional) */

function ErasSlide({ sub, brand }: { sub: SubmissionRecord; brand: BrandTheme }) {
  const on = useReveal(1500);
  const d = sub.data;
  const eras = d.topics.eras;
  const surfaces = [brand.bgLight, brand.soft, brand.bgDark];

  const items = [
    { k: "JAN - APR", v: eras.q1 },
    { k: "MAY - AUG", v: eras.q2 },
    { k: "SEP - DEC", v: eras.q3_q4 },
  ]
    .filter((e) => isRealEra(e.v))
    .map((e, idx) => {
      const bg = surfaces[idx % surfaces.length];
      return { ...e, bg, fg: fgFor(bg, brand.ink, brand.paper) };
    });

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Your year in chapters."
        b={`Your ${d.year} eras.`}
      />
      <div className={on ? "on" : ""} style={{ marginTop: 22, display: "grid", gap: 12 }}>
        {items.map((e, i) => (
          <R i={i + 1} key={e.k} className="era-card" style={{ background: e.bg, color: e.fg, borderColor: brand.ink }}>
            <div className="label" style={{ opacity: 0.72 }}>
              {e.k}
            </div>
            <div className="display" style={{ fontSize: "6.4cqw", marginTop: 5, lineHeight: 1.04 }}>
              {e.v}
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
    </>
  );
}

/* ----------------------------------------------------- 07 swears & manners */

function hasMannersSignal(sub: SubmissionRecord, stats: CalibratedStats): boolean {
  const m = sub.data.manners;
  return (
    stats.estSwears !== null ||
    m.politeness_score !== null ||
    m.pet_peeves.length > 0 ||
    isKnown(m.pushed_back) ||
    isKnown(m.apologized_to_ai)
  );
}

function MannersSlide({
  sub,
  stats,
  brand,
}: {
  sub: SubmissionRecord;
  stats: CalibratedStats;
  brand: BrandTheme;
}) {
  const on = useReveal(1600);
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
    subline = SWEAR_LEVEL_LABEL[m.swearing_level] || "Kept it unfiltered.";
  } else if (stats.estSwears === 0 && stats.canClaimZeroSwears) {
    eyebrow = "Swears found";
    hero = "0";
    subline = "Too polite. You will be spared in the robot uprising.";
  } else if (m.politeness_score !== null) {
    eyebrow = "AI Politeness Score";
    hero = (
      <>
        <CountUp to={m.politeness_score} start={on} />
        <span style={{ fontSize: "10cqw", opacity: 0.65 }}>/100</span>
      </>
    );
    subline = m.politeness_score >= 70 ? "Polite even when things broke." : "Straight to the point. Zero fluff.";
  } else {
    eyebrow = "How you talked to AI";
    hero = (
      <FitText className="display" size="14cqw" lines={1}>
        {isKnown(m.pushed_back) ? `Pushback: ${titleize(m.pushed_back)}` : "Direct"}
      </FitText>
    );
  }

  const pills: { k: string; v: string }[] = [];
  if (stats.estSwears !== null && m.politeness_score !== null) {
    pills.push({ k: "Politeness", v: `${m.politeness_score}%` });
  }
  if (isKnown(m.apologized_to_ai)) pills.push({ k: "Said sorry", v: titleize(m.apologized_to_ai) });
  if (isKnown(m.pushed_back)) pills.push({ k: "Pushed back", v: titleize(m.pushed_back) });
  if (pills.length < 2 && isKnown(m.says_please_thanks)) {
    pills.push({ k: "Please / thx", v: titleize(m.says_please_thanks) });
  }

  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Did you keep your cool?"
        b="Swears & manners."
      />
      <div className={on ? "on" : ""} style={{ marginTop: 16 }}>
        <R i={1} className="label" style={{ opacity: 0.78 }}>
          {eyebrow}
        </R>
        <R i={2} className="display" style={{ fontSize: "24cqw", color: "var(--s-accent)", lineHeight: 0.9, marginTop: 6 }}>
          {hero}
        </R>
        {subline && (
          <R i={2} className="body" style={{ fontSize: "4.6cqw", marginTop: 10, lineHeight: 1.24 }}>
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
              Fastest way to annoy you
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
      <Tile color={brand.primary} style={{ right: -40, bottom: -52, width: 92, height: 92 }} drift />
    </>
  );
}

/* ------------------------------------------- 08 prompt receipts (swipeable) */

const DEAL_GAP = 140;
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
  brand,
}: {
  item: PromptReceipt;
  bot: string;
  n: number;
  total: number;
  color: string;
  brand: BrandTheme;
}) {
  const fg = fgFor(color, brand.ink, brand.paper);
  const corner = (
    <>
      <b className="display">{n}</b>
      <span>/{total}</span>
    </>
  );
  return (
    <div className="lcard" style={{ background: color, color: fg, borderColor: brand.ink }}>
      <div className="lcorner label">{corner}</div>
      <div className="label lcard-cat">{item.label}</div>
      <PromptBubble
        who="You"
        badge="U"
        text={clampText(item.prompt, 145)}
        note={item.reply ? clampText(item.reply, 64) : undefined}
        noteWho={bot}
        time={item.month || undefined}
        accent={brand.bgDark}
        noteAccent={brand.primary}
        replyBg={brand.bgDark}
        compact
      />
      <div className="lcorner label flip">{corner}</div>
    </div>
  );
});

function ReceiptsSlide({ sub, c, brand }: { sub: SubmissionRecord; c: Ctx; brand: BrandTheme }) {
  const all = sub.data.receipts;
  const bot = chatbotLabel(sub.detected_chatbot, sub.data.meta.chatbot_name);
  const n = all.length;
  const deckColors = [brand.bgLight, brand.soft, brand.pop, brand.bgLight, brand.soft];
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
        Your prompt receipts
      </FitText>
      <div className="label larphint on" style={{ marginTop: 4 }}>
        Swipe up or down · {n} saved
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
                <ReceiptCard
                  item={item}
                  bot={bot}
                  n={i + 1}
                  total={n}
                  color={deckColors[i % deckColors.length]}
                  brand={brand}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------- 09 persona reveal */

function PersonaSlide({ sub, brand }: { sub: SubmissionRecord; brand: BrandTheme }) {
  const on = useReveal(1600);
  const id = sub.data.identity;

  return (
    <>
      <Swap on={on} className="body h" style={{ marginTop: 10 }} a="Put it all together." b="Your 2026 persona." />
      <div className={on ? "on" : ""} style={{ marginTop: 16 }}>
        <R i={1}>
          <div
            className="persona-badge"
            style={{
              background: brand.bgDark,
              color: brand.accentOnDark,
              boxShadow: `7px 7px 0 ${brand.bgLight}`,
            }}
          >
            <div style={{ fontSize: "12cqw", lineHeight: 1, marginBottom: 8 }}>{id.emoji}</div>
            <FitText className="display" size="9.2cqw" lines={2}>
              {id.persona}
            </FitText>
            <div className="label" style={{ marginTop: 8, color: brand.paper, opacity: 0.78 }}>
              {id.dynamic}
            </div>
          </div>
        </R>
        <R i={2} className="body" style={{ marginTop: 22, fontSize: "5cqw", lineHeight: 1.24 }}>
          {id.one_liner}
        </R>
        {id.contrast && (
          <R i={3} className="contrast-strip">
            <div style={{ background: brand.bgLight, color: brand.ink, borderColor: brand.ink }}>
              <span className="label">Smartest ask</span>
              <b>{id.contrast.smartest}</b>
            </div>
            <div style={{ background: brand.bgLight, color: brand.ink, borderColor: brand.ink }}>
              <span className="label">Wildest ask</span>
              <b>{id.contrast.wildest}</b>
            </div>
          </R>
        )}
        {id.badges.length > 0 && (
          <R i={4} className="badge-row">
            {id.badges.slice(0, 2).map((b) => (
              <div key={b.title} className="mini-badge" style={{ background: brand.bgDark, color: brand.paper }}>
                <b className="display">{b.title}</b>
                {b.proof && <span className="label">{b.proof}</span>}
              </div>
            ))}
          </R>
        )}
      </div>
      <div className="grow" />
    </>
  );
}

/* ------------------------------------------------------------ 10 share card */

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
    <a className={`rbtn more${wide ? " wide" : ""}`} href="#/me" aria-label="See full breakdown">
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

export function buildSlides(sub: SubmissionRecord): Slide[] {
  const brand = getBrandTheme(sub.detected_chatbot);
  const stats = calibrateWrapped(sub.data, sub.submitted_at);

  const eras = sub.data.topics.eras;
  const realErasCount = [eras.q1, eras.q2, eras.q3_q4].filter(isRealEra).length;

  const middleDefs: { id: string; duration: number; render: (c: Ctx) => ReactNode }[] = [
    { id: "hours", duration: NORMAL, render: () => <HoursSlide sub={sub} stats={stats} brand={brand} /> },
    { id: "rhythm", duration: NORMAL, render: () => <RhythmSlide sub={sub} stats={stats} /> },
    { id: "quiz", duration: Infinity, render: (c) => <QuizSlide sub={sub} c={c} /> },
    { id: "topics", duration: NORMAL, render: () => <TopicsSlide sub={sub} /> },
  ];

  if (realErasCount >= 2) {
    middleDefs.push({ id: "eras", duration: 9500, render: () => <ErasSlide sub={sub} brand={brand} /> });
  }

  if (hasMannersSignal(sub, stats)) {
    middleDefs.push({ id: "manners", duration: NORMAL, render: () => <MannersSlide sub={sub} stats={stats} brand={brand} /> });
  }

  if (sub.data.receipts.length > 0) {
    middleDefs.push({
      id: "receipts",
      duration: DEAL_DEPTH * DEAL_GAP + 11000,
      render: (c) => <ReceiptsSlide sub={sub} c={c} brand={brand} />,
    });
  }

  // Dynamic surface rotation guarantees no two adjacent slides share a background color
  const cycle: SurfaceKey[] = ["primary", "soft", "bgLight", "bgDark", "pop"];
  const middleSlides: Slide[] = middleDefs.map((def, i) => ({
    id: def.id,
    theme: buildSlideTheme(brand, cycle[i % cycle.length]),
    duration: def.duration,
    render: def.render,
  }));

  // Ensure Persona contrasts with both the slide before it and the bgDark FinalCard after it
  const prevMiddleBg = middleSlides[middleSlides.length - 1]?.theme.bg;
  const personaSurface: SurfaceKey = prevMiddleBg === brand.primary ? "pop" : "primary";

  return [
    {
      id: "intro",
      theme: buildSlideTheme(brand, "bgDark"),
      duration: 5200,
      render: () => <Intro sub={sub} brand={brand} />,
    },
    ...middleSlides,
    {
      id: "persona",
      theme: buildSlideTheme(brand, personaSurface),
      duration: 9500,
      render: () => <PersonaSlide sub={sub} brand={brand} />,
    },
    {
      id: "card",
      theme: buildSlideTheme(brand, "bgDark"),
      duration: Infinity,
      render: (c) => <FinalCard sub={sub} c={c} />,
    },
  ];
}
