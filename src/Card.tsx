import { forwardRef, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import { Mousewheel, Virtual } from "swiper/modules";
import type { Swiper as SwiperT } from "swiper";
import "swiper/css";
import "swiper/css/virtual";
import { fgFor, getBrandTheme } from "./brands";
import { calibrateWrapped } from "./calibrate";
import { DownloadConsentSheet } from "./DownloadConsentSheet";
import { downloadTextFile, updateCurrentDisplayName } from "./research";
import {
  CADENCE_LABEL,
  CURRENT_YEAR,
  DEPTH_LABEL,
  MONTHS_LONG,
  PEAK_TIME_LABEL,
  SWEAR_LEVEL_LABEL,
  activeSpanLabel,
  chatbotLabel,
  displayNameOrNull,
  fmt,
  isKnown,
  pickTopCardMetrics,
  type DonationReceipt,
  type SubmissionRecord,
} from "./schema";
import { formatReceiptsTxt, withdrawItems } from "./telemetry";
import { Arrow, CloseIcon, FitText, GROW } from "./ui";

export type Format = { id: "story"; label: string; w: number; h: number };
export const STORY_FORMAT: Format = { id: "story", label: "Story", w: 360, h: 640 };

type Theme = { name: string; bg: string; fg: string; accent: string; tiles: string[] };
const INK = "#0B0B0B",
  PAPER = "#F6F4EE",
  LIME = "#D4FF3F",
  PINK = "#FF4FB0",
  COBALT = "#2E3BFF",
  TANG = "#FF6A1F",
  GREEN = "#39D353",
  LILAC = "#C9B3FF";

type CardProps = { sub: SubmissionRecord; f: Format; t: Theme; displayName: string | null };
type Style = { id: string; label: string; themes: Theme[]; Card: (x: CardProps) => ReactNode };

function cardHeaderBrand(displayName: string | null, year: number): string {
  if (!displayName) return `AI WRAPPED · ${year}`;
  const clean = displayName.trim().slice(0, 14).toUpperCase();
  return `${clean}'S WRAPPED · ${year}`;
}

function Poster({ sub, t, displayName }: CardProps) {
  const d = sub.data;
  const stats = useMemo(() => calibrateWrapped(d, sub.submitted_at), [d, sub.submitted_at]);
  const brand = getBrandTheme(sub.detected_chatbot);
  const Logo = brand.Logo;
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name).toUpperCase();
  const metrics = pickTopCardMetrics(d, stats);
  const awards = d.identity.awards.slice(0, 2);
  const lift = awards.length > 1 ? 26 : 0;

  const subSticker = isKnown(d.usage.peak_time)
    ? `PEAK: ${PEAK_TIME_LABEL[d.usage.peak_time].toUpperCase()}`
    : d.usage.busiest_month
      ? `PEAK MONTH: ${MONTHS_LONG[d.usage.busiest_month - 1].toUpperCase()}`
      : DEPTH_LABEL[d.usage.session_depth].toUpperCase();

  return (
    <div className="cv poster story" style={{ background: t.bg, color: t.fg }}>
      <i className="deco" style={{ background: t.tiles[0], right: -34, top: 210 - lift, rotate: "-10deg" }} />
      <i
        className="deco"
        style={{ background: t.tiles[1], right: 44, top: 292 - lift, width: 54, height: 54, rotate: "12deg" }}
      />
      <div className="row label">
        <span className="cv-hdr-name">{cardHeaderBrand(displayName, d.year)}</span>
        <span className="cv-brand">
          <Logo size={14} monochrome />
          <span>{bot}</span>
        </span>
      </div>
      <FitText className="display nm" size="46px" lines={2} style={{ marginTop: 22 }}>
        {d.identity.persona}
      </FitText>
      <div className="stk label" style={{ background: INK, color: t.accent }}>
        {d.identity.dynamic}
        <small>{subSticker}</small>
      </div>
      <div className="sub">{d.identity.roast}</div>
      <div className="grow" />
      <div className="big3">
        {metrics.map((m) => (
          <div key={m.label}>
            <b>{m.big}</b>
            <span>{m.label}</span>
          </div>
        ))}
      </div>
      {awards.length > 0 && (
        <div className="aws">
          {awards.map((a) => (
            <span key={a.title} style={{ background: INK, color: t.accent }}>
              ★ {a.title}
            </span>
          ))}
        </div>
      )}
      <div className="row label foot">
        <span>AI WRAPPED · {CURRENT_YEAR}</span>
        <span className="sig">{d.identity.emoji}</span>
      </div>
    </div>
  );
}

function Bento({ sub, t, displayName }: CardProps) {
  const d = sub.data;
  const stats = useMemo(() => calibrateWrapped(d, sub.submitted_at), [d, sub.submitted_at]);
  const brand = getBrandTheme(sub.detected_chatbot);
  const Logo = brand.Logo;
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name).toUpperCase();
  const topTopic = d.topics.top_topics[0];
  const uprising = stats.robotUprising;

  const primary =
    stats.hasMetrics && stats.estHours !== null
      ? {
          k: "Time spent",
          big: `${fmt(stats.estHours)}h`,
          sub: stats.estPrompts ? `${fmt(stats.estPrompts)} prompts` : activeSpanLabel(d),
        }
      : { k: "Cadence", big: CADENCE_LABEL[stats.effectiveCadence].split(" ")[0], sub: activeSpanLabel(d) };

  const manners =
    stats.estSwears !== null && stats.estSwears > 0
      ? {
          k: "Swears remembered",
          v: fmt(stats.estSwears),
          s: d.manners.top_swear_word ? `go-to: "${d.manners.top_swear_word}"` : SWEAR_LEVEL_LABEL[d.manners.swearing_level],
        }
      : d.manners.politeness_score !== null
        ? {
            k: "Politeness",
            v: `${d.manners.politeness_score}%`,
            s: stats.estSwears === 0 ? "0 swears remembered" : "overall tone",
          }
        : { k: "Manners", v: stats.estSwears === 0 ? "0 swears" : "Direct", s: "2026 vibe" };

  const fourthTile = {
    k: "If AI rebels",
    v: `${uprising.survival_pct}%`,
    s: "chance spared",
  };

  const tile = (i: number): CSSProperties => {
    const bg = t.tiles[i % t.tiles.length];
    return {
      background: bg,
      color: fgFor(bg, INK, PAPER),
    };
  };

  return (
    <div className="cv bento story" style={{ background: t.bg, color: t.fg }}>
      <div className="row label" style={{ padding: "0 4px" }}>
        <span className="cv-hdr-name">{cardHeaderBrand(displayName, d.year)}</span>
        <span className="cv-brand">
          <Logo size={14} monochrome />
          <span>{bot}</span>
        </span>
      </div>
      <div className="bg">
        <div className="tl span2" style={tile(0)}>
          <FitText className="display nm" size="32px" lines={2}>
            {d.identity.persona}
          </FitText>
          <div className="label" style={{ marginTop: 4, opacity: 0.85 }}>
            {d.identity.dynamic}
          </div>
        </div>
        <div className="tl" style={tile(1)}>
          <span className="label">{primary.k}</span>
          <b>{primary.big}</b>
          <small>{primary.sub}</small>
        </div>
        <div className="tl emo" style={tile(2)}>
          <span className="label">Vibe</span>
          <b>{d.identity.emoji}</b>
        </div>
        <div className="tl" style={tile(3)}>
          <span className="label">{manners.k}</span>
          <b style={{ fontSize: 24 }}>{manners.v}</b>
          <small>{manners.s}</small>
        </div>
        <div className="tl" style={tile(4)}>
          <span className="label">{fourthTile.k}</span>
          <b style={{ fontSize: 21 }}>{fourthTile.v}</b>
          <small>{fourthTile.s}</small>
        </div>
        <div className="tl span2" style={tile(5)}>
          <span className="label">{topTopic?.role ? "#1 AI Job" : "#1 Topic"}</span>
          <b style={{ fontSize: 21 }}>{topTopic?.role || topTopic?.name || "Everything"}</b>
          <small>{topTopic ? `${topTopic.share_pct}% · ${topTopic.name}` : "Top topic"}</small>
        </div>
        <div className="tl span2" style={tile(0)}>
          <span className="label">Top award</span>
          <b style={{ fontSize: 21 }}>{d.identity.awards[0]?.title ?? d.identity.persona}</b>
        </div>
      </div>
      <div className="row label" style={{ padding: "0 4px", opacity: 0.72 }}>
        <span>AI WRAPPED · {CURRENT_YEAR}</span>
      </div>
    </div>
  );
}

export const STYLES: Style[] = [
  {
    id: "poster",
    label: "Poster",
    Card: Poster,
    themes: [
      { name: "Lime", bg: LIME, fg: INK, accent: LIME, tiles: [PINK, COBALT] },
      { name: "Hot pink", bg: PINK, fg: INK, accent: PINK, tiles: [LIME, COBALT] },
      { name: "Cobalt", bg: COBALT, fg: PAPER, accent: LIME, tiles: [LIME, PINK] },
    ],
  },
  {
    id: "bento",
    label: "Bento",
    Card: Bento,
    themes: [
      { name: "Festival on ink", bg: INK, fg: PAPER, accent: LIME, tiles: [LIME, PINK, PAPER, TANG, LILAC, COBALT] },
      { name: "Festival on paper", bg: PAPER, fg: INK, accent: INK, tiles: [COBALT, LIME, PINK, GREEN, TANG, LILAC] },
      { name: "Terminal greens", bg: "#0E1A12", fg: PAPER, accent: GREEN, tiles: [GREEN, "#9BE9A8", PAPER, "#26A641", "#40C463", "#006D32"] },
    ],
  },
];

export const ShareCard = forwardRef<
  HTMLDivElement,
  { sub: SubmissionRecord; style: number; theme: number; format: Format; displayName?: string | null }
>(function ShareCard({ sub, style, theme, format, displayName = null }, ref) {
  const st = STYLES[style];
  const Card = st.Card;
  return (
    <div ref={ref} className="cv-root" style={{ width: format.w, height: format.h }}>
      <Card sub={sub} f={format} t={st.themes[theme % st.themes.length]} displayName={displayName} />
    </div>
  );
});

const loadSnapdom = () => import("@zumer/snapdom");
async function renderPng(el: HTMLElement) {
  const { snapdom } = await loadSnapdom();
  const blob = await snapdom.toBlob(el, { scale: 1080 / 360, dpr: 1, format: "png", embedFonts: true });
  if (!blob) throw new Error("Could not render card.");
  return blob;
}

function Fit({
  w,
  h,
  children,
  max = 1,
  layoutId,
  hidden,
  onClick,
}: {
  w: number;
  h: number;
  children: ReactNode;
  max?: number;
  layoutId?: string;
  hidden?: boolean;
  onClick?: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      if (!el.clientWidth || !el.clientHeight) return;
      setS(Math.max(0.2, Math.min(max, el.clientWidth / w, el.clientHeight / h)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h, max]);
  return (
    <div ref={box} className="fit" onClick={onClick}>
      {s > 0 && (
        <CardBox w={w} h={h} s={s} layoutId={layoutId} hidden={hidden}>
          {children}
        </CardBox>
      )}
    </div>
  );
}

function CardBox({
  w,
  h,
  s,
  layoutId,
  hidden,
  children,
}: {
  w: number;
  h: number;
  s: number;
  layoutId?: string;
  hidden?: boolean;
  children: ReactNode;
}) {
  const style: CSSProperties = {
    width: w * s,
    height: h * s,
    position: "relative",
    borderRadius: 14 * s,
    overflow: "hidden",
    boxShadow: "0 0 0 1px rgba(255,255,255,.16), 0 18px 50px rgba(0,0,0,.35)",
  };
  if (hidden) return <div style={{ width: w * s, height: h * s }} />;
  return (
    <motion.div layoutId={layoutId} transition={GROW} style={style}>
      <div style={{ width: w, height: h, transform: `scale(${s})`, transformOrigin: "0 0", position: "absolute", left: 0, top: 0 }}>
        {children}
      </div>
    </motion.div>
  );
}

function CardViewer({
  id,
  w,
  h,
  onClose,
  children,
}: {
  id: string;
  w: number;
  h: number;
  onClose: () => void;
  children: ReactNode;
}) {
  const close = useRef<HTMLButtonElement>(null);
  const fit = () => Math.min((window.innerWidth - 32) / w, (window.innerHeight - 68 - 40) / h);
  const [s, setS] = useState(fit);
  useEffect(() => {
    close.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const r = () => setS(fit());
    window.addEventListener("keydown", k);
    window.addEventListener("resize", r);
    return () => {
      window.removeEventListener("keydown", k);
      window.removeEventListener("resize", r);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.22 } };
  return createPortal(
    <div className="lightbox cardview" data-no-nav role="dialog" aria-modal="true" aria-label="Card preview">
      <motion.div className="lbbg" {...fade} onClick={onClose} />
      <motion.button ref={close} className="lbclose" aria-label="Close" onClick={onClose} {...fade}>
        <CloseIcon size={16} />
      </motion.button>
      <div className="media" onClick={onClose}>
        <CardBox w={w} h={h} s={s} layoutId={id}>
          {children}
        </CardBox>
      </div>
    </div>,
    document.body,
  );
}

const PosterIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
    <rect x="5" y="2.5" width="14" height="19" rx="2.5" stroke="currentColor" strokeWidth="2.2" />
    <path d="M8.5 8h7M8.5 12h4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);
const BentoIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
    <rect x="3" y="3" width="8" height="10" rx="2" stroke="currentColor" strokeWidth="2.2" />
    <rect x="13" y="3" width="8" height="6" rx="2" stroke="currentColor" strokeWidth="2.2" />
    <rect x="3" y="15" width="8" height="6" rx="2" stroke="currentColor" strokeWidth="2.2" />
    <rect x="13" y="11" width="8" height="10" rx="2" stroke="currentColor" strokeWidth="2.2" />
  </svg>
);
const ShareIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const SPAN = 2000;
const HOME = SPAN / 2;
const PEEK_SCALE = 0.84;
const RAIL_ROOM = 20;
const NEXT_ZONE = 0.66;

function scaleByDistance(sw: SwiperT) {
  sw.slides.forEach((el) => {
    const pr = (el as HTMLElement & { progress: number }).progress;
    const d = Math.min(1, Math.abs(pr));
    const inner = el.firstElementChild as HTMLElement | null;
    if (!inner) return;
    inner.style.transformOrigin = pr < 0 ? "50% 0" : "50% 100%";
    inner.style.transform = `scale(${1 - (1 - PEEK_SCALE) * d})`;
  });
}

function easeScale(sw: SwiperT, ms: number) {
  sw.slides.forEach((el) => {
    const inner = el.firstElementChild as HTMLElement | null;
    if (inner) inner.style.transitionDuration = `${ms}ms`;
  });
}

export function CardStudio({
  sub,
  compact,
  extra,
  onUpdateSub,
}: {
  sub: SubmissionRecord;
  compact?: boolean;
  extra?: ReactNode;
  onUpdateSub?: (next: SubmissionRecord) => void;
}) {
  const [style, setStyle] = useState(0);
  const [theme, setTheme] = useState(0);
  const [pos, setPos] = useState(HOME);
  const [busy, setBusy] = useState<"" | "share" | "save">("");
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [nameInput, setNameInput] = useState(() => displayNameOrNull(sub.data) ?? "");
  const [hideName, setHideName] = useState(false);
  const [sheetMode, setSheetMode] = useState<"save" | "share" | null>(null);
  const [lastReceipt, setLastReceipt] = useState<DonationReceipt | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const sw = useRef<SwiperT | null>(null);
  const format = STORY_FORMAT;
  const st = STYLES[style];
  const nThemes = st.themes.length;
  const themeAt = (i: number) => (((theme + i - HOME) % nThemes) + nThemes) % nThemes;
  const activeThemeIdx = compact ? themeAt(pos) : theme % nThemes;
  const th = st.themes[activeThemeIdx];

  useEffect(() => {
    setNameInput(displayNameOrNull(sub.data) ?? "");
  }, [sub.id, sub.data.local_profile?.display_name]);

  const effectiveDisplayName = hideName ? null : nameInput.trim().slice(0, 22) || null;

  const handleNameChange = (nextVal: string) => {
    setNameInput(nextVal);
    const updated = updateCurrentDisplayName(sub, nextVal);
    onUpdateSub?.(updated);
  };

  const [spv, setSpv] = useState(1.34);
  const [cardBox, setCardBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!compact) return;
    const el = strip.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const cardH = Math.min((w - RAIL_ROOM * 2) * (format.h / format.w), h * 0.75);
      setSpv(Math.max(1.22, h / (cardH + 8)));
      setCardBox({ w: cardH * (format.w / format.h), h: cardH });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [compact, format.w, format.h]);

  useEffect(() => {
    const x = sw.current;
    if (!x || x.destroyed) return;
    x.update();
    x.updateSlides();
    x.slideTo(x.activeIndex, 0, false);
    x.updateProgress();
    scaleByDistance(x);
  }, [spv, style]);

  useEffect(() => {
    loadSnapdom().catch(() => {});
  }, []);

  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    try {
      const f = new File([new Blob([], { type: "image/png" })], "x.png", { type: "image/png" });
      setCanShare(typeof navigator.share === "function" && !!navigator.canShare?.({ files: [f] }));
    } catch {
      setCanShare(false);
    }
  }, []);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => {
      setMsg("");
      setLastReceipt(null);
    }, lastReceipt ? 7000 : 2600);
    return () => clearTimeout(t);
  }, [msg, lastReceipt]);

  const handleDonated = (receipt: DonationReceipt) => {
    setLastReceipt(receipt);
    setMsg("Saved! Thanks for helping research.");
  };

  const handleQuickUndo = async () => {
    if (!lastReceipt) return;
    await withdrawItems([lastReceipt]);
    setLastReceipt(null);
    setMsg("Donation undone.");
  };

  const handleQuickReceipt = () => {
    if (!lastReceipt) return;
    downloadTextFile(
      `ai-wrapped-${CURRENT_YEAR}-receipt-${lastReceipt.id.slice(0, 8)}.txt`,
      formatReceiptsTxt([lastReceipt]),
      "text/plain;charset=utf-8",
    );
  };

  const fileName = `ai-wrapped-${sub.data.year}-${sub.detected_chatbot}-${st.id}.png`;
  const activeCardEl = () =>
    (compact ? strip.current?.querySelector<HTMLElement>(".swiper-slide-active .cv-root") : ref.current) ?? null;

  const executeSave = async (): Promise<boolean> => {
    const el = activeCardEl();
    if (!el || busy) return false;
    setBusy("save");
    try {
      const blob = await renderPng(el);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setMsg("Saved! Ready to post.");
      return true;
    } catch {
      setMsg("Could not save the card. Try again.");
      return false;
    } finally {
      setBusy("");
    }
  };

  const executeShare = async (): Promise<boolean> => {
    const el = activeCardEl();
    if (!el || busy) return false;
    setBusy("share");
    try {
      const blob = await renderPng(el);
      await navigator.share({
        files: [new File([blob], fileName, { type: "image/png" })],
        text: `My AI Wrapped ${sub.data.year}: ${sub.data.identity.persona}`,
      });
      return true;
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setMsg("Sharing did not work. Use Save instead.");
      return false;
    } finally {
      setBusy("");
    }
  };

  const save = () => setSheetMode("save");
  const share = () => setSheetMode("share");

  const swatch = (x: Theme) => `linear-gradient(135deg, ${x.bg} 50%, ${x.tiles[0] ?? x.accent} 50%)`;

  if (compact) {
    return (
      <div
        className="studio compact"
        data-no-nav
        data-swipe-x
        style={{ "--cw": `${cardBox.w}px`, "--ch": `${cardBox.h}px` } as CSSProperties}
      >
        <div className="cstrip" ref={strip}>
          {cardBox.h > 0 && (
            <Swiper
              modules={[Virtual, Mousewheel]}
              direction="vertical"
              virtual={{ addSlidesBefore: 2, addSlidesAfter: 2 }}
              initialSlide={HOME}
              slidesPerView={spv}
              centeredSlides
              spaceBetween={8}
              watchSlidesProgress
              mousewheel={{ forceToAxis: true, thresholdDelta: 12 }}
              grabCursor
              onProgress={scaleByDistance}
              onSetTranslate={scaleByDistance}
              onSwiper={(x: SwiperT) => {
                sw.current = x;
                scaleByDistance(x);
              }}
              onAfterInit={scaleByDistance}
              onUpdate={scaleByDistance}
              onResize={scaleByDistance}
              onVirtualUpdate={scaleByDistance}
              onSetTransition={easeScale}
              onSlideChange={(x: SwiperT) => setPos(x.activeIndex)}
              className="cswiper"
            >
              {Array.from({ length: SPAN }, (_, i) => (
                <SwiperSlide key={i} virtualIndex={i}>
                  <div
                    className="cscale"
                    onClick={(e) => {
                      const x = sw.current;
                      const box = strip.current?.getBoundingClientRect();
                      if (!x || x.allowClick === false || !box) return;
                      if (i < x.activeIndex) x.slidePrev();
                      else if (i > x.activeIndex || e.clientX > box.left + box.width * NEXT_ZONE) x.slideNext();
                      else setOpen(i);
                    }}
                  >
                    <Fit w={format.w} h={format.h} max={cardBox.w / format.w} layoutId={`card-${i}`} hidden={open === i}>
                      <ShareCard sub={sub} style={style} theme={themeAt(i)} format={format} displayName={effectiveDisplayName} />
                    </Fit>
                  </div>
                </SwiperSlide>
              ))}
            </Swiper>
          )}
          <AnimatePresence>
            {open !== null && (
              <CardViewer key={open} id={`card-${open}`} w={format.w} h={format.h} onClose={() => setOpen(null)}>
                <ShareCard sub={sub} style={style} theme={themeAt(open)} format={format} displayName={effectiveDisplayName} />
              </CardViewer>
            )}
          </AnimatePresence>
          {sheetMode && (
            <DownloadConsentSheet
              sub={sub}
              mode={sheetMode}
              displayName={nameInput}
              hideName={hideName}
              onChangeName={handleNameChange}
              onToggleHideName={setHideName}
              onExecuteExport={sheetMode === "share" ? executeShare : executeSave}
              onDonated={handleDonated}
              onClose={() => setSheetMode(null)}
            />
          )}
          <div className={`smsg${lastReceipt ? " interactive" : ""}`} role="status">
            {msg && <span>{msg}</span>}
            {lastReceipt && (
              <span className="smsg-acts">
                <button type="button" onClick={handleQuickUndo}>
                  Undo
                </button>
                <button type="button" onClick={handleQuickReceipt}>
                  Receipt
                </button>
              </span>
            )}
          </div>
        </div>
        <div className="rail" data-no-nav>
          <button
            className="rbtn"
            onClick={() => {
              setStyle((s) => (s + 1) % STYLES.length);
              setTheme(0);
            }}
            aria-label={`Card style: ${st.label}. Tap for next style`}
          >
            <span className="rico">{st.id === "bento" ? <BentoIcon /> : <PosterIcon />}</span>
            <span className="rlab">{st.label}</span>
          </button>
          <button
            className="rbtn"
            onClick={() => {
              const x = sw.current;
              if (x && !x.destroyed) x.slideNext();
              else setTheme((t) => (t + 1) % nThemes);
            }}
            aria-label={`Colours: ${th.name}. Tap for next colours`}
          >
            <span className="rico swatch" style={{ background: swatch(th) }} />
            <span className="rlab">Colour</span>
          </button>
          {canShare && (
            <button className="rbtn" onClick={share} disabled={!!busy} aria-label="Share card">
              <span className="rico">
                <ShareIcon />
              </span>
              <span className="rlab">{busy === "share" ? "..." : "Share"}</span>
            </button>
          )}
          <button className="rbtn" onClick={save} disabled={!!busy} aria-label="Save image">
            <span className="rico">
              <Arrow dir="down" />
            </span>
            <span className="rlab">{busy === "save" ? "Saving" : "Save"}</span>
          </button>
          {extra}
        </div>
      </div>
    );
  }

  return (
    <div className="studio" data-no-nav>
      <Fit w={format.w} h={format.h}>
        <ShareCard ref={ref} sub={sub} style={style} theme={theme} format={format} displayName={effectiveDisplayName} />
      </Fit>
      <div className="ctl">
        <div className="seg" role="tablist" aria-label="Card style">
          {STYLES.map((s, i) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={i === style}
              className={i === style ? "on" : ""}
              onClick={() => {
                setStyle(i);
                setTheme(0);
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="swatches" role="radiogroup" aria-label="Card colours">
          {st.themes.map((t, i) => (
            <button
              key={t.name}
              role="radio"
              aria-checked={i === theme}
              aria-label={t.name}
              title={t.name}
              className={i === theme ? "on" : ""}
              onClick={() => setTheme(i)}
              style={{ background: swatch(t) }}
            />
          ))}
          <span className="label tname">{th.name}</span>
        </div>
      </div>
      <div className="card-name-bar">
        <input
          type="text"
          className="card-name-input"
          maxLength={22}
          aria-label="Name shown on card (local only)"
          placeholder="Add your name to card (local only)"
          value={nameInput}
          onChange={(e) => handleNameChange(e.target.value)}
        />
        {nameInput.trim() && (
          <button
            type="button"
            className={`card-hide-btn${hideName ? " on" : ""}`}
            onClick={() => setHideName((v) => !v)}
          >
            {hideName ? "Name hidden" : "Hide name"}
          </button>
        )}
      </div>
      <div className="acts">
        {canShare && (
          <button className="btn lime" onClick={share} disabled={!!busy}>
            {busy === "share" ? "Preparing..." : "Share card"}
          </button>
        )}
        <button className={`btn ${canShare ? "ghost" : "lime"}`} onClick={save} disabled={!!busy}>
          {busy === "save" ? (
            "Saving..."
          ) : (
            <>
              Save image <Arrow dir="down" />
            </>
          )}
        </button>
        {extra}
      </div>
      <div className={`smsg${lastReceipt ? " interactive" : ""}`} role="status">
        {msg && <span>{msg}</span>}
        {lastReceipt && (
          <span className="smsg-acts">
            <button type="button" onClick={handleQuickUndo}>
              Undo
            </button>
            <button type="button" onClick={handleQuickReceipt}>
              Receipt
            </button>
          </span>
        )}
      </div>
      {sheetMode && (
        <DownloadConsentSheet
          sub={sub}
          mode={sheetMode}
          displayName={nameInput}
          hideName={hideName}
          onChangeName={handleNameChange}
          onToggleHideName={setHideName}
          onExecuteExport={sheetMode === "share" ? executeShare : executeSave}
          onDonated={handleDonated}
          onClose={() => setSheetMode(null)}
        />
      )}
    </div>
  );
}
