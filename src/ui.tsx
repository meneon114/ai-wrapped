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

const LOOP_STEP_MS = 2150;

/**
 * Physical 3D depth-looping card wheel: each card physically surges forward closer
 * to the screen while the rest recede smaller into the loop, then cycles seamlessly.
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
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const effectivePaused = userPaused || hovered;

  useEffect(() => {
    if (!run || effectivePaused || count < 2 || reduced()) return;
    const id = window.setInterval(() => setTick((t) => t + 1), LOOP_STEP_MS);
    return () => window.clearInterval(id);
  }, [run, effectivePaused, count]);

  if (count < 2) return null;

  const isReduced = reduced();
  const cur = ((tick % count) + count) % count;

  const slotOf = (idx: number): "front" | "next" | "prev" | "back" => {
    const rel = (((idx - cur) % count) + count) % count;
    if (rel === 0) return "front";
    if (rel === 1) return "next";
    if (rel === count - 1) return "prev";
    return "back";
  };

  return (
    <div
      className={`loop-wheel${compact ? " compact" : ""}${isReduced ? " static" : ""}`}
      data-no-nav
      data-swipe-x
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setHovered(false);
      }}
    >
      <div className="loop-wheel-stage">
        {items.map((text, idx) => {
          const slot = slotOf(idx);
          const isFront = slot === "front";
          return (
            <button
              type="button"
              key={idx}
              className={`loop-card slot-${slot}${isFront ? " is-front" : ""}`}
              onClick={() => setTick(idx)}
              aria-current={isFront ? "step" : undefined}
              aria-label={`Step ${idx + 1} of ${count}: ${text}`}
            >
              <div className="loop-card-top">
                <span className="loop-step-pill label">
                  STEP 0{idx + 1} / 0{count}
                </span>
                <span className="loop-card-dir label" aria-hidden>
                  {isFront ? "NOW" : slot === "next" ? "NEXT ↓" : slot === "prev" ? "AGAIN ↑" : "LOOP"}
                </span>
              </div>
              <div className="loop-card-copy display">{text}</div>
            </button>
          );
        })}
      </div>

      <div className="loop-wheel-controls" role="tablist" aria-label="Loop steps">
        {items.map((_, idx) => (
          <button
            type="button"
            key={idx}
            role="tab"
            aria-selected={cur === idx}
            className={`loop-dot${cur === idx ? " on" : ""}`}
            onClick={() => setTick(idx)}
            aria-label={`Jump to step ${idx + 1}`}
          >
            0{idx + 1}
          </button>
        ))}
        <button
          type="button"
          className="loop-pause-btn label"
          onClick={() => setUserPaused((p) => !p)}
          aria-pressed={userPaused}
          aria-label={userPaused ? "Resume loop animation" : "Pause loop animation"}
        >
          {userPaused ? "Play" : "Pause"}
        </button>
      </div>
    </div>
  );
}
