import { forwardRef, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { createPortal } from "react-dom";
import { fgFor, getBrandTheme } from "./brands";
import { calibrateWrapped } from "./calibrate";
import { DownloadConsentSheet, type ExportResult } from "./DownloadConsentSheet";
import { EmojiImg, waitForImages } from "./Emoji";
import { blobToDataUrl, copyTextSafe, detectInAppBrowser, type InAppBrowserInfo } from "./inAppBrowser";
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
import { Arrow, CheckIcon, CloseIcon, FitText } from "./ui";

export type FormatId = "story" | "feed" | "square";
export type Format = { id: FormatId; ratio: string; label: string; w: number; h: number; outW: number; outH: number };
export const CARD_FORMATS: Format[] = [
  { id: "story", ratio: "9:16", label: "Story", w: 360, h: 640, outW: 1080, outH: 1920 },
  { id: "feed", ratio: "4:5", label: "Feed", w: 360, h: 450, outW: 1080, outH: 1350 },
  { id: "square", ratio: "1:1", label: "Square", w: 360, h: 360, outW: 1080, outH: 1080 },
];
export const STORY_FORMAT: Format = CARD_FORMATS[0];

type Theme = {
  name: string;
  bg: string;
  fg: string;
  accent: string;
  tiles: string[];
  gradient?: string;
  swatchBg?: string;
  isDark?: boolean;
};

const INK = "#0B0B0B",
  PAPER = "#F6F4EE",
  LIME = "#D4FF3F",
  PINK = "#FF4FB0",
  COBALT = "#2E3BFF",
  TANG = "#FF6A1F",
  GREEN = "#39D353",
  SKY = "#8EE8FF",
  MINT = "#7DF5C8";

type CardProps = { sub: SubmissionRecord; f: Format; t: Theme; displayName: string | null };
type Style = { id: string; label: string; themes: Theme[]; Card: (x: CardProps) => ReactNode };

/** Deterministic 128x128 organic monochrome film grain PNG cached once (exports identically in snapdom). */
let cachedGrainUrl: string | null = null;
function getGrainDataUrl(): string {
  if (cachedGrainUrl !== null) return cachedGrainUrl;
  if (typeof document === "undefined") return "";
  try {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    const img = ctx.createImageData(size, size);
    const data = img.data;
    let seed = 0x9e3779b9;
    for (let i = 0; i < data.length; i += 4) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const v = (seed >>> 24) & 255;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 92;
    }
    ctx.putImageData(img, 0, 0);
    cachedGrainUrl = canvas.toDataURL("image/png");
    return cachedGrainUrl;
  } catch {
    return "";
  }
}

function cleanCardName(displayName: string | null): string | null {
  if (!displayName) return null;
  const trimmed = displayName.trim().slice(0, 22);
  return trimmed || null;
}

function wrappedBrandLabel(botUpper: string): string {
  const clean = botUpper.trim();
  return `${clean || "AI"} WRAPPED`;
}

function pickCardRepeatedPrompts(d: SubmissionRecord["data"], max: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (raw?: string) => {
    const s = (raw ?? "").trim().replace(/^["'“”]+|["'“”]+$/g, "").trim();
    if (!s || s.length < 2) return;
    const key = s.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(s);
  };
  for (const r of d.repeated_prompts) {
    add(r.prompt);
    if (out.length >= max) return out;
  }
  for (const h of d.manners.talking_habits) {
    add(h);
    if (out.length >= max) return out;
  }
  return out;
}

function Poster({ sub, f, t, displayName }: CardProps) {
  const d = sub.data;
  const stats = useMemo(() => calibrateWrapped(d, sub.submitted_at), [d, sub.submitted_at]);
  const brand = getBrandTheme(sub.detected_chatbot);
  const Logo = brand.Logo;
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name).toUpperCase();
  const wrappedTitle = wrappedBrandLabel(bot);
  const metrics = pickTopCardMetrics(d, stats);
  const awards = d.identity.awards.slice(0, 2);
  const name = cleanCardName(displayName);
  const isSquare = f.id === "square";
  const isFeed = f.id === "feed";
  const topPrompts = pickCardRepeatedPrompts(d, isSquare ? 2 : 3);
  const dark = Boolean(t.isDark);
  const lift = awards.length > 1 ? 26 : 0;
  const decoShadow = t.bg === INK ? "6px 6px 0 rgba(246, 244, 238, 0.22)" : "6px 6px 0 #0b0b0b";

  const subSticker = isKnown(d.usage.peak_time)
    ? `PEAK: ${PEAK_TIME_LABEL[d.usage.peak_time].toUpperCase()}`
    : d.usage.busiest_month
      ? `PEAK MONTH: ${MONTHS_LONG[d.usage.busiest_month - 1].toUpperCase()}`
      : DEPTH_LABEL[d.usage.session_depth].toUpperCase();

  return (
    <div className={`cv poster ratio-${f.id}${dark ? " is-dark" : ""}`} style={{ background: t.bg, color: t.fg }}>
      <i
        className="deco"
        style={{
          background: t.tiles[0],
          boxShadow: decoShadow,
          right: isSquare ? -48 : isFeed ? -44 : -34,
          top: isSquare ? 68 : isFeed ? 98 : 172 - lift,
          width: isSquare ? 68 : isFeed ? 80 : 92,
          height: isSquare ? 68 : isFeed ? 80 : 92,
          rotate: "-10deg",
        }}
      />
      <i
        className="deco"
        style={{
          background: t.tiles[1],
          boxShadow: decoShadow,
          right: isSquare ? 10 : isFeed ? 18 : 42,
          top: isSquare ? 124 : isFeed ? 162 : 250 - lift,
          width: isSquare ? 36 : isFeed ? 44 : 52,
          height: isSquare ? 36 : isFeed ? 44 : 52,
          rotate: "12deg",
        }}
      />
      <div className="row label">
        <span>
          {wrappedTitle} · {d.year}
        </span>
        <span className="cv-brand" aria-label={bot}>
          <Logo size={16} monochrome />
        </span>
      </div>

      <div className="poster-hero">
        {name && (
          <div
            className="cv-name-badge display"
            style={{
              background: dark ? PAPER : INK,
              color: dark ? INK : t.accent,
            }}
          >
            {name}&apos;s {d.year}
          </div>
        )}

        <FitText
          className="display nm"
          size={isSquare ? (name ? "27px" : "32px") : isFeed ? (name ? "35px" : "40px") : name ? "43px" : "48px"}
          lines={2}
          style={{ marginTop: isSquare ? 5 : isFeed ? 7 : name ? 9 : 14 }}
        >
          {d.identity.persona}
        </FitText>
        <div
          className="stk label"
          style={{
            background: dark ? t.accent : INK,
            color: dark ? INK : t.accent,
          }}
        >
          {d.identity.dynamic}
          {!isSquare && (
            <small style={dark ? { color: INK, opacity: 0.78 } : undefined}>{subSticker}</small>
          )}
        </div>
        <FitText
          className="sub"
          size={isSquare ? "10.5px" : isFeed ? "13px" : "14.5px"}
          lines={isSquare ? 2 : isFeed ? 3 : 4}
          min={8.5}
        >
          {d.identity.roast}
        </FitText>
      </div>

      {topPrompts.length > 0 && (
        <div
          className="cv-prompts poster-prompts"
          style={{
            background: dark ? "rgba(246, 244, 238, 0.06)" : "rgba(11, 11, 11, 0.06)",
            borderColor: dark ? "rgba(246, 244, 238, 0.22)" : "rgba(11, 11, 11, 0.22)",
          }}
        >
          <span className="label cv-prompts-lbl">Most repeated prompts</span>
          <div className="cv-prompts-list">
            {topPrompts.map((p) => (
              <span
                key={p}
                className="cv-prompt-chip"
                style={{
                  background: dark ? "rgba(246, 244, 238, 0.12)" : "rgba(11, 11, 11, 0.09)",
                  borderColor: dark ? "rgba(246, 244, 238, 0.3)" : "rgba(11, 11, 11, 0.28)",
                }}
              >
                &ldquo;{p}&rdquo;
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="poster-bottom">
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
              <span
                key={a.title}
                style={{
                  background: dark ? t.accent : INK,
                  color: dark ? INK : t.accent,
                }}
              >
                ★ {a.title}
              </span>
            ))}
          </div>
        )}
        <div className="row label foot">
          <span>{name ? `${name.toUpperCase()} · ${wrappedTitle} ${CURRENT_YEAR}` : `${wrappedTitle} · ${CURRENT_YEAR}`}</span>
          <span className="sig">
            <EmojiImg emoji={d.identity.emoji} size={isSquare ? 24 : isFeed ? 26 : 30} />
          </span>
        </div>
      </div>
    </div>
  );
}

function Bento({ sub, f, t, displayName }: CardProps) {
  const d = sub.data;
  const stats = useMemo(() => calibrateWrapped(d, sub.submitted_at), [d, sub.submitted_at]);
  const brand = getBrandTheme(sub.detected_chatbot);
  const Logo = brand.Logo;
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name).toUpperCase();
  const wrappedTitle = wrappedBrandLabel(bot);
  const topTopic = d.topics.top_topics[0];
  const uprising = stats.robotUprising;
  const name = cleanCardName(displayName);
  const isSquare = f.id === "square";
  const isFeed = f.id === "feed";
  const topPrompts = pickCardRepeatedPrompts(d, isSquare || isFeed ? 2 : 3);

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

  const heroFg = fgFor(t.tiles[0], INK, PAPER);

  return (
    <div className={`cv bento ratio-${f.id}`} style={{ background: t.bg, color: t.fg }}>
      <div className="row label" style={{ padding: "0 4px" }}>
        <span>
          {wrappedTitle} · {d.year}
        </span>
        <span className="cv-brand" aria-label={bot}>
          <Logo size={16} monochrome />
        </span>
      </div>
      <div className="bg">
        <div className="tl span2 bento-hero-tl" style={tile(0)}>
          {name && (
            <span
              className="bento-name-tag label"
              style={{
                background: heroFg,
                color: t.tiles[0],
              }}
            >
              {name}&apos;s {d.year}
            </span>
          )}
          <FitText
            className="display nm"
            size={isSquare ? (name ? "19px" : "23px") : isFeed ? (name ? "21px" : "26px") : name ? "24px" : "30px"}
            lines={2}
          >
            {d.identity.persona}
          </FitText>
          <div className="label bento-dyn" style={{ opacity: 0.85 }}>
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
          <b>
            <EmojiImg emoji={d.identity.emoji} size={isSquare ? 42 : isFeed ? 46 : 56} />
          </b>
        </div>
        {!isSquare && (
          <>
            <div className="tl" style={tile(3)}>
              <span className="label">{manners.k}</span>
              <b style={{ fontSize: isFeed ? 20 : 24 }}>{manners.v}</b>
              <small>{manners.s}</small>
            </div>
            <div className="tl" style={tile(4)}>
              <span className="label">{fourthTile.k}</span>
              <b style={{ fontSize: isFeed ? 19 : 21 }}>{fourthTile.v}</b>
              <small>{fourthTile.s}</small>
            </div>
          </>
        )}
        {topPrompts.length > 0 ? (
          isSquare ? (
            <>
              <div className="tl" style={tile(5)}>
                <span className="label">Top award</span>
                <b style={{ fontSize: 14 }}>{d.identity.awards[0]?.title ?? d.identity.persona}</b>
              </div>
              <div className="tl bento-prompts-tl" style={tile(3)}>
                <span className="label">Most repeated</span>
                <div className="bento-prompt-list">
                  {topPrompts.map((p) => (
                    <span key={p} className="bento-prompt-pill">
                      &ldquo;{p}&rdquo;
                    </span>
                  ))}
                </div>
              </div>
            </>
          ) : isFeed ? (
            <>
              <div className="tl" style={tile(5)}>
                <span className="label">{topTopic?.role ? "#1 AI Job" : "#1 Topic"}</span>
                <b style={{ fontSize: 15 }}>{topTopic?.role || topTopic?.name || "Everything"}</b>
                <small>{topTopic ? `${topTopic.share_pct}% · ${topTopic.name}` : "Top topic"}</small>
              </div>
              <div className="tl bento-prompts-tl" style={tile(2)}>
                <span className="label">Most repeated</span>
                <div className="bento-prompt-list">
                  {topPrompts.map((p) => (
                    <span key={p} className="bento-prompt-pill">
                      &ldquo;{p}&rdquo;
                    </span>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="tl" style={tile(5)}>
                <span className="label">{topTopic?.role ? "#1 AI Job" : "#1 Topic"}</span>
                <b style={{ fontSize: 16 }}>{topTopic?.role || topTopic?.name || "Everything"}</b>
                <small>{topTopic ? `${topTopic.share_pct}% · ${topTopic.name}` : "Top topic"}</small>
              </div>
              <div className="tl" style={tile(2)}>
                <span className="label">Top award</span>
                <b style={{ fontSize: 16 }}>{d.identity.awards[0]?.title ?? d.identity.persona}</b>
              </div>
              <div className="tl span2 bento-prompts-tl" style={tile(1)}>
                <span className="label">Most repeated prompts</span>
                <div className="bento-prompt-list inline">
                  {topPrompts.map((p) => (
                    <span key={p} className="bento-prompt-pill">
                      &ldquo;{p}&rdquo;
                    </span>
                  ))}
                </div>
              </div>
            </>
          )
        ) : (
          <>
            <div className={`tl${isFeed || isSquare ? "" : " span2"}`} style={tile(5)}>
              <span className="label">{topTopic?.role ? "#1 AI Job" : "#1 Topic"}</span>
              <b style={{ fontSize: isFeed || isSquare ? 15 : 21 }}>{topTopic?.role || topTopic?.name || "Everything"}</b>
              {!isSquare && <small>{topTopic ? `${topTopic.share_pct}% · ${topTopic.name}` : "Top topic"}</small>}
            </div>
            <div className={`tl${isFeed || isSquare ? "" : " span2"}`} style={tile(isSquare ? 3 : 2)}>
              <span className="label">Top award</span>
              <b style={{ fontSize: isFeed || isSquare ? 15 : 21 }}>{d.identity.awards[0]?.title ?? d.identity.persona}</b>
            </div>
          </>
        )}
      </div>
      <div className="row label" style={{ padding: "0 4px", opacity: 0.78 }}>
        <span>{name ? `${name.toUpperCase()}'S ${wrappedTitle} · ${CURRENT_YEAR}` : `${wrappedTitle} · ${CURRENT_YEAR}`}</span>
      </div>
    </div>
  );
}

function GrainCard({ sub, f, t, displayName }: CardProps) {
  const d = sub.data;
  const stats = useMemo(() => calibrateWrapped(d, sub.submitted_at), [d, sub.submitted_at]);
  const brand = getBrandTheme(sub.detected_chatbot);
  const Logo = brand.Logo;
  const bot = chatbotLabel(sub.detected_chatbot, d.meta.chatbot_name).toUpperCase();
  const wrappedTitle = wrappedBrandLabel(bot);
  const metrics = pickTopCardMetrics(d, stats);
  const awards = d.identity.awards.slice(0, 2);
  const name = cleanCardName(displayName);
  const isSquare = f.id === "square";
  const isFeed = f.id === "feed";
  const topPrompts = pickCardRepeatedPrompts(d, isSquare ? 2 : 3);
  const grainUrl = useMemo(() => getGrainDataUrl(), []);
  const dark = Boolean(t.isDark);
  const glassBg = dark ? "rgba(11, 11, 11, 0.38)" : "rgba(255, 255, 255, 0.48)";
  const glassBorder = dark ? "rgba(255, 255, 255, 0.22)" : "rgba(11, 11, 11, 0.18)";

  const subSticker = isKnown(d.usage.peak_time)
    ? PEAK_TIME_LABEL[d.usage.peak_time].toUpperCase()
    : d.usage.busiest_month
      ? `PEAK: ${MONTHS_LONG[d.usage.busiest_month - 1].toUpperCase()}`
      : DEPTH_LABEL[d.usage.session_depth].toUpperCase();

  return (
    <div
      className={`cv grain ratio-${f.id}`}
      style={{
        backgroundColor: t.bg,
        backgroundImage: t.gradient,
        color: t.fg,
      }}
    >
      {grainUrl && (
        <div
          className="cv-grain-tex"
          style={{
            backgroundImage: `url(${grainUrl})`,
            opacity: dark ? 0.34 : 0.24,
          }}
          aria-hidden
        />
      )}

      <div className="cv-grain-inner">
        <div className="row label">
          <span>
            {wrappedTitle} · {d.year}
          </span>
          <span className="cv-brand" aria-label={bot}>
            <Logo size={16} monochrome />
          </span>
        </div>

        <div className="grain-head-block">
          {name && (
            <div className="grain-name-row">
              <span
                className="grain-name-pill display"
                style={{
                  background: dark ? "rgba(255, 255, 255, 0.14)" : "rgba(11, 11, 11, 0.1)",
                  borderColor: glassBorder,
                }}
              >
                {name}
              </span>
              <span
                className="label grain-ed"
                style={{
                  background: dark ? "rgba(11, 11, 11, 0.32)" : "rgba(11, 11, 11, 0.08)",
                  borderColor: glassBorder,
                }}
              >
                {d.year} EDITION
              </span>
            </div>
          )}

          <FitText
            className="display nm grain-persona"
            size={isSquare ? (name ? "27px" : "32px") : isFeed ? (name ? "35px" : "40px") : name ? "43px" : "48px"}
            lines={2}
          >
            {d.identity.persona}
          </FitText>

          <div className="grain-sub-pills">
            <span className="label grain-chip" style={{ background: t.fg, color: t.bg }}>
              {d.identity.dynamic}
            </span>
            {!isSquare && (
              <span className="label grain-chip ghost" style={{ borderColor: glassBorder, background: glassBg }}>
                {subSticker}
              </span>
            )}
          </div>

          <FitText
            className="grain-roast"
            size={isSquare ? "10.5px" : isFeed ? "13px" : "14.5px"}
            lines={isSquare ? 2 : isFeed ? 3 : 4}
            min={8.5}
          >
            {d.identity.roast}
          </FitText>
        </div>

        {topPrompts.length > 0 && (
          <div className="cv-prompts grain-prompts" style={{ background: glassBg, borderColor: glassBorder }}>
            <span className="label cv-prompts-lbl">Most repeated prompts</span>
            <div className="cv-prompts-list">
              {topPrompts.map((p) => (
                <span
                  key={p}
                  className="cv-prompt-chip"
                  style={{
                    background: dark ? "rgba(255, 255, 255, 0.08)" : "rgba(11, 11, 11, 0.06)",
                    borderColor: glassBorder,
                  }}
                >
                  &ldquo;{p}&rdquo;
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grain-bottom">
          <div className="grain-stats" style={{ background: glassBg, borderColor: glassBorder }}>
            {metrics.map((m, idx) => (
              <div
                key={m.label}
                className="grain-stat"
                style={idx > 0 ? { borderColor: glassBorder } : undefined}
              >
                <b className="display">{m.big}</b>
                <span className="label">{m.label}</span>
              </div>
            ))}
          </div>

          {awards.length > 0 && (
            <div className="grain-awards">
              {awards.map((a) => (
                <span key={a.title} className="label" style={{ background: glassBg, borderColor: glassBorder }}>
                  ★ {a.title}
                </span>
              ))}
            </div>
          )}

          <div className="row label grain-foot">
            <span>{name ? `${name.toUpperCase()} · ${wrappedTitle}` : `${wrappedTitle} · ${CURRENT_YEAR}`}</span>
            <span className="sig">
              <EmojiImg emoji={d.identity.emoji} size={isSquare ? 23 : isFeed ? 25 : 28} />
            </span>
          </div>
        </div>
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
      /* 3 Light themes */
      {
        name: "Lime",
        bg: LIME,
        fg: INK,
        accent: LIME,
        tiles: [PINK, COBALT],
        isDark: false,
      },
      {
        name: "Hot pink",
        bg: PINK,
        fg: INK,
        accent: PINK,
        tiles: [LIME, COBALT],
        isDark: false,
      },
      {
        name: "Sky paper",
        bg: "#C8EEFF",
        fg: INK,
        accent: "#C8EEFF",
        tiles: [TANG, COBALT],
        isDark: false,
        swatchBg: "linear-gradient(135deg, #C8EEFF 50%, #FF6A1F 50%)",
      },
      /* 3 Dark themes */
      {
        name: "Obsidian lime",
        bg: INK,
        fg: PAPER,
        accent: LIME,
        tiles: [PINK, COBALT],
        isDark: true,
        swatchBg: "linear-gradient(135deg, #0B0B0B 50%, #D4FF3F 50%)",
      },
      {
        name: "Cobalt night",
        bg: "#1E2CE8",
        fg: PAPER,
        accent: LIME,
        tiles: [LIME, PINK],
        isDark: true,
        swatchBg: "linear-gradient(135deg, #1E2CE8 50%, #D4FF3F 50%)",
      },
      {
        name: "Forest acid",
        bg: "#0D1F15",
        fg: PAPER,
        accent: GREEN,
        tiles: [LIME, TANG],
        isDark: true,
        swatchBg: "linear-gradient(135deg, #0D1F15 50%, #39D353 50%)",
      },
    ],
  },
  {
    id: "grain",
    label: "Grain",
    Card: GrainCard,
    themes: [
      /* 3 Dark themes */
      {
        name: "Solar ember",
        bg: "#140D0B",
        fg: PAPER,
        accent: "#FFB72B",
        tiles: [TANG, "#FFB72B"],
        isDark: true,
        gradient:
          "radial-gradient(circle at 12% 14%, rgba(255, 106, 31, 0.92) 0%, transparent 56%), radial-gradient(circle at 88% 26%, rgba(255, 183, 43, 0.72) 0%, transparent 52%), radial-gradient(circle at 76% 86%, rgba(255, 59, 107, 0.85) 0%, transparent 58%), linear-gradient(160deg, #1A100D 0%, #0E0A0A 100%)",
        swatchBg: "linear-gradient(135deg, #FF6A1F, #FFB72B 55%, #FF3B6B)",
      },
      {
        name: "Ocean acid",
        bg: "#07142B",
        fg: PAPER,
        accent: LIME,
        tiles: [COBALT, MINT],
        isDark: true,
        gradient:
          "linear-gradient(180deg, rgba(5, 11, 24, 0.48) 0%, rgba(5, 11, 24, 0.08) 28%, rgba(5, 11, 24, 0.1) 74%, rgba(5, 11, 24, 0.56) 100%), radial-gradient(circle at 14% 22%, rgba(46, 91, 255, 0.88) 0%, transparent 56%), radial-gradient(circle at 86% 36%, rgba(44, 230, 155, 0.44) 0%, transparent 50%), radial-gradient(circle at 72% 76%, rgba(212, 255, 63, 0.36) 0%, transparent 50%), linear-gradient(165deg, #07142B 0%, #061A20 100%)",
        swatchBg: "linear-gradient(135deg, #2E5BFF, #2CE69B 58%, #D4FF3F)",
      },
      {
        name: "Coral noir",
        bg: "#0B0B0D",
        fg: PAPER,
        accent: PINK,
        tiles: [PINK, TANG],
        isDark: true,
        gradient:
          "radial-gradient(circle at 84% 16%, rgba(255, 79, 176, 0.86) 0%, transparent 54%), radial-gradient(circle at 16% 78%, rgba(255, 106, 31, 0.78) 0%, transparent 56%), radial-gradient(circle at 72% 84%, rgba(255, 59, 92, 0.65) 0%, transparent 50%), linear-gradient(160deg, #110B10 0%, #0A0A0C 100%)",
        swatchBg: "linear-gradient(135deg, #FF4FB0, #FF3B5C 52%, #FF6A1F)",
      },
      /* 3 Light themes (light blueish Glacier sky replacing green light) */
      {
        name: "Glacier sky",
        bg: "#EDF5FF",
        fg: INK,
        accent: "#1F6BFF",
        tiles: [SKY, COBALT],
        isDark: false,
        gradient:
          "radial-gradient(circle at 14% 16%, rgba(102, 204, 255, 0.82) 0%, transparent 56%), radial-gradient(circle at 88% 28%, rgba(74, 144, 255, 0.56) 0%, transparent 54%), radial-gradient(circle at 72% 88%, rgba(142, 232, 255, 0.78) 0%, transparent 56%), linear-gradient(160deg, #F4F9FF 0%, #DFEEFF 100%)",
        swatchBg: "linear-gradient(135deg, #EBF5FF, #7AD7FF 52%, #4A90FF)",
      },
      {
        name: "Apricot silk",
        bg: "#FBF3E8",
        fg: INK,
        accent: TANG,
        tiles: [TANG, "#FFD275"],
        isDark: false,
        gradient:
          "radial-gradient(circle at 16% 18%, rgba(255, 152, 82, 0.72) 0%, transparent 56%), radial-gradient(circle at 86% 24%, rgba(255, 212, 118, 0.78) 0%, transparent 54%), radial-gradient(circle at 74% 86%, rgba(255, 107, 126, 0.58) 0%, transparent 56%), linear-gradient(160deg, #FFF7EC 0%, #F5E6D3 100%)",
        swatchBg: "linear-gradient(135deg, #FFF4E2, #FFAE66 52%, #FF6B7E)",
      },
      {
        name: "Blush mist",
        bg: "#FAF1F4",
        fg: INK,
        accent: PINK,
        tiles: [PINK, SKY],
        isDark: false,
        gradient:
          "radial-gradient(circle at 84% 16%, rgba(255, 117, 181, 0.64) 0%, transparent 54%), radial-gradient(circle at 16% 78%, rgba(154, 223, 255, 0.74) 0%, transparent 56%), radial-gradient(circle at 76% 86%, rgba(255, 214, 168, 0.68) 0%, transparent 54%), linear-gradient(160deg, #FFF5F8 0%, #F1E8EE 100%)",
        swatchBg: "linear-gradient(135deg, #FFEBF4, #FF75B5 52%, #9ADFFF)",
      },
    ],
  },
  {
    id: "bento",
    label: "Bento",
    Card: Bento,
    themes: [
      /* 3 Dark themes */
      {
        name: "Festival on ink",
        bg: INK,
        fg: PAPER,
        accent: LIME,
        tiles: [LIME, PINK, PAPER, TANG, SKY, COBALT],
        isDark: true,
        swatchBg: "linear-gradient(135deg, #0B0B0B 50%, #D4FF3F 50%)",
      },
      {
        name: "Terminal greens",
        bg: "#0E1A12",
        fg: PAPER,
        accent: GREEN,
        tiles: [GREEN, "#9BE9A8", PAPER, "#26A641", MINT, "#006D32"],
        isDark: true,
        swatchBg: "linear-gradient(135deg, #0E1A12 50%, #39D353 50%)",
      },
      {
        name: "Midnight ocean",
        bg: "#0A1324",
        fg: PAPER,
        accent: SKY,
        tiles: [SKY, "#2E5BFF", PAPER, TANG, MINT, "#FFB72B"],
        isDark: true,
        swatchBg: "linear-gradient(135deg, #0A1324 50%, #8EE8FF 50%)",
      },
      /* 3 Light themes */
      {
        name: "Festival on paper",
        bg: PAPER,
        fg: INK,
        accent: INK,
        tiles: [COBALT, LIME, PINK, GREEN, TANG, SKY],
        isDark: false,
        swatchBg: "linear-gradient(135deg, #F6F4EE 50%, #2E3BFF 50%)",
      },
      {
        name: "Nordic ice",
        bg: "#EAF3FF",
        fg: INK,
        accent: "#1E4BFF",
        tiles: ["#1E4BFF", SKY, "#FFFFFF", TANG, MINT, "#0F294A"],
        isDark: false,
        swatchBg: "linear-gradient(135deg, #EAF3FF 50%, #1E4BFF 50%)",
      },
      {
        name: "Warm studio",
        bg: "#F9F2E7",
        fg: INK,
        accent: TANG,
        tiles: [TANG, "#FFD84D", "#FFFFFF", "#1A1A1A", PINK, MINT],
        isDark: false,
        swatchBg: "linear-gradient(135deg, #F9F2E7 50%, #FF6A1F 50%)",
      },
    ],
  },
];

export const ShareCard = memo(
  forwardRef<
    HTMLDivElement,
    { sub: SubmissionRecord; style: number; theme: number; format: Format; displayName?: string | null }
  >(function ShareCard({ sub, style, theme, format, displayName = null }, ref) {
    const st = STYLES[style % STYLES.length];
    const Card = st.Card;
    return (
      <div ref={ref} className="cv-root" style={{ width: format.w, height: format.h }}>
        <Card sub={sub} f={format} t={st.themes[theme % st.themes.length]} displayName={displayName} />
      </div>
    );
  }),
);

const loadSnapdom = () => import("@zumer/snapdom");
async function renderPng(el: HTMLElement) {
  await waitForImages(el, 3000);
  const { snapdom } = await loadSnapdom();
  const blob = await snapdom.toBlob(el, { scale: 1080 / 360, dpr: 1, format: "png", embedFonts: true });
  if (!blob) throw new Error("Could not render card.");
  return blob;
}

type SavedCardImage = {
  blob: Blob;
  dataUrl: string;
  fileName: string;
  shareText: string;
  outW: number;
  outH: number;
};

function ImageSaveSheet({
  image,
  canShare,
  iab,
  onClose,
}: {
  image: SavedCardImage;
  canShare: boolean;
  iab: InAppBrowserInfo;
  onClose: () => void;
}) {
  const [fullClean, setFullClean] = useState(false);
  const [hint, setHint] = useState("");
  const [copiedUrl, setCopiedUrl] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (fullClean) setFullClean(false);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, fullClean]);

  const handleNativeShare = async () => {
    setHint("");
    try {
      const file = new File([image.blob], image.fileName, { type: "image/png" });
      await navigator.share({ files: [file], text: image.shareText });
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") {
        setHint("Use Clean screenshot view below or open in Chrome/Safari.");
      }
    }
  };

  const handleDirectDownload = () => {
    setHint("");
    try {
      const a = document.createElement("a");
      a.href = image.dataUrl;
      a.download = image.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setHint("Download triggered.");
    } catch {
      setHint("Press and hold the card above, then tap Save photo.");
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyTextSafe(window.location.href);
    if (ok) {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2600);
    }
  };

  if (fullClean) {
    return createPortal(
      <div
        className="iss-fullscreen"
        data-no-nav
        role="dialog"
        aria-modal="true"
        aria-label="Clean full-screen card for screenshot"
        onClick={() => setFullClean(false)}
        onContextMenu={(e) => e.stopPropagation()}
      >
        <img className="iss-full-img" src={image.dataUrl} alt="Your AI Wrapped 2026 share card" />
        <div className="iss-full-tip label">Take a screenshot · tap anywhere to return</div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div
      className="iss-backdrop"
      data-no-nav
      role="dialog"
      aria-modal="true"
      aria-label="Save your card image"
      onContextMenu={(e) => e.stopPropagation()}
    >
      <div className="iss-scrim" onClick={onClose} />
      <div className="iss-sheet">
        <div className="iss-head">
          <div>
            <div className="label iss-eyebrow">
              {image.outW} × {image.outH} PNG ready
            </div>
            <h3 className="display iss-title">Save your card.</h3>
          </div>
          <button ref={closeRef} type="button" className="dcs-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={15} />
          </button>
        </div>

        <div className="iss-stage">
          <img className="iss-img" src={image.dataUrl} alt="Your AI Wrapped 2026 share card" />
        </div>

        <p className="iss-guide">
          {iab.isInApp ? (
            <>
              <strong>{iab.appName}&apos;s built-in browser blocks file downloads.</strong> Use{" "}
              <strong>Clean screenshot view</strong> below, or open in{" "}
              <strong>{iab.platform === "ios" ? "Safari" : "Chrome"}</strong> to download the raw PNG.
            </>
          ) : (
            <>
              <strong>Press &amp; hold the image above</strong> and tap <strong>Save image / Save photo</strong>.
            </>
          )}
        </p>

        {hint && (
          <div className="iss-hint" role="status">
            {hint}
          </div>
        )}

        <div className="iss-acts">
          {iab.isInApp ? (
            <>
              <button type="button" className="btn lime iss-primary" onClick={() => setFullClean(true)}>
                Clean screenshot view
              </button>
              {canShare && (
                <button type="button" className="btn ghost iss-sec" onClick={handleNativeShare}>
                  Share / Save to Photos <Arrow dir="up" size={15} />
                </button>
              )}
              {iab.chromeIntentUrl ? (
                <a className="btn ghost iss-sec" href={iab.chromeIntentUrl}>
                  Open in Chrome to download ↗
                </a>
              ) : (
                <button type="button" className="btn ghost iss-sec" onClick={handleCopyLink}>
                  {copiedUrl ? "Link copied! Paste in Safari" : "Copy link for Safari"}
                </button>
              )}
            </>
          ) : (
            <>
              {canShare && (
                <button type="button" className="btn lime iss-primary" onClick={handleNativeShare}>
                  Share / Save to Photos <Arrow dir="up" size={16} />
                </button>
              )}
              <div className="iss-row">
                <button type="button" className="btn ghost iss-sec" onClick={() => setFullClean(true)}>
                  Clean screenshot view
                </button>
                <button type="button" className="btn ghost iss-sec" onClick={handleDirectDownload}>
                  Download PNG
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Fit({
  w,
  h,
  children,
  max = 1,
  onClick,
}: {
  w: number;
  h: number;
  children: ReactNode;
  max?: number;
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
        <div
          style={{
            width: w * s,
            height: h * s,
            position: "relative",
            borderRadius: 14 * s,
            overflow: "hidden",
            boxShadow: "0 0 0 1px rgba(255,255,255,.16), 0 18px 50px rgba(0,0,0,.35)",
          }}
        >
          <div style={{ width: w, height: h, transform: `scale(${s})`, transformOrigin: "0 0", position: "absolute", left: 0, top: 0 }}>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

type ViewerOrigin = { cx: number; cy: number; w: number };

function CardViewer({
  open,
  origin,
  w,
  h,
  onClose,
  children,
}: {
  open: boolean;
  origin: ViewerOrigin | null;
  w: number;
  h: number;
  onClose: () => void;
  children: ReactNode;
}) {
  const close = useRef<HTMLButtonElement>(null);
  const fit = () => Math.min((window.innerWidth - 32) / w, (window.innerHeight - 68 - 40) / h);
  const [s, setS] = useState(fit);
  useEffect(() => {
    if (!open) return;
    setS(fit());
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
  }, [open, onClose]);

  const targetW = w * s;
  const dx = origin ? origin.cx - window.innerWidth / 2 : 0;
  const dy = origin ? origin.cy - window.innerHeight / 2 : 0;
  const startScale = origin && targetW > 0 ? Math.max(0.35, Math.min(1, origin.w / targetW)) : 0.86;

  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <div className="lightbox cardview" data-no-nav role="dialog" aria-modal="true" aria-label="Card preview">
            <motion.div
              className="lbbg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={onClose}
            />
            <motion.button
              ref={close}
              className="lbclose"
              aria-label="Close"
              onClick={onClose}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.18 }}
            >
              <CloseIcon size={16} />
            </motion.button>
            <div className="media" onClick={onClose}>
              <motion.div
                initial={{ x: dx, y: dy, scale: startScale, opacity: 0.85 }}
                animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                exit={{
                  x: dx,
                  y: dy,
                  scale: startScale,
                  opacity: 0,
                  transition: { duration: 0.24, ease: [0.32, 0.72, 0, 1] },
                }}
                transition={{ type: "spring", stiffness: 360, damping: 32, mass: 0.85 }}
                style={{
                  width: w * s,
                  height: h * s,
                  position: "relative",
                  borderRadius: 14 * s,
                  overflow: "hidden",
                  boxShadow: "0 0 0 1px rgba(255,255,255,.18), 0 24px 60px rgba(0,0,0,.5)",
                }}
              >
                <div
                  style={{
                    width: w,
                    height: h,
                    transform: `scale(${s})`,
                    transformOrigin: "0 0",
                    position: "absolute",
                    left: 0,
                    top: 0,
                  }}
                >
                  {children}
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}

const PosterIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
    <rect x="5" y="2.5" width="14" height="19" rx="2.5" stroke="currentColor" strokeWidth="2.2" />
    <path d="M8.5 8h7M8.5 12h4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);
const GrainIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2.2" />
    <circle cx="9.2" cy="9.5" r="1.3" fill="currentColor" />
    <circle cx="14.5" cy="9" r="1.1" fill="currentColor" />
    <circle cx="11.8" cy="13.2" r="1.4" fill="currentColor" />
    <circle cx="15.2" cy="14.8" r="1.1" fill="currentColor" />
    <circle cx="8.6" cy="14.6" r="1" fill="currentColor" />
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

const STRIP_PAD = 10;

export function CardStudio({
  sub,
  compact,
  centered,
  extra,
  onUpdateSub,
}: {
  sub: SubmissionRecord;
  compact?: boolean;
  centered?: boolean;
  extra?: ReactNode;
  onUpdateSub?: (next: SubmissionRecord) => void;
}) {
  const [style, setStyle] = useState(0);
  const [theme, setTheme] = useState(0);
  const [formatIdx, setFormatIdx] = useState(0);
  const [busy, setBusy] = useState<"" | "share" | "save">("");
  const [msg, setMsg] = useState("");
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerOrigin, setViewerOrigin] = useState<ViewerOrigin | null>(null);
  const [nameInput, setNameInput] = useState(() => displayNameOrNull(sub.data) ?? "");
  const [hideName, setHideName] = useState(false);
  const [sheetMode, setSheetMode] = useState<"save" | "share" | null>(null);
  const [savedImage, setSavedImage] = useState<SavedCardImage | null>(null);
  const [lastReceipt, setLastReceipt] = useState<DonationReceipt | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const iab = useMemo(() => detectInAppBrowser(), []);
  const ref = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; startY: number; startX: number; moved: boolean } | null>(null);
  const justDraggedRef = useRef(false);
  const wheelLock = useRef(0);
  const prevDeltasRef = useRef<{ styleId: string; deltas: number[] }>({ styleId: "", deltas: [] });

  const format = CARD_FORMATS[formatIdx] ?? CARD_FORMATS[0];
  const previewFormat = compact ? STORY_FORMAT : format;
  const st = STYLES[style % STYLES.length];
  const nThemes = st.themes.length;
  const activeThemeIdx = ((theme % nThemes) + nThemes) % nThemes;
  const th = st.themes[activeThemeIdx];

  useEffect(() => {
    setNameInput(displayNameOrNull(sub.data) ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub.id]);

  const effectiveDisplayName = hideName ? null : nameInput.trim().slice(0, 22) || null;

  const handleNameChange = (nextVal: string) => {
    setNameInput(nextVal);
    const updated = updateCurrentDisplayName(sub, nextVal);
    onUpdateSub?.(updated);
  };

  const [cardBox, setCardBox] = useState({ w: 248, h: 441 });
  useLayoutEffect(() => {
    if (!compact) return;
    const el = strip.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const maxH = h * 0.78;
      const maxW = centered
        ? Math.max(176, w - (w < 370 ? 134 : 142))
        : Math.max(160, w - STRIP_PAD);
      const cardW = Math.min(maxW, maxH * (previewFormat.w / previewFormat.h));
      setCardBox({ w: cardW, h: cardW * (previewFormat.h / previewFormat.w) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [compact, centered, previewFormat.w, previewFormat.h]);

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
    }, lastReceipt ? 7000 : 2800);
    return () => clearTimeout(t);
  }, [msg, lastReceipt]);

  const stepTheme = (dir: 1 | -1) => {
    setTheme((prev) => ((prev + dir) % nThemes + nThemes) % nThemes);
  };

  const handleDonated = (receipt: DonationReceipt) => {
    setLastReceipt(receipt);
    setMsg("Saved · Thanks!");
  };

  const handleQuickUndo = async () => {
    if (!lastReceipt) return;
    await withdrawItems([lastReceipt]);
    setLastReceipt(null);
    setMsg("Donation undone");
  };

  const handleQuickReceipt = () => {
    if (!lastReceipt) return;
    downloadTextFile(
      `ai-wrapped-${CURRENT_YEAR}-receipt-${lastReceipt.id.slice(0, 8)}.txt`,
      formatReceiptsTxt([lastReceipt]),
      "text/plain;charset=utf-8",
    );
  };

  const ratioTag = format.ratio.replace(":", "x");
  const botDisplay = chatbotLabel(sub.detected_chatbot, sub.data.meta.chatbot_name);
  const fileName = `${sub.detected_chatbot}-wrapped-${sub.data.year}-${st.id}-${ratioTag}.png`;
  const shareText = `My ${botDisplay} Wrapped ${sub.data.year}: ${sub.data.identity.persona}`;
  const activeCardEl = () => {
    if (compact) {
      if (format.id !== "story" && exportRef.current) return exportRef.current;
      return strip.current?.querySelector<HTMLElement>(".cdeck-item.is-active .cv-root") ?? null;
    }
    return ref.current;
  };

  const executeSave = async (): Promise<ExportResult> => {
    const el = activeCardEl();
    if (!el || busy) return { ok: false };
    setBusy("save");
    try {
      const blob = await renderPng(el);
      const dataUrl = await blobToDataUrl(blob);
      const artifact: SavedCardImage = {
        blob,
        dataUrl,
        fileName,
        shareText,
        outW: format.outW,
        outH: format.outH,
      };
      if (iab.isInApp) {
        setMsg("Card ready! Screenshot or open in Chrome.");
        return { ok: true, openPreview: () => setSavedImage(artifact) };
      }

      try {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setMsg(`Saved ${format.ratio} PNG`);
        return { ok: true };
      } catch {
        setMsg("Card ready! Open preview to save.");
        return { ok: true, openPreview: () => setSavedImage(artifact) };
      }
    } catch {
      setMsg("Could not save the card. Try again.");
      return { ok: false };
    } finally {
      setBusy("");
    }
  };

  const executeShare = async (): Promise<ExportResult> => {
    const el = activeCardEl();
    if (!el || busy) return { ok: false };
    setBusy("share");
    try {
      const blob = await renderPng(el);
      const dataUrl = await blobToDataUrl(blob);
      const artifact: SavedCardImage = {
        blob,
        dataUrl,
        fileName,
        shareText,
        outW: format.outW,
        outH: format.outH,
      };
      if (iab.isInApp) {
        return { ok: true, openPreview: () => setSavedImage(artifact) };
      }

      try {
        await navigator.share({
          files: [new File([blob], fileName, { type: "image/png" })],
          text: shareText,
        });
        return { ok: true };
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return { ok: false };
        return { ok: true, openPreview: () => setSavedImage(artifact) };
      }
    } catch {
      setMsg("Could not render the card. Try again.");
      return { ok: false };
    } finally {
      setBusy("");
    }
  };

  const save = () => setSheetMode("save");
  const share = () => setSheetMode("share");

  const swatch = (x: Theme) => x.swatchBg ?? `linear-gradient(135deg, ${x.bg} 50%, ${x.tiles[0] ?? x.accent} 50%)`;

  const styleIcon = st.id === "bento" ? <BentoIcon /> : st.id === "grain" ? <GrainIcon /> : <PosterIcon />;

  const modalOpen = viewerOpen || sheetMode !== null || savedImage !== null;

  const toastNode = msg ? (
    <div className="smsg-wrap" role="status" aria-live="polite" data-no-nav>
      <div className="smsg-card">
        <span className="smsg-title">
          <CheckIcon size={13} />
          <span className="smsg-txt">{msg}</span>
        </span>
        <div className="smsg-acts">
          {lastReceipt && (
            <>
              <button type="button" className="smsg-btn ghost" onClick={handleQuickUndo}>
                Undo
              </button>
              <button type="button" className="smsg-btn" onClick={handleQuickReceipt}>
                Receipt
              </button>
            </>
          )}
          <button
            type="button"
            className="smsg-close"
            aria-label="Dismiss notice"
            onClick={() => {
              setMsg("");
              setLastReceipt(null);
            }}
          >
            <CloseIcon size={10} />
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const deltas = useMemo(() => {
    return st.themes.map((_, idx) => {
      let diff = (idx - activeThemeIdx + nThemes) % nThemes;
      if (diff > Math.floor(nThemes / 2)) diff -= nThemes;
      return diff;
    });
  }, [st.themes, activeThemeIdx, nThemes]);

  const prevDeltas = prevDeltasRef.current.styleId === st.id ? prevDeltasRef.current.deltas : deltas;

  useEffect(() => {
    prevDeltasRef.current = { styleId: st.id, deltas };
  }, [st.id, deltas]);

  if (compact) {
    const scale = cardBox.w / STORY_FORMAT.w;
    const stepOffset = cardBox.h * 0.9;

    const onDeckPointerDown = (e: React.PointerEvent) => {
      if (modalOpen || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
      dragRef.current = { id: e.pointerId, startY: e.clientY, startX: e.clientX, moved: false };
    };

    const onDeckPointerMove = (e: React.PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.id) return;
      const dy = e.clientY - d.startY;
      const dx = e.clientX - d.startX;
      if (!d.moved && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        dragRef.current = null;
        setDragging(false);
        setDragY(0);
        return;
      }
      if (!d.moved && Math.abs(dy) > 10) {
        d.moved = true;
        setDragging(true);
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {}
      }
      if (d.moved) {
        setDragY(Math.max(-stepOffset * 0.75, Math.min(stepOffset * 0.75, dy)));
      }
    };

    const onDeckPointerCancel = (e: React.PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.id) return;
      dragRef.current = null;
      setDragging(false);
      setDragY(0);
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
    };

    const onDeckPointerUp = (e: React.PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.id) return;
      dragRef.current = null;
      setDragging(false);
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
      const dy = e.clientY - d.startY;
      if (d.moved) {
        justDraggedRef.current = true;
        window.setTimeout(() => {
          justDraggedRef.current = false;
        }, 120);
        if (Math.abs(dy) > 42) {
          stepTheme(dy < 0 ? 1 : -1);
        }
      }
      setDragY(0);
    };

    const onDeckWheel = (e: React.WheelEvent) => {
      if (modalOpen) return;
      const now = performance.now();
      if (now < wheelLock.current || Math.abs(e.deltaY) < 10) return;
      wheelLock.current = now + 300;
      stepTheme(e.deltaY > 0 ? 1 : -1);
    };

    return (
      <div
        className={`studio compact${centered ? " centered" : ""}`}
        data-no-nav
        data-swipe-x
        style={{ "--cw": `${cardBox.w}px`, "--ch": `${cardBox.h}px` } as CSSProperties}
      >
        <div
          className={`cstrip${dragging ? " dragging" : ""}`}
          ref={strip}
          onPointerDown={onDeckPointerDown}
          onPointerMove={onDeckPointerMove}
          onPointerUp={onDeckPointerUp}
          onPointerCancel={onDeckPointerCancel}
          onWheel={onDeckWheel}
        >
          <div className="cdeck-stage">
            {st.themes.map((tItem, idx) => {
              const delta = deltas[idx];
              const prevDelta = prevDeltas[idx] ?? delta;
              const isWrapping = Math.abs(delta - prevDelta) > 1;
              const isActive = delta === 0;
              const isPeek = Math.abs(delta) === 1;
              const yPos = delta * stepOffset + (isActive || isPeek ? dragY * (isActive ? 0.9 : 0.72) : 0);
              const dragFrac = Math.min(1, Math.abs(dragY) / stepOffset);
              const itemScale = isActive
                ? 1 - dragFrac * 0.1
                : isPeek
                  ? 0.84 + (delta * dragY < 0 ? dragFrac * 0.1 : 0)
                  : 0.72;
              const opacity = isActive ? 1 : isPeek ? 0.78 : 0;
              const zIndex = isActive ? 3 : isPeek ? 2 : 1;

              return (
                <div
                  key={`${st.id}-${tItem.name}`}
                  className={`cdeck-item${isActive ? " is-active" : ""}${dragging || isWrapping ? " no-ease" : ""}`}
                  style={{
                    width: cardBox.w,
                    height: cardBox.h,
                    borderRadius: 14 * scale,
                    zIndex,
                    opacity,
                    pointerEvents: isActive || isPeek ? "auto" : "none",
                    transform: `translate3d(-50%, calc(-50% + ${yPos}px), 0) scale(${itemScale})`,
                  }}
                  onClick={(e) => {
                    if (justDraggedRef.current) return;
                    if (delta < 0) stepTheme(-1);
                    else if (delta > 0) stepTheme(1);
                    else {
                      const r = e.currentTarget.getBoundingClientRect();
                      setViewerOrigin({ cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width });
                      setViewerOpen(true);
                    }
                  }}
                >
                  <div
                    style={{
                      width: STORY_FORMAT.w,
                      height: STORY_FORMAT.h,
                      transform: `scale(${scale})`,
                      transformOrigin: "0 0",
                      position: "absolute",
                      left: 0,
                      top: 0,
                    }}
                  >
                    <ShareCard sub={sub} style={style} theme={idx} format={STORY_FORMAT} displayName={effectiveDisplayName} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <CardViewer open={viewerOpen} origin={viewerOrigin} w={STORY_FORMAT.w} h={STORY_FORMAT.h} onClose={() => setViewerOpen(false)}>
          <ShareCard sub={sub} style={style} theme={activeThemeIdx} format={STORY_FORMAT} displayName={effectiveDisplayName} />
        </CardViewer>

        {format.id !== "story" && (
          <div className="cv-export-stage" aria-hidden>
            <ShareCard
              ref={exportRef}
              sub={sub}
              style={style}
              theme={activeThemeIdx}
              format={format}
              displayName={effectiveDisplayName}
            />
          </div>
        )}

        {sheetMode && (
          <DownloadConsentSheet
            sub={sub}
            mode={sheetMode}
            formats={CARD_FORMATS}
            formatIdx={formatIdx}
            onSelectFormat={setFormatIdx}
            displayName={nameInput}
            hideName={hideName}
            onChangeName={handleNameChange}
            onToggleHideName={setHideName}
            onExecuteExport={sheetMode === "share" ? executeShare : executeSave}
            onDonated={handleDonated}
            onClose={() => setSheetMode(null)}
          />
        )}

        {savedImage && (
          <ImageSaveSheet
            image={savedImage}
            canShare={canShare}
            iab={iab}
            onClose={() => setSavedImage(null)}
          />
        )}

        <div className="rail" data-no-nav>
          <button
            className="rbtn"
            onClick={() => {
              setStyle((s) => (s + 1) % STYLES.length);
              setTheme(0);
            }}
            aria-label={`Card style: ${st.label}. Tap for next style`}
          >
            <span className="rico">{styleIcon}</span>
            <span className="rlab">{st.label}</span>
          </button>
          <button
            className="rbtn"
            onClick={() => stepTheme(1)}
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
        {toastNode}
      </div>
    );
  }

  return (
    <div className="studio" data-no-nav>
      <Fit w={format.w} h={format.h}>
        <ShareCard ref={ref} sub={sub} style={style} theme={activeThemeIdx} format={format} displayName={effectiveDisplayName} />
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
        <div className="seg" role="radiogroup" aria-label="Image aspect ratio">
          {CARD_FORMATS.map((f, i) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={i === formatIdx}
              className={i === formatIdx ? "on" : ""}
              onClick={() => setFormatIdx(i)}
            >
              {f.ratio}
            </button>
          ))}
        </div>
      </div>
      <div className="swatches" role="radiogroup" aria-label="Card colours">
        {st.themes.map((t, i) => (
          <button
            key={t.name}
            role="radio"
            aria-checked={i === activeThemeIdx}
            aria-label={t.name}
            title={t.name}
            className={i === activeThemeIdx ? "on" : ""}
            onClick={() => setTheme(i)}
            style={{ background: swatch(t) }}
          />
        ))}
        <span className="label tname">
          {th.name} · {format.outW}×{format.outH}
        </span>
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
      {toastNode}
      {sheetMode && (
        <DownloadConsentSheet
          sub={sub}
          mode={sheetMode}
          formats={CARD_FORMATS}
          formatIdx={formatIdx}
          onSelectFormat={setFormatIdx}
          displayName={nameInput}
          hideName={hideName}
          onChangeName={handleNameChange}
          onToggleHideName={setHideName}
          onExecuteExport={sheetMode === "share" ? executeShare : executeSave}
          onDonated={handleDonated}
          onClose={() => setSheetMode(null)}
        />
      )}
      {savedImage && (
        <ImageSaveSheet
          image={savedImage}
          canShare={canShare}
          iab={iab}
          onClose={() => setSavedImage(null)}
        />
      )}
    </div>
  );
}
