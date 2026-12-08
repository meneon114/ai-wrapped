import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { fgFor } from "./brands";
import { fmt } from "./schema";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function FitText({
  children,
  size,
  lines = 2,
  min = 10,
  className = "",
  style,
}: {
  children: ReactNode;
  size?: string;
  lines?: number;
  min?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current,
      box = inner.current;
    if (!el || !box) return;
    let lastW = -1;
    const fits = () => {
      if (el.scrollWidth > el.clientWidth + 1) return false;
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
      return Math.round(box.offsetHeight / lh) <= lines;
    };
    const fit = () => {
      lastW = el.clientWidth;
      el.style.fontSize = size ?? "";
      const max = parseFloat(getComputedStyle(el).fontSize);
      el.style.fontSize = `${max}px`;
      if (fits()) return;
      let lo = min,
        hi = max;
      while (hi - lo > 0.5) {
        const mid = (lo + hi) / 2;
        el.style.fontSize = `${mid}px`;
        if (fits()) lo = mid;
        else hi = mid;
      }
      el.style.fontSize = `${lo}px`;
    };
    fit();
    let alive = true;
    document.fonts?.ready.then(() => alive && fit());
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== lastW) fit();
    });
    ro.observe(el);
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [children, size, lines, min]);
  return (
    <div ref={ref} className={`fitname ${className}`} style={style}>
      <span ref={inner} className="fitin">
        {children}
      </span>
    </div>
  );
}

function maskWords(x: ReactNode) {
  if (typeof x !== "string") {
    return (
      <span className="sw blk">
        <span style={{ "--i": 0 } as CSSProperties}>{x}</span>
      </span>
    );
  }
  let k = 0;
  return x.split(/(\s+)/).map((w, i) =>
    /^\s*$/.test(w) ? (
      w
    ) : (
      <span className="sw" key={i}>
        <span style={{ "--i": k++ } as CSSProperties}>{w}</span>
      </span>
    ),
  );
}

export function Swap({
  on,
  a,
  b,
  className = "",
  style,
}: {
  on: boolean;
  a: ReactNode;
  b: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`swap${on ? " on" : ""} ${className}`} style={style}>
      <span className="sa" aria-hidden={on}>
        {maskWords(a)}
      </span>
      <span className="sb" aria-hidden={!on}>
        {maskWords(b)}
      </span>
    </div>
  );
}

export const SlideIntercept = createContext<((fn: (() => boolean) | null) => void) | null>(null);

export function useReveal(delay = 2200) {
  const [on, setOn] = useState(reduced());
  const intercept = useContext(SlideIntercept);
  useEffect(() => {
    if (on) return;
    const t = setTimeout(() => setOn(true), delay);
    return () => clearTimeout(t);
  }, [delay, on]);
  useEffect(() => {
    intercept?.(
      on
        ? null
        : () => {
            setOn(true);
            return true;
          },
    );
  }, [on, intercept]);
  return on;
}

export function CountUp({
  to,
  start = true,
  ms = 1100,
  decimals = 0,
}: {
  to: number;
  start?: boolean;
  ms?: number;
  decimals?: number;
}) {
  const [v, setV] = useState(reduced() ? to : 0);
  useEffect(() => {
    if (!start || reduced()) {
      if (reduced()) setV(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(to * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, start, ms]);
  return <>{decimals ? v.toFixed(decimals) : fmt(Math.round(v))}</>;
}

export const R = ({
  i = 0,
  children,
  className = "",
  style,
}: {
  i?: number;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) => (
  <div className={`r ${className}`} style={{ ...style, ["--i" as string]: i }}>
    {children}
  </div>
);

export function UserIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden style={{ display: "block" }}>
      <circle cx="12" cy="8.5" r="4" fill="currentColor" />
      <path d="M4.5 20c.8-3.8 3.7-6 7.5-6s6.7 2.2 7.5 6" fill="currentColor" />
    </svg>
  );
}

/** Crisp chat receipt bubble: right-aligned user prompt + left-aligned AI reply with official logo. */
export function PromptBubble({
  who,
  badge,
  text,
  note,
  noteWho = "AI",
  noteIcon,
  time,
  accent = "#0B0B0B",
  noteAccent = "#FFFFFF",
  replyBg = "#0B0B0B",
  compact,
  hideAvatar,
  style,
}: {
  who: string;
  badge?: ReactNode;
  text: string;
  note?: string;
  noteWho?: string;
  noteIcon?: ReactNode;
  time?: string;
  accent?: string;
  noteAccent?: string;
  replyBg?: string;
  compact?: boolean;
  hideAvatar?: boolean;
  style?: CSSProperties;
}) {
  const avSize = compact ? 26 : 30;
  const avStyle = (bg: string): CSSProperties => ({
    width: avSize,
    height: avSize,
    fontSize: compact ? 10.5 : 12,
    background: bg,
    color: fgFor(bg, "#0B0B0B", "#FAF9F5"),
  });
  return (
    <div className={`msg${compact ? " compact" : ""}`} style={style}>
      {time && <div className="mts">{time.toUpperCase()}</div>}
      <div className={`mrow${hideAvatar ? "" : " mrow-user"}`}>
        {!hideAvatar && (
          <span className="av" style={avStyle(accent)} aria-hidden>
            {badge ?? <UserIcon size={compact ? 14 : 16} />}
          </span>
        )}
        <div className="mcol" style={hideAvatar ? { maxWidth: "100%" } : undefined}>
          <div className="mhead">{who}</div>
          <div className="mb">
            <div className="mtxt">{text}</div>
          </div>
        </div>
      </div>
      {note && (
        <div className="mrow mrow-reply">
          <span className="av av-brand" style={avStyle(noteAccent)} aria-hidden>
            {noteIcon ?? "AI"}
          </span>
          <div className="mcol">
            <div className="mhead">{noteWho}</div>
            <div className="mb mb-reply" style={{ background: replyBg, color: fgFor(replyBg, "#0B0B0B", "#FAF9F5") }}>
              <div className="mtxt">{note}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const GROW = { type: "spring", stiffness: 340, damping: 34, mass: 0.9 } as const;

export function Tile({ color, style, drift }: { color: string; style?: CSSProperties; drift?: boolean }) {
  return <div className={`tile${drift ? " drift" : ""}`} style={{ background: color, ...style }} aria-hidden />;
}

export function Arrow({ dir = "right", size = 18 }: { dir?: "left" | "right" | "up" | "down"; size?: number }) {
  const rot = { right: 0, down: 90, left: 180, up: 270 }[dir];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      style={{ rotate: `${rot}deg`, flexShrink: 0, display: "block" }}
    >
      <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden style={{ display: "block" }}>
      <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function CopyIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden style={{ display: "block", flexShrink: 0 }}>
      <rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" strokeWidth="2.2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function CheckIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden style={{ display: "block", flexShrink: 0 }}>
      <path d="M5 13l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const LOOP_STEP_MS = 2600;
const TAU = Math.PI * 2;

/**
 * Interactive 3D circular carousel turntable: cards physically orbit anticlockwise
 * around a true 3D perspective orbital track with spring physics and finger drag/spin.
 */
export function ToxicLoopDiagram({
  steps,
  compact,
  active: run = true,
}: {
  steps: string[];
  compact?: boolean;
  active?: boolean;
}) {
  const items = steps.slice(0, 4);
  const count = items.length;
  const [tick, setTick] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [draggingUi, setDraggingUi] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const ringRef = useRef<SVGSVGElement>(null);
  const tickRef = useRef(0);
  tickRef.current = tick;

  const isReduced = reduced();
  const effectivePaused = hovered || draggingUi;
  const cur = count > 0 ? ((tick % count) + count) % count : 0;

  const stepRad = count > 0 ? TAU / count : TAU / 4;
  const animRef = useRef({
    angle: 0,
    vel: 0,
    dragging: false,
    dragStartX: 0,
    dragStartAngle: 0,
    dragLastX: 0,
    dragLastT: 0,
    dragVel: 0,
    moved: false,
    pointerId: -1,
    stageW: compact ? 320 : 520,
    raf: 0,
    lastFrame: 0,
  });

  // Auto-advance anticlockwise
  useEffect(() => {
    if (!run || effectivePaused || count < 2 || isReduced) return;
    const id = window.setInterval(() => setTick((t) => t + 1), LOOP_STEP_MS);
    return () => window.clearInterval(id);
  }, [run, effectivePaused, count, isReduced]);

  // Apply parametric 3D circular transforms directly to DOM nodes for silky 60fps orbit
  const paintCarousel = (angle: number) => {
    if (count < 2) return;
    const W = Math.max(240, animRef.current.stageW);
    const cardW = Math.round(Math.min(compact ? W * 0.68 : W * 0.56, compact ? 236 : 296));
    const rx = Math.round(Math.min((W - cardW * 0.56) * 0.52, compact ? 104 : 168));
    const ry = compact ? 30 : 38;

    for (let i = 0; i < count; i++) {
      const el = cardRefs.current[i];
      if (!el) continue;
      // baseAngle[0]=0 (front), baseAngle[1]=-90deg (left), baseAngle[2]=-180deg (back), baseAngle[3]=+90deg (right)
      // Increasing angle (+90deg) moves left -> front -> right -> back = TRUE ANTICLOCKWISE viewed from above
      const a = -i * stepRad + angle;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const depth01 = (cosA + 1) * 0.5;

      const x = sinA * rx;
      const y = cosA * ry - (compact ? 18 : 20);
      const sc = 0.63 + 0.43 * Math.pow(depth01, 1.35);
      const rotY = -sinA * 31;
      const rotZ = sinA * 2.2;
      const op = 0.24 + 0.76 * Math.pow(depth01, 0.92);
      const zIdx = Math.round(depth01 * 100) + 10;
      const bright = 0.84 + 0.16 * depth01;

      el.style.width = `${cardW}px`;
      el.style.zIndex = String(zIdx);
      el.style.opacity = op.toFixed(3);
      el.style.filter = depth01 > 0.92 ? "none" : `brightness(${bright.toFixed(3)})`;
      el.style.pointerEvents = depth01 > 0.22 ? "auto" : "none";
      el.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), 0) perspective(900px) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    }

    if (ringRef.current) {
      const deg = (angle * 180) / Math.PI;
      ringRef.current.style.transform = `rotate(${(-deg).toFixed(2)}deg)`;
    }
  };

  // Spring animation loop
  const kickSpring = () => {
    const st = animRef.current;
    if (st.raf) return;
    st.lastFrame = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - st.lastFrame) / 1000));
      st.lastFrame = now;
      if (st.dragging) {
        paintCarousel(st.angle);
        st.raf = requestAnimationFrame(frame);
        return;
      }
      const target = tickRef.current * stepRad;
      const diff = target - st.angle;
      const stiffness = 138;
      const damping = 19.5;
      const acc = diff * stiffness - st.vel * damping;
      st.vel += acc * dt;
      st.angle += st.vel * dt;

      if (Math.abs(diff) < 0.0009 && Math.abs(st.vel) < 0.0009) {
        st.angle = target;
        st.vel = 0;
        paintCarousel(st.angle);
        st.raf = 0;
        return;
      }
      paintCarousel(st.angle);
      st.raf = requestAnimationFrame(frame);
    };
    st.raf = requestAnimationFrame(frame);
  };

  useLayoutEffect(() => {
    if (isReduced || count < 2) return;
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) {
        animRef.current.stageW = el.clientWidth;
        paintCarousel(animRef.current.angle);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (animRef.current.raf) {
        cancelAnimationFrame(animRef.current.raf);
        animRef.current.raf = 0;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, compact, isReduced]);

  useEffect(() => {
    if (isReduced || count < 2) return;
    kickSpring();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, count, isReduced]);

  if (count < 2) return null;

  const jumpToStep = (targetIdx: number) => {
    const curIdx = ((tickRef.current % count) + count) % count;
    let delta = ((targetIdx - curIdx) % count + count) % count;
    if (delta === 0) return;
    if (delta > Math.floor(count / 2)) delta -= count;
    setTick((t) => t + delta);
  };

  const onStagePointerDown = (e: React.PointerEvent) => {
    if (isReduced || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    const st = animRef.current;
    st.pointerId = e.pointerId;
    st.dragStartX = e.clientX;
    st.dragLastX = e.clientX;
    st.dragLastT = performance.now();
    st.dragStartAngle = st.angle;
    st.dragVel = 0;
    st.moved = false;
  };

  const onStagePointerMove = (e: React.PointerEvent) => {
    const st = animRef.current;
    if (st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.dragStartX;
    if (!st.moved && Math.abs(dx) > 8) {
      st.moved = true;
      st.dragging = true;
      setDraggingUi(true);
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {}
      kickSpring();
    }
    if (st.moved) {
      const now = performance.now();
      const dt = Math.max(0.008, (now - st.dragLastT) / 1000);
      const radPerPx = stepRad / Math.max(108, st.stageW * 0.42);
      st.dragVel = ((e.clientX - st.dragLastX) * radPerPx) / dt;
      st.dragLastX = e.clientX;
      st.dragLastT = now;
      st.angle = st.dragStartAngle + dx * radPerPx;
      st.vel = 0;
    }
  };

  const finishDrag = (e: React.PointerEvent) => {
    const st = animRef.current;
    if (st.pointerId !== e.pointerId) return;
    st.pointerId = -1;
    if (!st.moved) return;
    st.dragging = false;
    setDraggingUi(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
    const projected = st.angle + Math.max(-0.55, Math.min(0.55, st.dragVel * 0.14));
    const nearestTick = Math.round(projected / stepRad);
    st.vel = Math.max(-5, Math.min(5, st.dragVel * 0.35));
    setTick(nearestTick);
    kickSpring();
    window.setTimeout(() => {
      st.moved = false;
    }, 60);
  };

  const tagFor = (idx: number) => {
    const rel = (((idx - cur) % count) + count) % count;
    if (rel === 0) return "NOW";
    if (rel === 1) return "NEXT ↺";
    if (rel === count - 1) return "DONE";
    return "LOOP";
  };

  return (
    <div
      className={`loop-wheel${compact ? " compact" : ""}${isReduced ? " static" : ""}${draggingUi ? " is-dragging" : ""}`}
      data-no-nav
      data-swipe-x
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setHovered(false);
      }}
    >
      <div
        ref={stageRef}
        className="loop-carousel-stage"
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        {/* 3D Perspective Orbital Track + Sweeping Anticlockwise Ring */}
        {!isReduced && (
          <div className="loop-orbit-floor" aria-hidden>
            <div className="loop-orbit-tilt">
              <div className="loop-orbit-saucer" />
              <svg ref={ringRef} className="loop-orbit-svg" viewBox="0 0 240 240" fill="none">
                <circle
                  cx="120"
                  cy="120"
                  r="102"
                  stroke="rgba(246, 244, 238, 0.24)"
                  strokeWidth="3"
                  strokeDasharray="7 8"
                />
                <circle cx="120" cy="120" r="78" stroke="rgba(246, 244, 238, 0.14)" strokeWidth="2" />
                {/* Active anticlockwise lime energy arc sweeping from 9 o'clock through 6 o'clock to 3 o'clock */}
                <path
                  d="M 22 120 A 98 98 0 0 0 189 189"
                  stroke="#D4FF3F"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                {/* Anticlockwise directional arrowhead at leading edge */}
                <polygon points="198,181 191,199 179,188" fill="#D4FF3F" />
                {/* 4 orbital anchor nodes matching the 4 card stations */}
                <circle cx="120" cy="222" r="6" fill="#D4FF3F" stroke="#0B0B0B" strokeWidth="2.5" />
                <circle cx="18" cy="120" r="5" fill="#F6F4EE" stroke="#0B0B0B" strokeWidth="2" />
                <circle cx="120" cy="18" r="4.5" fill="rgba(246,244,238,0.55)" />
                <circle cx="222" cy="120" r="5" fill="#F6F4EE" stroke="#0B0B0B" strokeWidth="2" />
              </svg>
            </div>
            <div className="loop-orbit-shadow" />
          </div>
        )}

        {items.map((text, idx) => {
          const isFront = idx === cur;
          return (
            <button
              type="button"
              key={idx}
              ref={(node) => {
                cardRefs.current[idx] = node;
              }}
              className={`loop-card${isFront ? " is-front" : ""}`}
              onClick={() => {
                if (animRef.current.moved) return;
                jumpToStep(idx);
              }}
              aria-current={isFront ? "step" : undefined}
              aria-label={`Step ${idx + 1} of ${count}: ${text}`}
            >
              <div className="loop-card-top">
                <span className="loop-step-pill label">
                  STEP 0{idx + 1} / 0{count}
                </span>
                <span className="loop-card-dir label" aria-hidden>
                  {isFront && <i className={`loop-live-dot${effectivePaused ? " paused" : ""}`} />}
                  {tagFor(idx)}
                </span>
              </div>
              <div className="loop-card-copy display">{text}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
