export const CURRENT_YEAR = 2026;
export const SCHEMA_VERSION = "3.0";
export const PROMPT_VERSION = "2026.3";

export type ChatbotId = "chatgpt" | "claude" | "gemini" | "other";
export type PlanTier = "free" | "paid" | "team_enterprise" | "unknown";
export type Coverage = "full_year" | "most_of_year" | "recent_months" | "memory_only" | "almost_none";
export type RetrievalMethod =
  | "full_search_tools"
  | "partial_search"
  | "saved_memory_only"
  | "current_context_only"
  | "unknown";
export type ModelFamily =
  | "gpt_4o"
  | "gpt_4_1"
  | "gpt_5"
  | "o_series"
  | "claude_sonnet"
  | "claude_opus"
  | "claude_haiku"
  | "gemini_pro"
  | "gemini_flash"
  | "other"
  | "unknown";

export type Cadence = "multiple_daily" | "daily" | "few_times_week" | "weekly" | "occasional" | "unknown";
export type SessionDepth = "quick_lookup" | "back_and_forth" | "deep_dive" | "marathon" | "unknown";
export type PeakTime = "early_morning" | "morning" | "afternoon" | "evening" | "late_night" | "chaotic_2am" | "unknown";
export type SwearingLevel = "none" | "mild" | "spicy" | "sailor" | "unknown";
export type PleaseFreq = "never" | "rare" | "sometimes" | "often" | "always" | "unknown";
export type SimpleFreq = "never" | "rarely" | "sometimes" | "often" | "unknown";
export type ReceiptTag = "favorite" | "funniest" | "smartest" | "desperate" | "late_night";

export type TopicCategory =
  | "coding_swe"
  | "academics_stem"
  | "writing_comms"
  | "work_ops_biz"
  | "health_life"
  | "creative_media"
  | "personal_emotion"
  | "general_curiosity"
  | "other"
  | "unknown";

export type CollaborationMode =
  | "directive_automation"
  | "task_iteration"
  | "learning_exploration"
  | "validation_review"
  | "mixed"
  | "unknown";

export type EmotionalReliance = "none" | "occasional_venting" | "companion_like" | "personal_counsel" | "unknown";

export type VerificationHabit =
  | "accepts_as_is"
  | "spot_checks"
  | "cross_checks_sources"
  | "tests_and_iterates"
  | "unknown";

export type ContextMix = {
  work_pct: number;
  academic_pct: number;
  personal_pct: number;
};

export type IntentMix = {
  asking_pct: number;
  doing_pct: number;
  expressing_pct: number;
};

export type LocalProfile = {
  display_name: string | null;
};

export type TopicItem = {
  name: string;
  role: string;
  category: TopicCategory;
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
  context_mix: ContextMix | null;
  intent_mix: IntentMix | null;
  collaboration_mode: CollaborationMode;
  emotional_reliance: EmotionalReliance;
  verification_habit: VerificationHabit;
  /** Legacy compatibility alias retained for v2.2 localStorage records */
  dependency_style: "delegates" | "mixed" | "collaborates" | "lookup" | "unknown";
  pushback_level: "blind_trust" | "occasional" | "frequent" | "challenger" | "unknown";
  prompt_style: "one_liner" | "casual" | "structured" | "iterative" | "mixed" | "unknown";
  /** Closed ISO-639-1 code (e.g. "en", "bn", "hi", "other", "unknown") */
  primary_language: string;
  /** Array of closed ISO-639-1 codes */
  secondary_languages: string[];
  code_switching: "never" | "rare" | "sometimes" | "often" | "unknown";
  life_stage: "student" | "early_career" | "pro" | "builder" | "researcher" | "general" | "unknown";
  domain: "tech" | "stem" | "business" | "creative" | "health_life" | "humanities" | "general" | "unknown";
  ai_literacy: "beginner" | "everyday" | "power_user" | "builder" | "unknown";
};

export type WrappedPayload = {
  schema_version: string;
  prompt_version?: string;
  year: number;
  /** Strictly local-only display profile; NEVER serialized to research APIs */
  local_profile: LocalProfile;
  meta: {
    chatbot_id: ChatbotId;
    chatbot_name: string | null;
    plan_tier: PlanTier;
    plan_note: string | null;
    model_note: string | null;
    model_family: ModelFamily;
    history_access: boolean;
    coverage: Coverage;
    retrieval_method: RetrievalMethod;
    chats_sampled_approx: number | null;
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
    /** Local-only UI integer; omitted from empirical research DB */
    observed_swear_hits: number;
    top_swear_word: string | null;
    pet_peeves: string[];
    red_flags: string[];
    green_flags: string[];
    toxic_loop: string[];
    talking_habits: string[];
    /** Local-only UI integer; omitted from empirical research DB */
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
  quality_flags?: string[];
};

export type SubmissionRecord = {
  id: string;
  submitted_at: string;
  detected_chatbot: ChatbotId;
  plan_tier: PlanTier;
  data: WrappedPayload;
};

export type SurveyOffDimension = "spot_on" | "volume" | "topics" | "tone";
export type SurveyRole = "undergrad" | "grad" | "dev_eng" | "non_tech_pro" | "researcher" | "other";
export type SurveyAgeBand = "18-24" | "25-34" | "35-44" | "45+";
export type SurveyToolId = "chatgpt" | "claude" | "gemini" | "deepseek" | "perplexity" | "copilot_cursor" | "other";

export type MicroSurveyAnswers = {
  survey_fidelity_1_5: 1 | 2 | 3 | 4 | 5;
  survey_off_dimension: SurveyOffDimension;
  survey_tools_used: SurveyToolId[];
  survey_primary_tool: SurveyToolId;
  survey_self_cadence: Cadence;
  survey_self_role: SurveyRole;
  survey_age_band: SurveyAgeBand;
};

export type AuditPlatform = "chatgpt" | "claude" | "gemini";
export type SessionizationMethod = "native_thread" | "30min_gap_heuristic";

export type GroundTruthAuditMetrics = {
  platform: AuditPlatform;
  sessionization_method: SessionizationMethod;
  true_chats_2026: number | null;
  true_user_prompts_2026: number;
  true_active_days_2026: number;
  true_monthly_prompts: number[];
  true_time_bucket_shares: {
    morning: number;
    afternoon: number;
    evening: number;
    late_night: number;
  };
  true_hour_hist: number[];
  true_mean_turns_per_chat: number | null;
  true_median_turns_per_chat: number | null;
  true_median_prompt_chars: number;
  true_politeness_rate: number;
  true_swear_rate: number;
  true_non_latin_script_rate: number;
};

export type DonationReceipt = {
  kind: "submission" | "audit";
  id: string;
  platform_or_bot: string;
  date_utc: string;
  withdrawal_code: string;
  edit_token?: string;
  edit_expires_at?: string;
  consent_tier?: 1 | 2;
  survey_done?: boolean;
  linked_group?: boolean;
  preview_only?: boolean;
  created_ms: number;
};

export type CommunityBenchmarks = {
  source: "live_d1" | "baseline_reference";
  sample_size: number;
  context_mix: ContextMix;
  intent_mix: IntentMix;
  avg_tools_used: number;
  share_paid_pct: number;
  share_multilingual_pct: number;
  by_bot: Record<
    "chatgpt" | "claude" | "gemini",
    { n: number; top_mode: CollaborationMode; doing_pct: number; asking_pct: number }
  >;
};

export type MonthlyBar = {
  value: number;
  intensity: number;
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

export const RETRIEVAL_LABEL: Record<RetrievalMethod, string> = {
  full_search_tools: "Full history search",
  partial_search: "Partial search",
  saved_memory_only: "Saved memory only",
  current_context_only: "Current chat only",
  unknown: "Unknown",
};

export const MODEL_FAMILY_LABEL: Record<ModelFamily, string> = {
  gpt_4o: "GPT-4o",
  gpt_4_1: "GPT-4.1",
  gpt_5: "GPT-5",
  o_series: "OpenAI o-series",
  claude_sonnet: "Claude Sonnet",
  claude_opus: "Claude Opus",
  claude_haiku: "Claude Haiku",
  gemini_pro: "Gemini Pro",
  gemini_flash: "Gemini Flash",
  other: "Other",
  unknown: "Unknown",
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

export const COLLABORATION_LABEL: Record<CollaborationMode, string> = {
  directive_automation: "Delegates full tasks",
  task_iteration: "Iterates step-by-step",
  learning_exploration: "Learns & explores",
  validation_review: "Reviews & validates",
  mixed: "Mixes asking & building",
  unknown: "",
};

export const VERIFICATION_LABEL: Record<VerificationHabit, string> = {
  accepts_as_is: "Takes answers as-is",
  spot_checks: "Spot-checks output",
  cross_checks_sources: "Cross-checks sources",
  tests_and_iterates: "Tests & iterates",
  unknown: "",
};

export const EMOTIONAL_RELIANCE_LABEL: Record<EmotionalReliance, string> = {
  none: "Purely practical",
  occasional_venting: "Occasional venting",
  companion_like: "Conversational companion",
  personal_counsel: "Personal advice",
  unknown: "",
};

export const TOPIC_CATEGORY_LABEL: Record<TopicCategory, string> = {
  coding_swe: "Coding & SWE",
  academics_stem: "Academics & STEM",
  writing_comms: "Writing & Comms",
  work_ops_biz: "Work & Business",
  health_life: "Health & Life",
  creative_media: "Creative & Media",
  personal_emotion: "Personal & Advice",
  general_curiosity: "General Curiosity",
  other: "Other",
  unknown: "Unknown",
};

export const SURVEY_ROLE_LABEL: Record<SurveyRole, string> = {
  undergrad: "Undergrad student",
  grad: "Grad / Masters / PhD",
  dev_eng: "Developer / Engineer",
  non_tech_pro: "Non-tech professional",
  researcher: "Researcher / Faculty",
  other: "Other",
};

export const SURVEY_AGE_LABEL: Record<SurveyAgeBand, string> = {
  "18-24": "18-24",
  "25-34": "25-34",
  "35-44": "35-44",
  "45+": "45+",
};

export const ISO_LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  bn: "Bangla",
  hi: "Hindi",
  es: "Spanish",
  fr: "French",
  de: "German",
  zh: "Chinese",
  ja: "Japanese",
  ko: "Korean",
  ar: "Arabic",
  pt: "Portuguese",
  ru: "Russian",
  id: "Indonesian",
  ur: "Urdu",
  tr: "Turkish",
  vi: "Vietnamese",
  it: "Italian",
  nl: "Dutch",
  pl: "Polish",
  th: "Thai",
  ms: "Malay",
  tl: "Tagalog",
  other: "Other",
  unknown: "Unknown",
};

export const fmt = (n: number) => n.toLocaleString("en-US");

export const titleize = (s: string) =>
  s
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const isKnown = (v: string | null | undefined): v is string => !!v && v !== "unknown";

export function displayNameOrNull(d: WrappedPayload): string | null {
  const n = d.local_profile?.display_name?.trim();
  return n ? n : null;
}

export function languageLabel(code: string): string {
  const c = code.trim().toLowerCase();
  return ISO_LANGUAGE_NAMES[c] ?? titleize(code);
}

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
    out.push(languageLabel(d.research.primary_language));
  }
  for (const s of d.research.secondary_languages) {
    const lbl = languageLabel(s);
    if (s && s !== "unknown" && !out.some((x) => x.toLowerCase() === lbl.toLowerCase())) out.push(lbl);
  }
  return out;
}

export type CardMetric = { big: string; label: string; sub?: string };

export function pickTopCardMetrics(d: WrappedPayload, stats: CalibratedStats): CardMetric[] {
  const out: CardMetric[] = [];
  const topTopic = d.topics.top_topics[0];

  if (stats.hasMetrics && stats.estHours !== null) {
    out.push({
      big: `${fmt(stats.estHours)}h`,
      label: `spent in ${d.year}`,
      sub: stats.estActiveDays ? `${fmt(stats.estActiveDays)} active days` : activeSpanLabel(d),
    });
  }

  if (stats.hasMetrics && stats.estPrompts !== null) {
    out.push({
      big: fmt(stats.estPrompts),
      label: "prompts sent",
      sub: stats.estChats ? `across ${fmt(stats.estChats)} chats` : CADENCE_LABEL[stats.effectiveCadence],
    });
  }

  if (stats.estSwears !== null && stats.estSwears > 0) {
    out.push({
      big: fmt(stats.estSwears),
      label: stats.estSwears === 1 ? "swear remembered" : "swears remembered",
      sub: d.manners.top_swear_word ? `go-to: "${d.manners.top_swear_word}"` : SWEAR_LEVEL_LABEL[d.manners.swearing_level],
    });
  } else if (d.manners.politeness_score !== null) {
    out.push({
      big: `${d.manners.politeness_score}%`,
      label: "politeness",
      sub: stats.estSwears === 0 ? "0 swears remembered" : "overall tone",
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

export type ArchiveEntry = {
  kind: "repeat" | "ooc" | "leak_bad" | "leak_good" | "exchange" | "receipt" | "obsession" | "graveyard";
  kicker: string;
  badge: string;
  prompt: string;
  reply: string;
  meta?: string;
};

/**
 * Curates a rich Chat Archive of at least 5 real entries (up to 7) by pooling repeated prompts,
 * out-of-context prompts, leak-report highlights, classic exchange turns, legacy receipts, and
 * fallback obsessions/graveyard items without altering the upstream AI prompt.
 */
const ARCHIVE_JUNK_RE =
  /^(n\/?a|none|none seen|none found|null|undefined|unknown|no data|no evidence|not enough (data|history)|insufficient\b.*|\.{2,}|-+)$/i;

export function buildArchiveEntries(d: WrappedPayload): ArchiveEntry[] {
  const out: ArchiveEntry[] = [];
  const seen = new Set<string>();
  const add = (entry: ArchiveEntry) => {
    const clean = entry.prompt.trim();
    if (!clean || clean.length < 3 || ARCHIVE_JUNK_RE.test(clean)) return;
    const key = (clean.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() || clean.toLowerCase()).slice(0, 80);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({ ...entry, prompt: clean });
  };

  for (const r of d.repeated_prompts) {
    add({
      kind: "repeat",
      kicker: "Most repeated",
      badge: r.frequency || "On repeat",
      prompt: r.prompt,
      reply: r.reply,
    });
  }

  for (const q of d.out_of_context) {
    add({
      kind: "ooc",
      kicker: "Out of context",
      badge: "Zero setup",
      prompt: q,
      reply: "",
      meta: "Dropped into chat with zero explanation",
    });
  }

  if (d.leak_report?.hardest_to_explain) {
    add({
      kind: "leak_bad",
      kicker: "Leak report",
      badge: `Hardest to explain`,
      prompt: d.leak_report.hardest_to_explain,
      reply: "",
      meta: `Cringe rating ${d.leak_report.cringe_score}/10 if leaked`,
    });
  }

  if (d.leak_report?.makes_you_look_smart) {
    add({
      kind: "leak_good",
      kicker: "Leak report",
      badge: "Saves your rep",
      prompt: d.leak_report.makes_you_look_smart,
      reply: "",
      meta: "The one receipt worth framing",
    });
  }

  for (let i = 0; i < d.classic_exchange.length && out.length < 7; i++) {
    const turn = d.classic_exchange[i];
    if (turn.who === "user") {
      const nextTurn = d.classic_exchange[i + 1];
      add({
        kind: "exchange",
        kicker: "Classic exchange",
        badge: "Every session",
        prompt: turn.text,
        reply: nextTurn && nextTurn.who === "ai" ? nextTurn.text : "",
      });
    }
  }

  for (const r of d.receipts) {
    if (out.length >= 7) break;
    add({
      kind: "receipt",
      kicker: r.label || "Archive receipt",
      badge: r.month || `${d.year}`,
      prompt: r.prompt,
      reply: r.reply,
    });
  }

  if (out.length < 5 && d.topics.roman_empire?.topic) {
    add({
      kind: "obsession",
      kicker: "Roman Empire",
      badge: `All of ${d.year}`,
      prompt: d.topics.roman_empire.topic,
      reply: d.topics.roman_empire.why || "",
      meta: "Kept circling back to this all year",
    });
  }

  for (const idea of d.topics.graveyard) {
    if (out.length >= 5) break;
    add({
      kind: "graveyard",
      kicker: "Idea graveyard",
      badge: `R.I.P. ${d.year}`,
      prompt: idea,
      reply: "",
      meta: "Started hyped, abandoned mid-flight",
    });
  }

  return out.slice(0, 7);
}
