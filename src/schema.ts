export const CURRENT_YEAR = 2026;
export const SCHEMA_VERSION = "1.2";

export type ChatbotId = "chatgpt" | "claude" | "gemini" | "deepseek" | "perplexity" | "copilot" | "grok" | "other";
export type PlanTier = "free" | "paid" | "team_enterprise" | "unknown";
export type PlatformType = "web" | "mobile_app" | "desktop_app" | "api_ide" | "mixed" | "unknown";
export type Confidence = "high" | "medium" | "low" | "unknown";
export type Coverage = "full_year" | "most_of_year" | "recent_months" | "memory_only" | "almost_none";

export type ChatsTier =
  | "under_20"
  | "20_to_50"
  | "50_to_150"
  | "150_to_400"
  | "400_to_1000"
  | "1000_plus"
  | "unknown";

export type ActiveDaysTier =
  | "under_15"
  | "15_to_50"
  | "50_to_120"
  | "120_to_240"
  | "240_plus"
  | "unknown";

export type Cadence = "multiple_daily" | "daily" | "few_times_week" | "weekly" | "occasional" | "unknown";
export type SessionDepth = "quick_lookup" | "short_back_and_forth" | "deep_dive" | "marathon" | "unknown";
export type PeakTime = "early_morning" | "morning" | "afternoon" | "evening" | "late_night" | "chaotic_2am" | "unknown";
export type Freq5 = "never" | "rare" | "sometimes" | "often" | "constant" | "unknown";
export type Freq5Alt = "never" | "rare" | "sometimes" | "often" | "always" | "unknown";
export type ApologyFreq = "never" | "once_or_twice" | "sometimes" | "often" | "constantly" | "unknown";
export type ArgueFreq = "never" | "rare" | "sometimes" | "often" | "constantly" | "unknown";
export type WeekdaySplit = "mostly_weekday" | "balanced" | "mostly_weekend" | "unknown";

export type SwearingTier =
  | "never"
  | "rare_1_to_5"
  | "occasional_6_to_20"
  | "frequent_21_to_50"
  | "sailor_50_plus"
  | "unknown";

export type RelationshipRole =
  | "strict_tool"
  | "tutor_mentor"
  | "coding_partner"
  | "brainstorming_buddy"
  | "therapist_confidant"
  | "chaotic_friend"
  | "mixed";

export type LifeDecisions = "never" | "minor_choices" | "big_choices" | "frequent_gut_check" | "unknown";
export type LowMedHigh = "low" | "medium" | "high" | "unknown";
export type PromptCategory = "favorite" | "funniest" | "smartest" | "most_desperate" | "most_unhinged";

export type CountEstimate = {
  value: number | null;
  confidence: Confidence;
};

export type TopicItem = {
  name: string;
  share_pct: number;
  era_note: string;
};

export type PromptHighlight = {
  category: PromptCategory;
  label: string;
  prompt_scrubbed: string;
  ai_commentary: string;
  approx_month: string;
};

export type WrappedAward = {
  title: string;
  stat: string;
  reason: string;
};

export type WrappedPayload = {
  schema_version: string;
  year: number;
  meta: {
    chatbot_self_id: ChatbotId;
    chatbot_name_raw: string | null;
    plan_tier: PlanTier;
    plan_note: string | null;
    model_note: string | null;
    primary_platform: PlatformType;
    memory_enabled: boolean | null;
    custom_instructions_detected: boolean | null;
    history_access: boolean;
    coverage: Coverage;
    earliest_month_seen: number | null;
    latest_month_seen: number | null;
    honesty_note: string;
  };
  volume: {
    chats_tier: ChatsTier;
    chats_estimate: CountEstimate;
    active_days_tier: ActiveDaysTier;
    active_days_estimate: CountEstimate;
    cadence: Cadence;
    avg_session_depth: SessionDepth;
    peak_time_of_day: PeakTime;
    late_night_frequency: Freq5;
    weekday_vs_weekend: WeekdaySplit;
    monthly_intensity: number[];
    monthly_confidence: Confidence;
    busiest_month: number | null;
    busiest_era_note: string;
  };
  topics: {
    use_case_mix: {
      coding_tech: number;
      studying_learning: number;
      work_productivity: number;
      writing_editing: number;
      life_advice_venting: number;
      creative_fun: number;
      random_curiosity: number;
    };
    top_topics: TopicItem[];
    biggest_rabbit_hole: string;
    year_evolution: {
      early_2026: string;
      mid_2026: string;
      late_2026: string;
      shift_summary: string;
    };
  };
  etiquette_and_conflict: {
    swearing_tier: SwearingTier;
    swear_count_estimate: CountEstimate;
    politeness_score: number | null;
    please_thanks_frequency: Freq5Alt;
    apologized_to_ai: ApologyFreq;
    argued_or_corrected: ArgueFreq;
    frustration_triggers: string[];
    etiquette_verdict: string;
  };
  emotional_and_relationship: {
    relationship_role: RelationshipRole;
    relationship_nickname: string | null;
    emotional_venting_frequency: Freq5;
    life_decisions_delegated: LifeDecisions;
    anthropomorphism_score: number | null;
    validation_seeking: "low" | "moderate" | "high" | "unknown";
    vibe_split: {
      curious: number;
      chaotic: number;
      polite: number;
      existential: number;
    };
    relationship_summary: string;
  };
  prompts_hall_of_fame: PromptHighlight[];
  wrapped_identity: {
    archetype_title: string;
    archetype_emoji: string;
    archetype_tagline: string;
    contrast_pair: { highbrow: string; unhinged: string } | null;
    awards: WrappedAward[];
    final_verdict_letter: string;
  };
  research_deep_signals: {
    dependency_vs_collaboration:
      | "mostly_delegates_full_work"
      | "mixes_delegation_and_learning"
      | "mostly_collaborates_and_learns"
      | "pure_reference_lookup"
      | "unknown";
    critical_pushback_level:
      | "blind_trust"
      | "occasional_check"
      | "frequent_fact_check"
      | "skeptical_challenger"
      | "unknown";
    abandonment_or_rage_quit_rate: LowMedHigh;
    prompt_style:
      | "ultra_short_lazy"
      | "conversational_casual"
      | "structured_detailed"
      | "iterative_engineer"
      | "mixed"
      | "unknown";
    avg_prompt_length_tier: "one_liner" | "short_paragraph" | "detailed_brief" | "wall_of_text" | "unknown";
    roleplay_or_persona_use: "never" | "rare" | "sometimes" | "often" | "unknown";
    multilingual_use: {
      primary_language: string;
      secondary_languages: string[];
      code_switching: "never" | "rare" | "sometimes" | "often" | "unknown";
    };
    self_correction_loops: LowMedHigh;
    broad_life_stage_inferred:
      | "student"
      | "early_career"
      | "mid_senior_pro"
      | "founder_builder"
      | "creative_researcher"
      | "general_mixed"
      | "unknown";
    broad_domain_inferred:
      | "software_tech"
      | "stem_other"
      | "business_finance"
      | "arts_media_writing"
      | "health_life"
      | "humanities_law"
      | "everyday_general"
      | "unknown";
    ai_literacy_tier: "beginner" | "everyday_user" | "power_user" | "builder_developer" | "unknown";
    trust_calibration_note: string;
  };
};

export type SubmissionRecord = {
  id: string;
  submitted_at: string;
  selected_chatbot: ChatbotId;
  plan_tier: PlanTier;
  is_sample?: boolean;
  data: WrappedPayload;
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

export const CHATBOTS: { id: ChatbotId; label: string }[] = [
  { id: "chatgpt", label: "ChatGPT" },
  { id: "claude", label: "Claude" },
  { id: "gemini", label: "Gemini" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "perplexity", label: "Perplexity" },
  { id: "copilot", label: "Copilot" },
  { id: "grok", label: "Grok" },
  { id: "other", label: "Other" },
];

export const PLAN_LABELS: Record<PlanTier, string> = {
  free: "Free",
  paid: "Paid",
  team_enterprise: "Team / Pro",
  unknown: "Plan unknown",
};

export const chatbotLabel = (id: ChatbotId) => CHATBOTS.find((c) => c.id === id)?.label ?? "Your AI";

export const planShortLabel = (tier: PlanTier, note?: string | null) => {
  if (note) return note;
  return tier === "unknown" ? "2026" : PLAN_LABELS[tier];
};

export const CHATS_TIER_LABEL: Record<ChatsTier, string> = {
  under_20: "< 20",
  "20_to_50": "20–50",
  "50_to_150": "50–150",
  "150_to_400": "150–400",
  "400_to_1000": "400–1K",
  "1000_plus": "1,000+",
  unknown: "",
};

export const DAYS_TIER_LABEL: Record<ActiveDaysTier, string> = {
  under_15: "< 15 days",
  "15_to_50": "15–50 days",
  "50_to_120": "50–120 days",
  "120_to_240": "120–240 days",
  "240_plus": "240+ days",
  unknown: "",
};

export const CADENCE_LABEL: Record<Cadence, string> = {
  multiple_daily: "Multiple times a day",
  daily: "Basically daily",
  few_times_week: "A few times a week",
  weekly: "Weekly check-ins",
  occasional: "Pop-in visitor",
  unknown: "On your own schedule",
};

export const DEPTH_LABEL: Record<SessionDepth, string> = {
  quick_lookup: "Quick lookups",
  short_back_and_forth: "Short back-and-forths",
  deep_dive: "Deep-dive sessions",
  marathon: "Multi-hour marathons",
  unknown: "Mixed-length sessions",
};

export const PEAK_TIME_LABEL: Record<PeakTime, string> = {
  early_morning: "Early morning",
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  late_night: "Late night",
  chaotic_2am: "2 AM spirals",
  unknown: "",
};

export const SWEAR_TIER_LABEL: Record<SwearingTier, string> = {
  never: "0",
  rare_1_to_5: "1–5",
  occasional_6_to_20: "6–20",
  frequent_21_to_50: "21–50",
  sailor_50_plus: "50+",
  unknown: "",
};

export const ROLE_LABEL: Record<RelationshipRole, string> = {
  strict_tool: "Strict Utility Tool",
  tutor_mentor: "Personal Tutor",
  coding_partner: "Coding Partner",
  brainstorming_buddy: "Brainstorming Buddy",
  therapist_confidant: "2 AM Confidant",
  chaotic_friend: "Chaotic Sidekick",
  mixed: "Multi-Mode Partner",
};

export const LITERACY_LABEL: Record<WrappedPayload["research_deep_signals"]["ai_literacy_tier"], string> = {
  beginner: "Fresh Explorer",
  everyday_user: "Everyday User",
  power_user: "Power User",
  builder_developer: "Builder / Dev",
  unknown: "",
};

export const PROMPT_STYLE_LABEL: Record<WrappedPayload["research_deep_signals"]["prompt_style"], string> = {
  ultra_short_lazy: "One-Line Sniper",
  conversational_casual: "Conversational",
  structured_detailed: "Structured Specs",
  iterative_engineer: "Iterative Engineer",
  mixed: "Adaptive Prompter",
  unknown: "",
};

export const PUSHBACK_LABEL: Record<WrappedPayload["research_deep_signals"]["critical_pushback_level"], string> = {
  blind_trust: "High Trust",
  occasional_check: "Light Fact-Check",
  frequent_fact_check: "Sharp Fact-Checker",
  skeptical_challenger: "Ruthless Challenger",
  unknown: "",
};

export const COVERAGE_LABEL: Record<Coverage, string> = {
  full_year: "Full-year visibility",
  most_of_year: "Most of 2026 visible",
  recent_months: "Recent months visible",
  memory_only: "Memory snapshot",
  almost_none: "Limited chat memory",
};

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  high: "High confidence",
  medium: "Estimated from history",
  low: "Rough estimate",
  unknown: "Observed pattern",
};

export const USE_CASE_LABELS: [keyof WrappedPayload["topics"]["use_case_mix"], string][] = [
  ["coding_tech", "Coding & Tech"],
  ["studying_learning", "Studying & Learning"],
  ["work_productivity", "Work & Productivity"],
  ["writing_editing", "Writing & Editing"],
  ["life_advice_venting", "Life Advice & Venting"],
  ["creative_fun", "Creative & Fun"],
  ["random_curiosity", "Random Curiosity"],
];

export const fmt = (n: number) => n.toLocaleString("en-US");

export const titleize = (s: string) =>
  s
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const isKnown = (v: string | null | undefined): v is string => !!v && v !== "unknown";

/** Detect robotic AI placeholders like "Insufficient historical evidence", "No data", "N/A", "Unknown". */
export function isRealEra(text: string | null | undefined): boolean {
  if (!text) return false;
  const s = text.trim().toLowerCase();
  if (s.length < 4) return false;
  return !/(insufficient|no historical|no visible|no data|no evidence|not available|not enough|unknown|n\/a|none visible|unavailable|could not)/.test(
    s,
  );
}

/** Count how many months have observed activity in 2026. */
export function activeMonthsCount(d: WrappedPayload): number {
  const fromBars = d.volume.monthly_intensity.filter((x) => x > 0).length;
  if (fromBars > 0) return fromBars;
  if (d.meta.earliest_month_seen && d.meta.latest_month_seen && d.meta.latest_month_seen >= d.meta.earliest_month_seen) {
    return d.meta.latest_month_seen - d.meta.earliest_month_seen + 1;
  }
  return 0;
}

export function activeSpanLabel(d: WrappedPayload): string {
  const e = d.meta.earliest_month_seen;
  const l = d.meta.latest_month_seen;
  if (e && l && e !== l) return `${MONTHS[e - 1]}–${MONTHS[l - 1]} ${d.year}`;
  if (e) return `${MONTHS[e - 1]} ${d.year}`;
  return `${d.year}`;
}

/** Smart human-readable dynamic title — never leaves someone with bland "Mixed". */
export function smartRoleTitle(d: WrappedPayload): string {
  const em = d.emotional_and_relationship;
  if (em.relationship_nickname) return em.relationship_nickname;
  if (em.relationship_role !== "mixed") return ROLE_LABEL[em.relationship_role];
  const r = d.research_deep_signals;
  if (r.ai_literacy_tier === "builder_developer") return "Co-Founder & Lab";
  if (em.vibe_split.curious >= 35 && em.vibe_split.chaotic >= 20) return "Curious Chaos Lab";
  if (r.prompt_style === "iterative_engineer") return "Iterative Co-Pilot";
  return "Multi-Mode Partner";
}

/** Format known languages concisely, e.g. "English · Bengali · Banglish". */
export function languagesList(d: WrappedPayload): string[] {
  const m = d.research_deep_signals.multilingual_use;
  const out: string[] = [];
  if (m.primary_language && m.primary_language.toLowerCase() !== "unknown") out.push(m.primary_language);
  for (const s of m.secondary_languages) {
    if (s && !out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
  }
  return out;
}

/** Pick the top 3 strongest KNOWN headline stats for Poster & Bento share cards (zero "Unverified" ever!). */
export type CardMetric = { big: string; label: string; sub?: string };

export function pickTopCardMetrics(sub: SubmissionRecord): CardMetric[] {
  const d = sub.data;
  const v = d.volume;
  const eq = d.etiquette_and_conflict;
  const months = activeMonthsCount(d);
  const topTopic = d.topics.top_topics[0];
  const out: CardMetric[] = [];

  if (v.chats_estimate.value !== null && v.chats_estimate.confidence !== "unknown") {
    out.push({
      big: `${v.chats_estimate.confidence === "high" ? "" : "~"}${fmt(v.chats_estimate.value)}`,
      label: `chats in ${d.year}`,
      sub: CONFIDENCE_LABEL[v.chats_estimate.confidence],
    });
  } else if (isKnown(v.chats_tier)) {
    out.push({ big: CHATS_TIER_LABEL[v.chats_tier], label: `chats in ${d.year}`, sub: "chats tier" });
  }

  if (v.active_days_estimate.value !== null && v.active_days_estimate.confidence !== "unknown") {
    out.push({
      big: `${v.active_days_estimate.confidence === "high" ? "" : "~"}${fmt(v.active_days_estimate.value)}`,
      label: "active days",
      sub: activeSpanLabel(d),
    });
  } else if (isKnown(v.active_days_tier)) {
    out.push({
      big: DAYS_TIER_LABEL[v.active_days_tier].replace(" days", ""),
      label: "active days",
      sub: activeSpanLabel(d),
    });
  } else if (months > 0) {
    out.push({
      big: `${months}`,
      label: months === 1 ? "active month" : `active months · ${activeSpanLabel(d)}`,
      sub: activeSpanLabel(d),
    });
  }

  if (eq.politeness_score !== null) {
    out.push({
      big: `${eq.politeness_score}%`,
      label: "politeness score",
      sub: isKnown(eq.argued_or_corrected) ? `pushback: ${eq.argued_or_corrected}` : "etiquette score",
    });
  }

  if (out.length < 3 && topTopic) {
    out.push({
      big: `${topTopic.share_pct}%`,
      label: topTopic.name.toLowerCase(),
      sub: "#1 obsession",
    });
  }

  if (out.length < 3 && v.busiest_month) {
    out.push({
      big: MONTHS[v.busiest_month - 1].toUpperCase(),
      label: "loudest month",
      sub: MONTHS_LONG[v.busiest_month - 1],
    });
  }

  if (out.length < 3 && eq.swear_count_estimate.value !== null && eq.swear_count_estimate.confidence !== "unknown") {
    out.push({ big: fmt(eq.swear_count_estimate.value), label: "swears logged", sub: "unfiltered" });
  }

  if (out.length < 3 && d.emotional_and_relationship.anthropomorphism_score !== null) {
    out.push({
      big: `${d.emotional_and_relationship.anthropomorphism_score}%`,
      label: "human-ness score",
      sub: "ai vibe",
    });
  }

  return out.slice(0, 3);
}

export const SAMPLE_SUBMISSION: SubmissionRecord = {
  id: "sample-2026",
  submitted_at: "2026-12-07T00:00:00.000Z",
  selected_chatbot: "chatgpt",
  plan_tier: "paid",
  is_sample: true,
  data: {
    schema_version: SCHEMA_VERSION,
    year: CURRENT_YEAR,
    meta: {
      chatbot_self_id: "chatgpt",
      chatbot_name_raw: "ChatGPT",
      plan_tier: "paid",
      plan_note: "Plus",
      model_note: "GPT-5",
      primary_platform: "mixed",
      memory_enabled: true,
      custom_instructions_detected: true,
      history_access: true,
      coverage: "most_of_year",
      earliest_month_seen: 1,
      latest_month_seen: 12,
      honesty_note: "Sample Wrapped built from representative 2026 patterns across all four quarters.",
    },
    volume: {
      chats_tier: "400_to_1000",
      chats_estimate: { value: 614, confidence: "medium" },
      active_days_tier: "240_plus",
      active_days_estimate: { value: 268, confidence: "medium" },
      cadence: "multiple_daily",
      avg_session_depth: "deep_dive",
      peak_time_of_day: "chaotic_2am",
      late_night_frequency: "often",
      weekday_vs_weekend: "mostly_weekday",
      monthly_intensity: [5, 6, 7, 8, 6, 4, 5, 7, 9, 10, 8, 7],
      monthly_confidence: "medium",
      busiest_month: 10,
      busiest_era_note: "October hit maximum velocity: deadline sprints, late-night debugging, and existential side quests.",
    },
    topics: {
      use_case_mix: {
        coding_tech: 38,
        studying_learning: 18,
        work_productivity: 14,
        writing_editing: 9,
        life_advice_venting: 10,
        creative_fun: 6,
        random_curiosity: 5,
      },
      top_topics: [
        { name: "Code debugging & architecture", share_pct: 38, era_note: "Constant all year, peaked in Oct" },
        { name: "Exam & concept breakdowns", share_pct: 18, era_note: "Spiked in Apr & Nov" },
        { name: "Career & life overthinking", share_pct: 14, era_note: "Mostly after midnight" },
        { name: "Writing cleaner emails & docs", share_pct: 11, era_note: "Weekday mornings" },
        { name: "Random 2 AM rabbit holes", share_pct: 9, era_note: "Whenever sleep failed" },
      ],
      biggest_rabbit_hole: "Spending three straight nights debating whether consciousness is just a fancy autocomplete while procrastinating on a real project.",
      year_evolution: {
        early_2026: "Learning the basics & quick fixes",
        mid_2026: "Building ambitious side projects",
        late_2026: "Full-stack sprints & midnight philosophy",
        shift_summary: "You started 2026 treating AI like a search bar and ended it treating it like a co-founder who also listens to your rants.",
      },
    },
    etiquette_and_conflict: {
      swearing_tier: "occasional_6_to_20",
      swear_count_estimate: { value: 19, confidence: "medium" },
      politeness_score: 81,
      please_thanks_frequency: "often",
      apologized_to_ai: "often",
      argued_or_corrected: "often",
      frustration_triggers: [
        "Repeating the exact same broken fix",
        "Overly long safety disclaimers",
        "Forgetting rules from two messages ago",
      ],
      etiquette_verdict: "You swore at an error message 19 times, then said 'sorry, my bad' two prompts later. Chaotic neutral.",
    },
    emotional_and_relationship: {
      relationship_role: "coding_partner",
      relationship_nickname: "2 AM Co-Founder",
      emotional_venting_frequency: "sometimes",
      life_decisions_delegated: "minor_choices",
      anthropomorphism_score: 68,
      validation_seeking: "moderate",
      vibe_split: {
        curious: 34,
        chaotic: 26,
        polite: 24,
        existential: 16,
      },
      relationship_summary: "Half ruthless technical collaborator, half patient 2 AM sounding board — and somehow you still thanked it before closing the tab.",
    },
    prompts_hall_of_fame: [
      {
        category: "favorite",
        label: "Favorite prompt",
        prompt_scrubbed: "Explain this like I'm smart enough to understand it, tired enough to cry, and have 11 minutes left.",
        ai_commentary: "Peak 2026 energy. Clear constraints, zero ego, immediate panic.",
        approx_month: "October 2026",
      },
      {
        category: "funniest",
        label: "Funniest moment",
        prompt_scrubbed: "Stop being polite to me and roast my [project] idea like a brutal investor who had zero coffee.",
        ai_commentary: "You asked for mercy three messages later.",
        approx_month: "August 2026",
      },
      {
        category: "most_desperate",
        label: "Most desperate ask",
        prompt_scrubbed: "Bro please just tell me which semicolon is ruining my life right now, I have been staring at this for 2 hours.",
        ai_commentary: "It was a missing bracket on line 14. You apologized right after.",
        approx_month: "April 2026",
      },
      {
        category: "smartest",
        label: "Sharpest question",
        prompt_scrubbed: "Steelman the exact opposite of my opinion here and point out the weakest assumption I'm hiding.",
        ai_commentary: "Rare moment of actually wanting to be challenged instead of validated.",
        approx_month: "September 2026",
      },
      {
        category: "most_unhinged",
        label: "2 AM curveball",
        prompt_scrubbed: "If pigeons formed a labor union in [city], what would their top 3 demands be and how fast would society collapse?",
        ai_commentary: "Asked at 2:41 AM on a Tuesday. Zero context given.",
        approx_month: "November 2026",
      },
    ],
    wrapped_identity: {
      archetype_title: "The 2 AM Code Hostage",
      archetype_emoji: "🦉",
      archetype_tagline: "Polite enough to survive the AI uprising. Chaotic enough to debug at 3 AM.",
      contrast_pair: {
        highbrow: "Steelmanning philosophical counterarguments",
        unhinged: "Designing a pigeon labor union at 2:41 AM",
      },
      awards: [
        {
          title: "Chief Apologizer",
          stat: "Said sorry to software",
          reason: "Repeatedly apologized for typos and 'bothering' a machine that never sleeps.",
        },
        {
          title: "Midnight Philosopher",
          stat: "Peak hour: 2 AM",
          reason: "Turned routine coding questions into late-night existential spirals.",
        },
        {
          title: "Fact-Check Menace",
          stat: "High pushback rate",
          reason: "Caught hallucinations fast and refused to accept lazy answers.",
        },
      ],
      final_verdict_letter:
        "You treated 2026 like an open-book speedrun — curious, impatient, weirdly polite, and always one tab away from a breakthrough. Honestly, half your best ideas started right after you threatened to give up.",
    },
    research_deep_signals: {
      dependency_vs_collaboration: "mostly_collaborates_and_learns",
      critical_pushback_level: "frequent_fact_check",
      abandonment_or_rage_quit_rate: "low",
      prompt_style: "iterative_engineer",
      avg_prompt_length_tier: "short_paragraph",
      roleplay_or_persona_use: "sometimes",
      multilingual_use: {
        primary_language: "English",
        secondary_languages: ["Bangla"],
        code_switching: "sometimes",
      },
      self_correction_loops: "high",
      broad_life_stage_inferred: "student",
      broad_domain_inferred: "software_tech",
      ai_literacy_tier: "power_user",
      trust_calibration_note:
        "Combines high technical skepticism with moderate social warmth; treats AI as an iterative cognitive partner rather than an oracle.",
    },
  },
};

export function sampleForBot(bot: ChatbotId): SubmissionRecord {
  const names: Record<ChatbotId, { name: string; planNote: string; model: string }> = {
    chatgpt: { name: "ChatGPT", planNote: "Plus", model: "GPT-5" },
    claude: { name: "Claude", planNote: "Pro", model: "Claude Sonnet 4.5" },
    gemini: { name: "Gemini", planNote: "AI Pro", model: "Gemini 2.5 Pro" },
    deepseek: { name: "DeepSeek", planNote: "Free", model: "DeepSeek R1" },
    perplexity: { name: "Perplexity", planNote: "Pro", model: "Sonar Pro" },
    copilot: { name: "Copilot", planNote: "Pro", model: "Copilot" },
    grok: { name: "Grok", planNote: "SuperGrok", model: "Grok 3" },
    other: { name: "Your AI", planNote: "2026", model: "AI Assistant" },
  };
  const info = names[bot];
  return {
    ...SAMPLE_SUBMISSION,
    id: `sample-${bot}-2026`,
    selected_chatbot: bot,
    plan_tier: bot === "deepseek" ? "free" : "paid",
    data: {
      ...SAMPLE_SUBMISSION.data,
      meta: {
        ...SAMPLE_SUBMISSION.data.meta,
        chatbot_self_id: bot,
        chatbot_name_raw: info.name,
        plan_tier: bot === "deepseek" ? "free" : "paid",
        plan_note: info.planNote,
        model_note: info.model,
      },
    },
  };
}
