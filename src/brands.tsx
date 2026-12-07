import type { ReactNode } from "react";
import type { ChatbotId } from "./schema";

export type BrandTheme = {
  id: ChatbotId;
  name: string;
  wordmark: string;
  edition: string;
  introBgImg: string;
  introBgColor: string;
  gradient: string;
  accent: string;
  glow: string;
  Logo: ({ size }: { size?: number }) => ReactNode;
};

/** Clean original-inspired vector marks for each chatbot's intro emblem. */
const ChatGPTLogo = ({ size = 44 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.06 6.06 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.2 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.08ZM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5ZM3.6 18.3a4.47 4.47 0 0 1-.54-3.01l.14.09 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06l-4.84 2.79a4.5 4.5 0 0 1-6.13-1.65ZM2.34 7.9a4.48 4.48 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0L3.99 14a4.5 4.5 0 0 1-1.65-6.1Zm16.6 3.86-5.83-3.39 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.49 4.49 0 0 1-.68 8.1v-5.67a.79.79 0 0 0-.41-.67Zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86 6.29 11.7a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.8.8 0 0 0-.39.68l-.01 6.72Zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5v-3Z"
      fill="currentColor"
    />
  </svg>
);

const ClaudeLogo = ({ size = 44 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <g stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
      <line x1="12" y1="2.2" x2="12" y2="21.8" />
      <line x1="2.2" y1="12" x2="21.8" y2="12" />
      <line x1="5.1" y1="5.1" x2="18.9" y2="18.9" />
      <line x1="18.9" y1="5.1" x2="5.1" y2="18.9" />
      <line x1="8.2" y1="2.9" x2="15.8" y2="21.1" />
      <line x1="21.1" y1="8.2" x2="2.9" y2="15.8" />
    </g>
    <circle cx="12" cy="12" r="2.8" fill="currentColor" />
  </svg>
);

const GeminiLogo = ({ size = 44 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M12 1.5C12.3 7.4 16.6 11.7 22.5 12C16.6 12.3 12.3 16.6 12 22.5C11.7 16.6 7.4 12.3 1.5 12C7.4 11.7 11.7 7.4 12 1.5Z"
      fill="currentColor"
    />
  </svg>
);

const DeepSeekLogo = ({ size = 44 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M21.2 9.4c-.6-1.4-2-2.1-3.3-1.4-.9.5-1.4 1.4-1.6 2.3-1.6-2.5-4.7-4.1-8.2-3.5-3.4.6-5.8 3.6-5.6 7.1.2 3.7 3.5 6.4 7.7 6.4 4.3 0 7.7-2.6 8.8-6.4.4-1.3.7-2.6 1.5-3.3.5-.4.9-.8.7-1.2Z"
      fill="currentColor"
    />
    <circle cx="8.6" cy="12.6" r="1.35" fill="#05070B" />
    <path d="M5.5 7.4C7 5.2 9.4 4.1 12.2 4.3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

const PerplexityLogo = ({ size = 44 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2.5v19" />
      <path d="M5.5 5.5v13l6.5-5.5 6.5 5.5v-13L12 11 5.5 5.5Z" />
      <path d="M3 11.5h18" />
    </g>
  </svg>
);

const CopilotLogo = ({ size = 44 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M7.5 6.2c2.2 0 3.7 1.4 4.5 3.6.8-2.2 2.3-3.6 4.5-3.6 2.9 0 5 2.4 5 5.8s-2.1 5.8-5 5.8c-2.2 0-3.7-1.4-4.5-3.6-.8 2.2-2.3 3.6-4.5 3.6-2.9 0-5-2.4-5-5.8s2.1-5.8 5-5.8Z"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="8.2" cy="12" r="1.6" fill="currentColor" />
    <circle cx="15.8" cy="12" r="1.6" fill="currentColor" />
  </svg>
);

const GrokLogo = ({ size = 44 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="2.3" />
    <path d="M4.2 19.8 19.8 4.2" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" />
    <circle cx="16.4" cy="16.4" r="1.7" fill="currentColor" />
  </svg>
);

const OtherAiLogo = ({ size = 44 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" stroke="currentColor" strokeWidth="2.2" />
    <path
      d="M12 7.2c.25 2.6 2.2 4.55 4.8 4.8-2.6.25-4.55 2.2-4.8 4.8-.25-2.6-2.2-4.55-4.8-4.8 2.6-.25 4.55-2.2 4.8-4.8Z"
      fill="currentColor"
    />
  </svg>
);

export const BRAND_THEMES: Record<ChatbotId, BrandTheme> = {
  chatgpt: {
    id: "chatgpt",
    name: "ChatGPT",
    wordmark: "CHATGPT",
    edition: "The ChatGPT Edition",
    introBgImg: "intro/chatgpt.webp",
    introBgColor: "#050807",
    gradient: "linear-gradient(100deg, #10A37F, #5EFCE8 78%)",
    accent: "#38E8BA",
    glow: "rgba(16, 163, 127, 0.42)",
    Logo: ChatGPTLogo,
  },
  claude: {
    id: "claude",
    name: "Claude",
    wordmark: "CLAUDE",
    edition: "The Claude Edition",
    introBgImg: "intro/claude.webp",
    introBgColor: "#080605",
    gradient: "linear-gradient(100deg, #E07A5F, #F7CE9E 78%)",
    accent: "#F2B880",
    glow: "rgba(217, 119, 87, 0.44)",
    Logo: ClaudeLogo,
  },
  gemini: {
    id: "gemini",
    name: "Gemini",
    wordmark: "GEMINI",
    edition: "The Gemini Edition",
    introBgImg: "intro/gemini.webp",
    introBgColor: "#05060A",
    gradient: "linear-gradient(100deg, #5BA4FF, #B88CFF 55%, #F28BA8 95%)",
    accent: "#8AB8FF",
    glow: "rgba(66, 133, 244, 0.45)",
    Logo: GeminiLogo,
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    wordmark: "DEEPSEEK",
    edition: "The DeepSeek Edition",
    introBgImg: "intro/deepseek.webp",
    introBgColor: "#05070B",
    gradient: "linear-gradient(100deg, #4D8DFF, #5EE7FF 78%)",
    accent: "#5EE7FF",
    glow: "rgba(37, 99, 235, 0.45)",
    Logo: DeepSeekLogo,
  },
  perplexity: {
    id: "perplexity",
    name: "Perplexity",
    wordmark: "PERPLEXITY",
    edition: "The Perplexity Edition",
    introBgImg: "intro/perplexity.webp",
    introBgColor: "#05090B",
    gradient: "linear-gradient(100deg, #22D3EE, #A5F3FC 78%)",
    accent: "#5CE6F5",
    glow: "rgba(31, 184, 205, 0.44)",
    Logo: PerplexityLogo,
  },
  copilot: {
    id: "copilot",
    name: "Copilot",
    wordmark: "COPILOT",
    edition: "The Copilot Edition",
    introBgImg: "intro/copilot.webp",
    introBgColor: "#06070B",
    gradient: "linear-gradient(100deg, #4F9BFF, #FF7B9C 78%)",
    accent: "#7BB5FF",
    glow: "rgba(46, 124, 246, 0.44)",
    Logo: CopilotLogo,
  },
  grok: {
    id: "grok",
    name: "Grok",
    wordmark: "GROK",
    edition: "The Grok Edition",
    introBgImg: "intro/grok.webp",
    introBgColor: "#050506",
    gradient: "linear-gradient(100deg, #F4F5F7, #F5B041 78%)",
    accent: "#F5B041",
    glow: "rgba(245, 158, 11, 0.36)",
    Logo: GrokLogo,
  },
  other: {
    id: "other",
    name: "Your AI",
    wordmark: "AI WRAPPED",
    edition: "The Unfiltered Edition",
    introBgImg: "intro/other.webp",
    introBgColor: "#060607",
    gradient: "linear-gradient(100deg, #FF3B30, #FF9F43 72%)",
    accent: "#FF7B47",
    glow: "rgba(228, 28, 34, 0.44)",
    Logo: OtherAiLogo,
  },
};

export const getBrandTheme = (id: ChatbotId): BrandTheme => BRAND_THEMES[id] ?? BRAND_THEMES.other;
