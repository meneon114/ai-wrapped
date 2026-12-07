export const CURRENT_YEAR = 2026;
export const SCHEMA_VERSION = "2.2";

export type ChatbotId = "chatgpt" | "claude" | "gemini" | "other";
export type PlanTier = "free" | "paid" | "team_enterprise" | "unknown";
export type Coverage = "full_year" | "most_of_year" | "recent_months" | "memory_only" | "almost_none";
export type Cadence = "multiple_daily" | "daily" | "few_times_week" | "weekly" | "occasional" | "unknown";
export type SessionDepth = "quick_lookup" | "back_and_forth" | "deep_dive" | "marathon" | "unknown";
export type PeakTime = "early_morning" | "morning" | "afternoon" | "evening" | "late_night" | "chaotic_2am" | "unknown";
export type SwearingLevel = "none" | "mild" | "spicy" | "sailor" | "unknown";
export type PleaseFreq = "never" | "rare" | "sometimes" | "often" | "always" | "unknown";
export type SimpleFreq = "never" | "rarely" | "sometimes" | "often" | "unknown";
export type ReceiptTag = "favorite" | "funniest" | "smartest" | "desperate" | "late_night";

export type TopicItem = {
  name: string;
  role: string;
  share_pct: number;
};

export type RomanEmpire = {
  topic: string;
  why: string;
};

export type RobotUprising = {
  survival_pct: number;
  verdict: string;
};

export type RepeatedPrompt = {
  prompt: string;
  frequency: string;
  reply: string;
};

export type LeakReport = {
  cringe_score: number;
  hardest_to_explain: string;
  makes_you_look_smart: string;
};

export type DayVsNight = {
  daytime: string;
  midnight: string;
};

export type PromptReceipt = {
  tag: ReceiptTag;
  label: string;
  prompt: string;
  reply: string;
  month: string;
};

export type ExchangeTurn = {
  who: "user" | "ai";
  text: string;
};

export type WrappedAward = {
  title: string;
  stat: string;
  receipt: string;
};

export type ResearchSignals = {
  primary_use_case:
    | "coding_tech"
    | "studying_learning"
    | "work_productivity"
    | "writing_editing"
    | "life_advice"
    | "creative_fun"
    | "curiosity"
    | "unknown";
  dependency_style: "delegates" | "mixed" | "collaborates" | "lookup" | "unknown";
  pushback_level: "blind_trust" | "occasional" | "frequent" | "challenger" | "unknown";
  prompt_style: "one_liner" | "casual" | "structured" | "iterative" | "mixed" | "unknown";
  primary_language: string;
  secondary_languages: string[];
  code_switching: "never" | "rare" | "sometimes" | "often" | "unknown";
  life_stage: "student" | "early_career" | "pro" | "builder" | "researcher" | "general" | "unknown";
  domain: "tech" | "stem" | "business" | "creative" | "health_life" | "humanities" | "general" | "unknown";
  ai_literacy: "beginner" | "everyday" | "power_user" | "builder" | "unknown";
};

export type WrappedPayload = {
  schema_version: string;
  year: number;
  meta: {
    chatbot_id: ChatbotId;
    chatbot_name: string | null;
    plan_tier: PlanTier;
    plan_note: string | null;
    model_note: string | null;
    history_access: boolean;
    coverage: Coverage;
    earliest_month_seen: number | null;
    latest_month_seen: number | null;
  };
  usage: {
    recent_chats_seen: number | null;
    recent_window_days: number | null;
    avg_user_prompts_per_chat: number | null;
    cadence: Cadence;
    session_depth: SessionDepth;
    peak_time: PeakTime;
    monthly_intensity: number[];
    busiest_month: number | null;
    busiest_reason: string;
  };
  topics: {
    top_topics: TopicItem[];
    roman_empire: RomanEmpire | null;
    graveyard: string[];
    things_you_built_or_chased: string[];
    weirdest_rabbit_hole: string;
    eras: {
      q1: string;
      q2: string;
      q3_q4: string;
    };
  };
  manners: {
    swearing_detected: boolean;
    swearing_level: SwearingLevel;
    observed_swear_hits: number;
    top_swear_word: string | null;
    pet_peeves: string[];
    red_flags: string[];
    green_flags: string[];
    toxic_loop: string[];
    talking_habits: string[];
    politeness_score: number | null;
    says_please_thanks: PleaseFreq;
    apologized_to_ai: SimpleFreq;
    pushed_back: SimpleFreq;
    robot_uprising: RobotUprising | null;
  };
  repeated_prompts: RepeatedPrompt[];
  out_of_context: string[];
  leak_report: LeakReport | null;
  day_vs_night: DayVsNight | null;
  classic_exchange: ExchangeTurn[];
  receipts: PromptReceipt[];
  identity: {
    persona: string;
    emoji: string;
    roast: string;
    dynamic: string;
    contrast: { smartest: string; wildest: string } | null;
    awards: WrappedAward[];
  };
  research: ResearchSignals;
};

export type SubmissionRecord = {
  id: string;
  submitted_at: string;
  detected_chatbot: ChatbotId;
  plan_tier: PlanTier;
  data: WrappedPayload;
};

export type MonthlyBar = {
  value: number;
  projected: boolean;
};

export type CalibratedStats = {
  hasMetrics: boolean;
  estChats: number | null;
  estPrompts: number | null;
  estHours: number | null;
  estActiveDays: number | null;
  estSwears: number | null;
  canClaimZeroSwears: boolean;
  isRough: boolean;
  isProjected: boolean;
  projectionNote: string;
  spanCalendarDays: number;
  effectiveCadence: Cadence;
  monthlyBars: MonthlyBar[];
  hasProjectedMonths: boolean;
  robotUprising: RobotUprising;
};

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const PLAN_LABELS: Record<PlanTier, string> = {
  free: "Free",
  paid: "Paid",
  team_enterprise: "Team / Pro",
  unknown: "",
};

export const CADENCE_LABEL: Record<Cadence, string> = {
  multiple_daily: "Multiple times a day",
  daily: "Almost daily",
  few_times_week: "A few times a week",
  weekly: "Weekly check-ins",
  occasional: "Occasional drop-ins",
  unknown: "At your own pace",
};

export const DEPTH_LABEL: Record<SessionDepth, string> = {
  quick_lookup: "Quick lookups",
  back_and_forth: "Back-and-forth chats",
  deep_dive: "Deep-dive sessions",
  marathon: "Long marathons",
  unknown: "Mixed sessions",
};

export const PEAK_TIME_LABEL: Record<PeakTime, string> = {
  early_morning: "Early morning",
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  late_night: "Late night",
  chaotic_2am: "2 AM",
  unknown: "",
};

export const COVERAGE_LABEL: Record<Coverage, string> = {
  full_year: "Full year visible",
  most_of_year: "Most of 2026 visible",
  recent_months: "Recent months visible",
  memory_only: "Memory snapshot",
  almost_none: "Limited history",
};

export const SWEAR_LEVEL_LABEL: Record<SwearingLevel, string> = {
  none: "Zero swears",
  mild: "Mildly salty",
  spicy: "Spicy",
  sailor: "Sailor mouth",
  unknown: "",
};

export const RECEIPT_TAG_LABEL: Record<ReceiptTag, string> = {
  favorite: "Favorite prompt",
  funniest: "Funniest moment",
  smartest: "Sharpest ask",
  desperate: "Most desperate",
  late_night: "Late-night question",
};

export const LITERACY_LABEL: Record<ResearchSignals["ai_literacy"], string> = {
  beginner: "Getting started",
  everyday: "Everyday user",
  power_user: "Power user",
  builder: "Builder / Dev",
  unknown: "",
};

export const PROMPT_STYLE_LABEL: Record<ResearchSignals["prompt_style"], string> = {
  one_liner: "Short one-liners",
  casual: "Casual chat",
  structured: "Detailed specs",
  iterative: "Iterative builder",
  mixed: "Mixed style",
  unknown: "",
};

export const PUSHBACK_LABEL: Record<ResearchSignals["pushback_level"], string> = {
  blind_trust: "High trust",
  occasional: "Light fact-check",
  frequent: "Fact-checker",
  challenger: "Tough critic",
  unknown: "",
};

export const DEPENDENCY_LABEL: Record<ResearchSignals["dependency_style"], string> = {
  delegates: "Delegates full drafts",
  mixed: "Mixes asking & learning",
  collaborates: "Thinks out loud together",
  lookup: "Fast reference lookups",
  unknown: "",
};

export const fmt = (n: number) => n.toLocaleString("en-US");

export const titleize = (s: string) =>
  s
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const isKnown = (v: string | null | undefined): v is string => !!v && v !== "unknown";

export function chatbotLabel(id: ChatbotId, rawName?: string | null): string {
  if (id === "chatgpt") return "ChatGPT";
  if (id === "claude") return "Claude";
  if (id === "gemini") return "Gemini";
  if (rawName && rawName.trim()) return rawName.trim();
  return "Your AI";
}

export function planShortLabel(tier: PlanTier, note?: string | null): string {
  if (note && note.trim()) return note.trim();
  return PLAN_LABELS[tier] || "";
}

export function isRealEra(text: string | null | undefined): boolean {
  if (!text) return false;
  const s = text.trim().toLowerCase();
  if (s.length < 3) return false;
  return !/(insufficient|no historical|no visible|no data|no evidence|not available|not enough|unknown|n\/a|none visible|unavailable|could not|no chats)/.test(
    s,
  );
}

export function activeMonthsCount(d: WrappedPayload): number {
  const fromBars = d.usage.monthly_intensity.filter((x) => x > 0).length;
  if (fromBars > 0) return fromBars;
  if (d.meta.earliest_month_seen && d.meta.latest_month_seen && d.meta.latest_month_seen >= d.meta.earliest_month_seen) {
    return d.meta.latest_month_seen - d.meta.earliest_month_seen + 1;
  }
  return 0;
}

export function activeSpanLabel(d: WrappedPayload): string {
  const e = d.meta.earliest_month_seen;
  const l = d.meta.latest_month_seen;
  if (e && l && e !== l) return `${MONTHS[e - 1]} to ${MONTHS[l - 1]} ${d.year}`;
  if (e) return `${MONTHS[e - 1]} ${d.year}`;
  return `${d.year}`;
}

export function languagesList(d: WrappedPayload): string[] {
  const out: string[] = [];
  if (d.research.primary_language && d.research.primary_language.toLowerCase() !== "unknown") {
    out.push(d.research.primary_language);
  }
  for (const s of d.research.secondary_languages) {
    if (s && !out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
  }
  return out;
}

export type CardMetric = { big: string; label: string; sub?: string };

export function pickTopCardMetrics(d: WrappedPayload, stats: CalibratedStats): CardMetric[] {
  const out: CardMetric[] = [];
  const topTopic = d.topics.top_topics[0];

  if (stats.hasMetrics && stats.estHours !== null) {
    out.push({
      big: `~${fmt(stats.estHours)}h`,
      label: `spent in ${d.year}`,
      sub: stats.estActiveDays ? `~${fmt(stats.estActiveDays)} active days` : activeSpanLabel(d),
    });
  }

  if (stats.hasMetrics && stats.estPrompts !== null) {
    out.push({
      big: `~${fmt(stats.estPrompts)}`,
      label: "prompts sent",
      sub: stats.estChats ? `across ~${fmt(stats.estChats)} chats` : CADENCE_LABEL[stats.effectiveCadence],
    });
  }

  if (stats.estSwears !== null && stats.estSwears > 0) {
    out.push({
      big: `~${fmt(stats.estSwears)}`,
      label: "swears logged",
      sub: d.manners.top_swear_word ? `go-to: "${d.manners.top_swear_word}"` : SWEAR_LEVEL_LABEL[d.manners.swearing_level],
    });
  } else if (d.manners.politeness_score !== null) {
    out.push({
      big: `${d.manners.politeness_score}%`,
      label: "politeness",
      sub: stats.estSwears === 0 ? "0 swears found" : "overall tone",
    });
  }

  if (out.length < 3 && topTopic) {
    out.push({
      big: `${topTopic.share_pct}%`,
      label: topTopic.name.toLowerCase(),
      sub: "#1 topic",
    });
  }

  if (out.length < 3 && d.usage.busiest_month) {
    out.push({
      big: MONTHS[d.usage.busiest_month - 1].toUpperCase(),
      label: "peak month",
      sub: MONTHS_LONG[d.usage.busiest_month - 1],
    });
  }

  return out.slice(0, 3);
}
