import { useId, type ReactNode } from "react";
import type { ChatbotId } from "./schema";

export type BrandTheme = {
  id: ChatbotId;
  name: string;
  wordmark: string;
  edition: string;
  introBgColor: string;
  gradient: string;
  accent: string;
  glow: string;
  Logo: ({ size, monochrome }: { size?: number; monochrome?: boolean }) => ReactNode;
  IntroBackdrop: () => ReactNode;
};

/* ---------- WCAG contrast helper for Story & Card ---------- */

function linearize(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function fgFor(hex: string, ink = "#0B0B0B", paper = "#F6F4EE"): string {
  const h = hex.replace("#", "").trim();
  if (h.length !== 6) return paper;
  const lum = (code: string) => {
    const x = code.replace("#", "");
    return (
      0.2126 * linearize(parseInt(x.slice(0, 2), 16)) +
      0.7152 * linearize(parseInt(x.slice(2, 4), 16)) +
      0.0722 * linearize(parseInt(x.slice(4, 6), 16))
    );
  };
  const bgL = lum(h);
  const inkL = lum(ink);
  const paperL = lum(paper);
  const crInk = (Math.max(bgL, inkL) + 0.05) / (Math.min(bgL, inkL) + 0.05);
  const crPaper = (Math.max(bgL, paperL) + 0.05) / (Math.min(bgL, paperL) + 0.05);
  return crInk >= crPaper ? ink : paper;
}

/* ---------- Authentic vector logos (ChatGPT, Claude, Gemini) ---------- */

const ChatGPTLogo = ({ size = 44 }: { size?: number; monochrome?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.06 6.06 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.2 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.08ZM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5ZM3.6 18.3a4.47 4.47 0 0 1-.54-3.01l.14.09 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06l-4.84 2.79a4.5 4.5 0 0 1-6.13-1.65ZM2.34 7.9a4.48 4.48 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0L3.99 14a4.5 4.5 0 0 1-1.65-6.1Zm16.6 3.86-5.83-3.39 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.49 4.49 0 0 1-.68 8.1v-5.67a.79.79 0 0 0-.41-.67Zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86 6.29 11.7a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.8.8 0 0 0-.39.68l-.01 6.72Zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5v-3Z"
      fill="currentColor"
    />
  </svg>
);

const ClaudeLogo = ({ size = 44, monochrome }: { size?: number; monochrome?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M4.71 15.95L9.43 13.3l.08-.23-.08-.13h-.23l-.79-.05-2.69-.07-2.33-.1-2.26-.12-.57-.12-.53-.7.05-.35.48-.32.68.06 1.51.1 2.27.16 1.64.1 2.44.25h.39l.05-.16-.13-.1-.1-.1-2.37-1.6-2.57-1.7-1.35-.98-.73-.5-.37-.46-.16-1.01.66-.73.89.06.23.06.9.7 1.93 1.5 2.52 1.85.37.31.15-.1.02-.08-.17-.28-1.37-2.48-1.46-2.52-.65-1.05-.17-.63c-.06-.26-.1-.48-.1-.74l.76-1.03.42-.14 1.01.14.43.37.63 1.44 1.02 2.27 1.58 3.09.47.92.25.85.09.26h.16v-.15l.13-1.75.24-2.16.24-2.77.08-.79.39-.94.77-.51.6.29.49.71-.07.45-.29 1.9-.57 2.98-.37 1.99h.22l.25-.25 1.01-1.34 1.7-2.12.75-.84.88-.93.56-.44h1.06l.78 1.16-.35 1.2-1.09 1.38-.9 1.17-1.3 1.75-.81 1.39.07.11.2-.02 2.93-.62 1.58-.29 1.89-.32.85.4.1.4-.34.83-2.01.49-2.36.47-3.51.83-.04.03.05.06 1.58.15.68.04h1.66l3.08.23.81.53.48.65-.08.5-1.24.63-1.67-.4-3.9-.93-1.34-.33h-.18v.11l1.11 1.09 2.04 1.84 2.56 2.38.13.59-.33.46-.34-.05-2.25-1.69-.87-.76-1.97-1.65h-.13v.17l.45.66 2.39 3.6.13 1.1-.17.36-.62.22-.68-.13-1.4-1.97-1.45-2.22-1.17-1.99-.14.08-.69 7.45-.32.38-.75.29-.62-.48-.33-.76.33-1.52.4-1.96.32-1.56.29-1.94.17-.64-.01-.04-.14.02-1.41 1.94-2.15 2.9-1.7 1.82-.41.16-.71-.36.07-.65.39-.58 2.36-3 1.42-1.86.92-1.08-.01-.15h-.05l-6.27 4.07-1.12.14-.48-.45.06-.74.23-.24 1.89-1.3-.01.01Z"
      fill={monochrome ? "currentColor" : "#D97757"}
    />
  </svg>
);

const GeminiLogo = ({ size = 44, monochrome }: { size?: number; monochrome?: boolean }) => {
  const gradId = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      {!monochrome && (
        <defs>
          <linearGradient id={gradId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4285F4" />
            <stop offset="50%" stopColor="#9B72CB" />
            <stop offset="100%" stopColor="#EA4335" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M12 1.2C12.35 7.2 16.8 11.65 22.8 12C16.8 12.35 12.35 16.8 12 22.8C11.65 16.8 7.2 12.35 1.2 12C7.2 11.65 11.65 7.2 12 1.2Z"
        fill={monochrome ? "currentColor" : `url(#${gradId})`}
      />
    </svg>
  );
};

const OtherAiLogo = ({ size = 44 }: { size?: number; monochrome?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" stroke="currentColor" strokeWidth="2.2" />
    <path
      d="M12 7.2c.25 2.6 2.2 4.55 4.8 4.8-2.6.25-4.55 2.2-4.8 4.8-.25-2.6-2.2-4.55-4.8-4.8 2.6-.25 4.55-2.2 4.8-4.8Z"
      fill="currentColor"
    />
  </svg>
);

/* ---------- Logo-inspired Slide 01 intro backdrops ---------- */

function ChatGPTIntroBackdrop() {
  const gA = useId();
  const gB = useId();
  return (
    <svg className="ibg-svg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <radialGradient id={gA} cx="78%" cy="22%" r="60%">
          <stop offset="0%" stopColor="#10A37F" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#060A09" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={gB} cx="20%" cy="82%" r="58%">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#060A09" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="844" fill="#060A09" />
      <rect width="390" height="844" fill={`url(#${gA})`} />
      <rect width="390" height="844" fill={`url(#${gB})`} />
      <g transform="translate(268 560) rotate(14)" stroke="#34D399" strokeOpacity="0.18" strokeWidth="2" fill="none">
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <g key={deg} transform={`rotate(${deg})`}>
            <rect x="-52" y="-175" width="104" height="196" rx="52" />
          </g>
        ))}
        <polygon points="0,-54 47,-27 47,27 0,54 -47,27 -47,-27" stroke="#10A37F" strokeOpacity="0.38" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

function ClaudeIntroBackdrop() {
  const glowA = useId();
  const glowB = useId();
  const rayAngles = [0, 28, 57, 89, 118, 151, 182, 211, 242, 271, 303, 332];
  return (
    <svg className="ibg-svg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <radialGradient id={glowA} cx="76%" cy="68%" r="64%">
          <stop offset="0%" stopColor="#D97757" stopOpacity="0.52" />
          <stop offset="65%" stopColor="#9E3F22" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0D0907" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={glowB} cx="16%" cy="18%" r="48%">
          <stop offset="0%" stopColor="#FAF9F5" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#0D0907" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="844" fill="#0D0907" />
      <rect width="390" height="844" fill={`url(#${glowA})`} />
      <rect width="390" height="844" fill={`url(#${glowB})`} />
      <g transform="translate(292 610)">
        {rayAngles.map((deg, idx) => {
          const len = idx % 2 === 0 ? 320 : 250;
          const w = idx % 3 === 0 ? 18 : 11;
          return (
            <path
              key={deg}
              d={`M ${-w * 0.35} 0 L ${-w * 0.55} ${-len} Q 0 ${-len - 12} ${w * 0.55} ${-len} L ${w * 0.35} 0 Z`}
              transform={`rotate(${deg})`}
              fill="#D97757"
              fillOpacity={idx % 2 === 0 ? 0.22 : 0.13}
            />
          );
        })}
        <circle cx="0" cy="0" r="34" fill="#D97757" fillOpacity="0.3" />
      </g>
    </svg>
  );
}

function GeminiIntroBackdrop() {
  const gBlue = useId();
  const gCoral = useId();
  const gGold = useId();
  return (
    <svg className="ibg-svg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <radialGradient id={gBlue} cx="76%" cy="24%" r="60%">
          <stop offset="0%" stopColor="#4285F4" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#060914" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={gCoral} cx="20%" cy="76%" r="58%">
          <stop offset="0%" stopColor="#9B72CB" stopOpacity="0.38" />
          <stop offset="60%" stopColor="#EA4335" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#060914" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={gGold} cx="84%" cy="84%" r="44%">
          <stop offset="0%" stopColor="#FBBC05" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#060914" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="844" fill="#060914" />
      <rect width="390" height="844" fill={`url(#${gBlue})`} />
      <rect width="390" height="844" fill={`url(#${gCoral})`} />
      <rect width="390" height="844" fill={`url(#${gGold})`} />
      <g transform="translate(274 580)">
        <path
          d="M0 -210 C8 -88 88 -8 210 0 C88 8 8 88 0 210 C-8 88 -88 8 -210 0 C-88 -8 -8 -88 0 -210 Z"
          fill="#4285F4"
          fillOpacity="0.2"
          stroke="#8AB4F8"
          strokeOpacity="0.32"
          strokeWidth="1.5"
        />
        <path
          d="M0 -116 C5 -48 48 -5 116 0 C48 5 5 48 0 116 C-5 48 -48 5 -116 0 C-48 -5 -5 -48 0 -116 Z"
          fill="#9B72CB"
          fillOpacity="0.24"
        />
      </g>
      <path
        transform="translate(88 640)"
        d="M0 -54 C2 -22 22 -2 54 0 C22 2 2 22 0 54 C-2 22 -22 2 -54 0 C-22 -2 -2 -22 0 -54 Z"
        fill="#FBBC05"
        fillOpacity="0.26"
      />
    </svg>
  );
}

function OtherIntroBackdrop() {
  const g1 = useId();
  return (
    <svg className="ibg-svg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <radialGradient id={g1} cx="78%" cy="28%" r="60%">
          <stop offset="0%" stopColor="#E41C22" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#060607" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="844" fill="#060607" />
      <rect width="390" height="844" fill={`url(#${g1})`} />
    </svg>
  );
}

export const BRAND_THEMES: Record<ChatbotId, BrandTheme> = {
  chatgpt: {
    id: "chatgpt",
    name: "ChatGPT",
    wordmark: "CHATGPT",
    edition: "The ChatGPT Edition",
    introBgColor: "#060A09",
    gradient: "linear-gradient(100deg, #10A37F, #5EFCE8 80%)",
    accent: "#34D399",
    glow: "rgba(16, 163, 127, 0.42)",
    Logo: ChatGPTLogo,
    IntroBackdrop: ChatGPTIntroBackdrop,
  },
  claude: {
    id: "claude",
    name: "Claude",
    wordmark: "CLAUDE",
    edition: "The Claude Edition",
    introBgColor: "#0D0907",
    gradient: "linear-gradient(100deg, #D97757, #F5C7A9 82%)",
    accent: "#D97757",
    glow: "rgba(217, 119, 87, 0.44)",
    Logo: ClaudeLogo,
    IntroBackdrop: ClaudeIntroBackdrop,
  },
  gemini: {
    id: "gemini",
    name: "Gemini",
    wordmark: "GEMINI",
    edition: "The Gemini Edition",
    introBgColor: "#060914",
    gradient: "linear-gradient(100deg, #4285F4, #B48CFF 50%, #EA4335 92%)",
    accent: "#8AB4F8",
    glow: "rgba(66, 133, 244, 0.45)",
    Logo: GeminiLogo,
    IntroBackdrop: GeminiIntroBackdrop,
  },
  other: {
    id: "other",
    name: "Your AI",
    wordmark: "AI WRAPPED",
    edition: "The 2026 Edition",
    introBgColor: "#060607",
    gradient: "linear-gradient(100deg, #FF3B30, #FF9F43 72%)",
    accent: "#FF7B47",
    glow: "rgba(228, 28, 34, 0.44)",
    Logo: OtherAiLogo,
    IntroBackdrop: OtherIntroBackdrop,
  },
};

export const getBrandTheme = (id: ChatbotId): BrandTheme => BRAND_THEMES[id] ?? BRAND_THEMES.other;
