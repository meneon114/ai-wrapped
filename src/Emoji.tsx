import { useEffect, useMemo, useState, type CSSProperties } from "react";

const FLUENT_3D_BASE = "https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@1.1.0/assets";
const DEFAULT_FALLBACK_HEX = "2728"; // sparkles
const SKIN_TONES = new Set(["1f3fb", "1f3fc", "1f3fd", "1f3fe", "1f3ff"]);

const OFFLINE_SPARKLE_SVG =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><path d="M32 6L38.2 25.8L58 32L38.2 38.2L32 58L25.8 38.2L6 32L25.8 25.8L32 6Z" fill="#FFD84D" stroke="#0B0B0B" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="14" r="4" fill="#D4FF3F" stroke="#0B0B0B" stroke-width="2.2"/></svg>`,
  );

const RESOLVED_DATA_CACHE = new Map<string, string>();
const RESOLVED_URL_CACHE = new Map<string, string>();

function extractFirstEmoji(raw?: string | null): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  try {
    if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
      const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
      for (const { segment } of seg.segment(s)) {
        if (/\p{Extended_Pictographic}/u.test(segment)) return segment;
      }
    }
  } catch {
    // Fallback below for runtimes without Intl.Segmenter
  }
  const m = s.match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*/u);
  return m ? m[0] : "";
}

function toHexParts(grapheme: string): string[] {
  const parts: string[] = [];
  for (const ch of Array.from(grapheme)) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined) parts.push(cp.toString(16).toLowerCase());
  }
  return parts;
}

function buildCandidates(raw?: string | null): string[] {
  const g = extractFirstEmoji(raw);
  const hexes: string[] = [];
  const pushHex = (h: string) => {
    if (h && !hexes.includes(h)) hexes.push(h);
  };

  if (g) {
    const cps = toHexParts(g);
    if (cps.length > 0) {
      const exact = cps.join("-");
      const noFe0f = cps.filter((c) => c !== "fe0f");
      pushHex(exact);

      if (cps.includes("fe0f")) {
        pushHex(noFe0f.join("-"));
      } else {
        pushHex(`${exact}-fe0f`);
      }

      const noSkin = cps.filter((c) => !SKIN_TONES.has(c));
      if (noSkin.length !== cps.length && noSkin.length > 0) {
        pushHex(noSkin.join("-"));
        const noSkinNoFe0f = noSkin.filter((c) => c !== "fe0f");
        pushHex(noSkinNoFe0f.join("-"));
        if (!noSkin.includes("fe0f")) pushHex(`${noSkin.join("-")}-fe0f`);
      }

      const zwjIdx = cps.indexOf("200d");
      if (zwjIdx > 0) {
        const base = cps.slice(0, zwjIdx).filter((c) => !SKIN_TONES.has(c));
        if (base.length > 0) {
          pushHex(base.join("-"));
          const baseClean = base.filter((c) => c !== "fe0f").join("-");
          pushHex(baseClean);
          pushHex(`${baseClean}-fe0f`);
        }
      }
    }
  }

  pushHex(DEFAULT_FALLBACK_HEX);
  return [...hexes.map((h) => `${FLUENT_3D_BASE}/${h}.webp`), OFFLINE_SPARKLE_SVG];
}

function imgToPngDataUrl(img: HTMLImageElement): string | null {
  try {
    const w = img.naturalWidth || 128;
    const h = img.naturalHeight || 128;
    if (!w || !h) return null;
    const size = Math.min(128, Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export function waitForImages(root: HTMLElement, timeoutMs = 2500): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  if (imgs.length === 0) return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    Promise.all(
      imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) {
          return img.decode?.().catch(() => {}) ?? Promise.resolve();
        }
        return new Promise<void>((res) => {
          const onEnd = () => {
            img.removeEventListener("load", onEnd);
            img.removeEventListener("error", onEnd);
            res();
          };
          img.addEventListener("load", onEnd, { once: true });
          img.addEventListener("error", onEnd, { once: true });
        });
      }),
    ).finally(() => {
      window.clearTimeout(timer);
      finish();
    });
  });
}

export function EmojiImg({
  emoji,
  size = 28,
  className = "",
  style,
  label,
}: {
  emoji?: string | null;
  size?: number | string;
  className?: string;
  style?: CSSProperties;
  label?: string;
}) {
  const key = (emoji ?? "").trim() || DEFAULT_FALLBACK_HEX;
  const candidates = useMemo(() => buildCandidates(emoji), [emoji]);
  const [step, setStep] = useState(0);
  const [dataSrc, setDataSrc] = useState<string | null>(() => RESOLVED_DATA_CACHE.get(key) ?? null);

  useEffect(() => {
    const cached = RESOLVED_DATA_CACHE.get(key) ?? null;
    setDataSrc(cached);
    if (!cached) {
      const cachedUrl = RESOLVED_URL_CACHE.get(key);
      const cachedIdx = cachedUrl ? candidates.indexOf(cachedUrl) : -1;
      setStep(cachedIdx >= 0 ? cachedIdx : 0);
    }
  }, [key, candidates]);

  const activeUrl = dataSrc ?? candidates[Math.min(step, candidates.length - 1)];
  const dim = typeof size === "number" ? `${size}px` : size;

  return (
    <img
      src={activeUrl}
      alt={label ?? ""}
      aria-hidden={!label}
      className={`emoji-img${className ? ` ${className}` : ""}`}
      crossOrigin={activeUrl.startsWith("data:") ? undefined : "anonymous"}
      decoding="async"
      draggable={false}
      style={{ width: dim, height: dim, ...style }}
      onLoad={(e) => {
        if (activeUrl.startsWith("data:")) return;
        RESOLVED_URL_CACHE.set(key, activeUrl);
        const png = imgToPngDataUrl(e.currentTarget);
        if (png) {
          RESOLVED_DATA_CACHE.set(key, png);
          setDataSrc(png);
        }
      }}
      onError={() => {
        if (dataSrc) {
          RESOLVED_DATA_CACHE.delete(key);
          setDataSrc(null);
          setStep(0);
          return;
        }
        if (step < candidates.length - 1) {
          setStep((s) => s + 1);
        }
      }}
    />
  );
}
