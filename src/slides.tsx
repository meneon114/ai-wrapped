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
  MONTHS,
  MONTHS_LONG,
  PEAK_TIME_LABEL,
  ROLE_LABEL,
  SWEAR_TIER_LABEL,
  USE_CASE_LABELS,
  chatbotLabel,
  fmt,
  planShortLabel,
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
      <div className="label ifade" style={{ animationDelay: "820ms", opacity: 0.82, lineHeight: 1.55 }}>
        {theme.edition} · {sub.data.year}
        <br />
        {plan}
        {model ? ` · ${model}` : ""} · {cov}
      </div>
    </>
  );
}

/* ----------------------------------------------------------------- 02 volume */

function Volume({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(2000);
  const v = sub.data.volume;
  const est = v.chats_estimate;
  const hasNum = est.value !== null && est.confidence !== "unknown";
  const daysStr =
    v.active_days_estimate.value !== null && v.active_days_estimate.confidence !== "unknown"
      ? `~${fmt(v.active_days_estimate.value)} active days`
      : DAYS_TIER_LABEL[v.active_days_tier];
  return (
    <>
      <div className="marquee display" aria-hidden>
        <div>please fix this please fix this please fix this</div>
        <div>sorry to bother you sorry to bother you</div>
        <div>are you sure? are you sure? are you sure?</div>
      </div>
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R className="label">
          {hasNum ? `Chats in ${sub.data.year} (${CONFIDENCE_LABEL[est.confidence]})` : `Chats in ${sub.data.year}`}
        </R>
        <R i={1} className="display" style={{ marginTop: 8, fontSize: hasNum ? "26cqw" : "18cqw", lineHeight: 0.9 }}>
          {hasNum ? (
            <>
              {est.confidence !== "high" && <span style={{ opacity: 0.65 }}>~</span>}
              <CountUp to={est.value!} start={on} />
            </>
          ) : (
            CHATS_TIER_LABEL[v.chats_tier]
          )}
        </R>
      </div>
      <div className="body h2" style={{ marginTop: 14 }}>
        {on
          ? `${CADENCE_LABEL[v.cadence]}. ${daysStr} of ${DEPTH_LABEL[v.avg_session_depth].toLowerCase()}.`
          : "All year, one prompt at a time."}
      </div>
      <div className={`foot ${on ? "on" : ""}`} style={{ marginTop: 22, justifyContent: "flex-end" }}>
        <R i={3} className="label" style={{ textAlign: "right", lineHeight: 1.5 }}>
          Peak: {PEAK_TIME_LABEL[v.peak_time_of_day]}
          <br />
          {COVERAGE_LABEL[sub.data.meta.coverage]}
        </R>
      </div>
      <Tile color={C.tangerine} style={{ left: -40, bottom: -64, width: 120, height: 120 }} />
    </>
  );
}

/* ----------------------------------------------------------------- 03 rhythm */

function Rhythm({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(2000);
  const v = sub.data.volume;
  const series = v.monthly_intensity;
  const max = Math.max(1, ...series);
  const hasBars = series.some((x) => x > 0);
  const topIdx = v.busiest_month ? v.busiest_month - 1 : series.indexOf(Math.max(...series));
  const bestLabel = topIdx >= 0 && topIdx < 12 ? MONTHS_LONG[topIdx] : "All year";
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
        <R i={1} style={{ marginTop: 6 }}>
          <FitText className="display" size="17cqw" lines={1}>
            {bestLabel}.
          </FitText>
        </R>
        <R i={2} className="body h2" style={{ marginTop: 10 }}>
          {v.busiest_era_note}
        </R>
        <R i={3} className="label" style={{ marginTop: 10, opacity: 0.78 }}>
          Peak hour: {PEAK_TIME_LABEL[v.peak_time_of_day]} · Late-night: {titleize(v.late_night_frequency)}
        </R>
      </div>
      <div className="grow" />
      <div className="months">
        {MONTHS.map((label, i) => {
          const val = hasBars ? series[i] : i === topIdx ? 8 : 3;
          const pct = Math.max(10, (val / (hasBars ? max : 8)) * 100);
          return (
            <div className="col" key={label}>
              <div
                className={`b${i === topIdx ? " top" : ""}`}
                style={{ height: on ? `${pct}%` : 20, transitionDelay: `${i * 38}ms` }}
              />
              <span className="label" style={{ fontSize: 11 }}>
                {label[0]}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ----------------------------------------------------------------- 04 topics */

function Topics({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1900);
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
      <div className={on ? "on" : ""} style={{ marginTop: 18, display: "grid", gap: 14 }}>
        {rows.map((row, i) => (
          <R i={i + 1} key={row.name}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span className="display" style={{ fontSize: i === 0 ? "8cqw" : "6.2cqw", lineHeight: 1.05 }}>
                {row.name}
              </span>
              <span className="label" style={{ color: i === 0 ? C.lime : "inherit", flexShrink: 0 }}>
                {row.pct}%
              </span>
            </div>
            <div className="sbar-track">
              <div
                className={`sbar-fill${i === 0 ? " top" : ""}`}
                style={{ width: on ? `${Math.max(12, (row.pct / maxPct) * 100)}%` : "0%", transitionDelay: `${220 + i * 90}ms` }}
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
          <div className="body" style={{ fontSize: "4.6cqw", marginTop: 5, lineHeight: 1.25 }}>
            {t.biggest_rabbit_hole}
          </div>
        </R>
      </div>
    </>
  );
}

/* -------------------------------------------------------------- 05 evolution */

function Evolution({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1900);
  const evo = sub.data.topics.year_evolution;
  const eras = [
    { k: "JAN – APR", v: evo.early_2026, bg: C.lime, fg: C.ink },
    { k: "MAY – AUG", v: evo.mid_2026, bg: C.pink, fg: C.ink },
    { k: "SEP – DEC", v: evo.late_2026, bg: C.ink, fg: C.lime },
  ];
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="You didn't stay the same from Jan to Dec…"
        b={`Your ${sub.data.year} character arc.`}
      />
      <div className={on ? "on" : ""} style={{ marginTop: 18, display: "grid", gap: 10 }}>
        {eras.map((e, i) => (
          <R i={i + 1} key={e.k} className="era-card" style={{ background: e.bg, color: e.fg }}>
            <div className="label" style={{ opacity: 0.78 }}>
              {e.k}
            </div>
            <div className="display" style={{ fontSize: "6.6cqw", marginTop: 4, lineHeight: 1.02 }}>
              {e.v}
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={4} className="body h2" style={{ fontSize: "5.2cqw" }}>
          {evo.shift_summary}
        </R>
      </div>
    </>
  );
}

/* -------------------------------------------------------------- 06 etiquette */

function Etiquette({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(2000);
  const eq = sub.data.etiquette_and_conflict;
  const est = eq.swear_count_estimate;
  const hasNum = est.value !== null && est.confidence !== "unknown";
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="When the AI got it wrong…"
        b="Here is how you treated it."
      />
      <div className={on ? "on" : ""} style={{ marginTop: 14 }}>
        <R i={1} className="label" style={{ opacity: 0.75 }}>
          {hasNum ? `Times you swore (${CONFIDENCE_LABEL[est.confidence]})` : "Swearing tier"}
        </R>
        <R i={2} className="display" style={{ fontSize: hasNum ? "28cqw" : "16cqw", color: C.lime, lineHeight: 0.88, marginTop: 6 }}>
          {hasNum ? <CountUp to={est.value!} start={on} /> : SWEAR_TIER_LABEL[eq.swearing_tier].split(" ")[0]}
        </R>
        <R i={3} className="etq-grid">
          <div>
            <span className="label">Politeness</span>
            <b className="display">{eq.politeness_score !== null ? `${eq.politeness_score}/100` : "—"}</b>
          </div>
          <div>
            <span className="label">Apologized</span>
            <b className="display">{titleize(eq.apologized_to_ai)}</b>
          </div>
          <div>
            <span className="label">Please / thx</span>
            <b className="display">{titleize(eq.please_thanks_frequency)}</b>
          </div>
          <div>
            <span className="label">Pushed back</span>
            <b className="display">{titleize(eq.argued_or_corrected)}</b>
          </div>
        </R>
      </div>
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={4} className="body" style={{ fontSize: "5.1cqw", lineHeight: 1.24 }}>
          {eq.etiquette_verdict}
        </R>
      </div>
      <Tile color={C.pink} style={{ right: -36, bottom: -46, width: 92, height: 92 }} drift />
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
      <div className="body" style={{ fontSize: 17, minHeight: 42 }}>
        {pick ? (pick === q.answer ? q.rightMsg : q.wrongMsg) : "Tap your guess to continue."}
      </div>
    </>
  );
}

/* ----------------------------------------------------------- 08 relationship */

function Relationship({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(2000);
  const em = sub.data.emotional_and_relationship;
  const vibes: [string, number][] = [
    ["Curious", em.vibe_split.curious],
    ["Chaotic", em.vibe_split.chaotic],
    ["Polite", em.vibe_split.polite],
    ["Existential", em.vibe_split.existential],
  ];
  return (
    <>
      <Swap
        on={on}
        className="body h"
        style={{ marginTop: 10 }}
        a="Tool, therapist, or 2 AM confidant?"
        b="Your dynamic was…"
      />
      <div className={on ? "on" : ""} style={{ marginTop: 16 }}>
        <R i={1}>
          <div className="role-pill display">{ROLE_LABEL[em.relationship_role]}</div>
        </R>
        <R i={2} className="label" style={{ marginTop: 12 }}>
          Treated AI like a human: {em.anthropomorphism_score !== null ? `${em.anthropomorphism_score}/100` : "Unmeasured"} · Venting:{" "}
          {titleize(em.emotional_venting_frequency)}
        </R>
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
        <R i={4} className="body" style={{ fontSize: "5.1cqw", lineHeight: 1.24 }}>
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
      <div className="label" style={{ textAlign: "center", opacity: 0.72 }}>
        {item.label}
      </div>
      <PromptBubble
        who="You"
        badge="U"
        text={item.prompt_scrubbed}
        note={item.ai_commentary}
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
    let cardH = 360;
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
        let tYAdd = 9 - absP * 0.75;
        if (inMotion && raw > 0 && raw < 1) {
          const subVal = Math.sqrt(1 - Math.abs((absP - 0.5) / 0.5));
          rotate = -28 * progress * subVal;
          scale = 1 - 0.5 * subVal * absP;
          tYAdd += 96 * subVal;
          tX = -25 * subVal * absP;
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
      cardH = stage.clientHeight || 360;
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
      <FitText className="body t" size="8cqw" lines={2} style={{ marginTop: 6 }}>
        Your Prompt Hall of Fame…
      </FitText>
      <div className="label larphint on" style={{ marginTop: 6, marginBottom: 4 }}>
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
  const on = useReveal(2000);
  const id = sub.data.wrapped_identity;
  return (
    <>
      <Swap on={on} className="body h" style={{ marginTop: 10 }} a="After a whole year of prompts…" b="You are…" />
      <div className={on ? "on" : ""} style={{ marginTop: 22 }}>
        <R i={1}>
          <div
            style={{
              background: C.ink,
              color: C.lime,
              borderRadius: 24,
              padding: "24px 22px",
              rotate: "-4deg",
              boxShadow: `8px 8px 0 ${C.paper}`,
            }}
          >
            <div style={{ fontSize: "14cqw", lineHeight: 1, marginBottom: 10 }}>{id.archetype_emoji}</div>
            <FitText className="display" size="10.5cqw" lines={3}>
              {id.archetype_title}
            </FitText>
          </div>
        </R>
        <R i={3} className="body h2" style={{ marginTop: 32 }}>
          {id.archetype_tagline}
        </R>
      </div>
      <div className="grow" />
      <Tile color={C.cobalt} style={{ right: -22, bottom: -24, width: 110, height: 110 }} drift />
    </>
  );
}

/* ---------------------------------------------------------------- 11 verdict */

function Verdict({ sub }: { sub: SubmissionRecord }) {
  const on = useReveal(1600);
  const id = sub.data.wrapped_identity;
  const bot = chatbotLabel(sub.selected_chatbot);
  return (
    <>
      <div className="body h t" style={{ marginTop: 10 }}>
        Your {sub.data.year} awards &amp; final verdict.
      </div>
      <div className={on ? "on" : ""} style={{ marginTop: 14, display: "grid", gap: 10 }}>
        {id.awards.slice(0, 3).map((a, i) => (
          <R i={i + 1} key={a.title} className="story-award">
            <div className="display" style={{ fontSize: "6.4cqw", color: C.lime, lineHeight: 1.02 }}>
              ★ {a.title}
            </div>
            <div className="label" style={{ marginTop: 3, opacity: 0.78 }}>
              {a.stat}
            </div>
          </R>
        ))}
      </div>
      <div className="grow" />
      <div className={on ? "on" : ""}>
        <R i={4}>
          <PromptBubble who={`${bot}'s Verdict`} badge="AI" accent={C.lime} text={id.final_verdict_letter} compact />
        </R>
      </div>
    </>
  );
}

/* ------------------------------------------------------------- 12 final card */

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
    { id: "evolution", bg: C.paper, duration: NORMAL, render: () => <Evolution sub={sub} /> },
    { id: "etiquette", bg: C.ink, duration: NORMAL, render: () => <Etiquette sub={sub} /> },
    { id: "quiz", bg: C.lilac, duration: Infinity, render: (c) => <Quiz sub={sub} c={c} /> },
    { id: "relationship", bg: C.lime, duration: NORMAL, render: () => <Relationship sub={sub} /> },
  ];

  if (sub.data.prompts_hall_of_fame.length > 0) {
    out.push({
      id: "prompts",
      bg: C.green,
      duration: DEAL_DEPTH * DEAL_GAP + 10000,
      render: (c) => <HallOfFame sub={sub} c={c} />,
    });
  }

  out.push(
    { id: "archetype", bg: C.pink, duration: 9500, render: () => <Archetype sub={sub} /> },
    { id: "verdict", bg: C.ink, duration: 12000, render: () => <Verdict sub={sub} /> },
    { id: "card", bg: C.ink, duration: Infinity, render: (c) => <FinalCard sub={sub} c={c} /> },
  );

  return out;
}
