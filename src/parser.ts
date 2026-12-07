import {
  CURRENT_YEAR,
  SCHEMA_VERSION,
  type ActiveDaysTier,
  type ApologyFreq,
  type ArgueFreq,
  type Cadence,
  type ChatbotId,
  type ChatsTier,
  type Confidence,
  type CountEstimate,
  type Coverage,
  type Freq5,
  type Freq5Alt,
  type LifeDecisions,
  type LowMedHigh,
  type PeakTime,
  type PlanTier,
  type PlatformType,
  type PromptCategory,
  type PromptHighlight,
  type RelationshipRole,
  type SessionDepth,
  type SwearingTier,
  type TopicItem,
  type WeekdaySplit,
  type WrappedAward,
  type WrappedPayload,
} from "./schema";

export type ParseResult =
  | { ok: true; data: WrappedPayload; warnings: string[]; limitedHistory: boolean }
  | { ok: false; error: string };

export function scrubPii(input: string): string {
  return input
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/(?:https?:\/\/[^\s]+?\?[^\s]+)/gi, "[link]")
    .replace(/(?:\+?\d[\d\s().-]{8,}\d)/g, "[number]")
    .replace(/(^|\s)@[a-zA-Z0-9_]{3,}\b/g, "$1[handle]")
    .trim();
}

const str = (v: unknown, fallback = "", max = 320): string => {
  if (typeof v !== "string") return fallback;
  const cleaned = scrubPii(v).replace(/\s+/g, " ");
  if (!cleaned) return fallback;
  return cleaned.length > max ? cleaned.slice(0, max - 1).trimEnd() + "…" : cleaned;
};

const num = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, Math.round(n)));
};

const boolOrNull = (v: unknown): boolean | null => {
  if (typeof v === "boolean") return v;
  if (v === "true") return true;
  if (v === "false") return false;
  return null;
};

const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => {
  if (typeof v !== "string") return fallback;
  const norm = v.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((allowed as readonly string[]).includes(norm)) return norm as T;
  for (const a of allowed) {
    if (norm.includes(a)) return a;
  }
  return fallback;
};

const CONF_VALS = ["high", "medium", "low", "unknown"] as const satisfies readonly Confidence[];
const CHATBOT_VALS = ["chatgpt", "claude", "gemini", "deepseek", "perplexity", "copilot", "grok", "other"] as const satisfies readonly ChatbotId[];
const PLAN_VALS = ["free", "paid", "team_enterprise", "unknown"] as const satisfies readonly PlanTier[];
const PLATFORM_VALS = ["web", "mobile_app", "desktop_app", "api_ide", "mixed", "unknown"] as const satisfies readonly PlatformType[];
const COVERAGE_VALS = ["full_year", "most_of_year", "recent_months", "memory_only", "almost_none"] as const satisfies readonly Coverage[];
const CHATS_VALS = ["under_20", "20_to_50", "50_to_150", "150_to_400", "400_to_1000", "1000_plus", "unknown"] as const satisfies readonly ChatsTier[];
const DAYS_VALS = ["under_15", "15_to_50", "50_to_120", "120_to_240", "240_plus", "unknown"] as const satisfies readonly ActiveDaysTier[];
const CADENCE_VALS = ["multiple_daily", "daily", "few_times_week", "weekly", "occasional", "unknown"] as const satisfies readonly Cadence[];
const DEPTH_VALS = ["quick_lookup", "short_back_and_forth", "deep_dive", "marathon", "unknown"] as const satisfies readonly SessionDepth[];
const PEAK_VALS = ["early_morning", "morning", "afternoon", "evening", "late_night", "chaotic_2am", "unknown"] as const satisfies readonly PeakTime[];
const FREQ5_VALS = ["never", "rare", "sometimes", "often", "constant", "unknown"] as const satisfies readonly Freq5[];
const FREQ5_ALT_VALS = ["never", "rare", "sometimes", "often", "always", "unknown"] as const satisfies readonly Freq5Alt[];
const APOLOGY_VALS = ["never", "once_or_twice", "sometimes", "often", "constantly", "unknown"] as const satisfies readonly ApologyFreq[];
const ARGUE_VALS = ["never", "rare", "sometimes", "often", "constantly", "unknown"] as const satisfies readonly ArgueFreq[];
const WEEK_VALS = ["mostly_weekday", "balanced", "mostly_weekend", "unknown"] as const satisfies readonly WeekdaySplit[];
const SWEAR_VALS = ["never", "rare_1_to_5", "occasional_6_to_20", "frequent_21_to_50", "sailor_50_plus", "unknown"] as const satisfies readonly SwearingTier[];
const ROLE_VALS = ["strict_tool", "tutor_mentor", "coding_partner", "brainstorming_buddy", "therapist_confidant", "chaotic_friend", "mixed"] as const satisfies readonly RelationshipRole[];
const DECISIONS_VALS = ["never", "minor_choices", "big_choices", "frequent_gut_check", "unknown"] as const satisfies readonly LifeDecisions[];
const LMH_VALS = ["low", "medium", "high", "unknown"] as const satisfies readonly LowMedHigh[];
const CAT_VALS = ["favorite", "funniest", "smartest", "most_desperate", "most_unhinged"] as const satisfies readonly PromptCategory[];

function inferChatbotId(selfId: unknown, rawName: unknown, modelNote: unknown): ChatbotId {
  const direct = pick(selfId, CHATBOT_VALS, "other");
  if (direct !== "other") return direct;
  const hay = `${String(rawName ?? "")} ${String(modelNote ?? "")}`.toLowerCase();
  if (/chatgpt|openai|gpt-/.test(hay)) return "chatgpt";
  if (/claude|anthropic|sonnet|opus|haiku/.test(hay)) return "claude";
  if (/gemini|google/.test(hay)) return "gemini";
  if (/deepseek/.test(hay)) return "deepseek";
  if (/perplexity|sonar/.test(hay)) return "perplexity";
  if (/copilot|microsoft/.test(hay)) return "copilot";
  if (/grok|xai/.test(hay)) return "grok";
  return "other";
}

function parseEstimate(raw: unknown, max: number): CountEstimate {
  if (typeof raw === "number") return { value: num(raw, 0, max), confidence: "low" };
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const value = num(obj.value, 0, max);
  const confidence = pick(obj.confidence, CONF_VALS, value === null ? "unknown" : "low");
  return { value, confidence };
}

function normalizeMix<K extends string>(raw: unknown, keys: readonly K[], fallbackUniform: boolean): Record<K, number> {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const vals = keys.map((k) => Math.max(0, num(obj[k], 0, 100) ?? 0));
  const sum = vals.reduce((a, b) => a + b, 0);
  const out = {} as Record<K, number>;
  if (sum <= 0) {
    const each = fallbackUniform ? Math.floor(100 / keys.length) : 0;
    keys.forEach((k, i) => {
      out[k] = fallbackUniform && i === 0 ? 100 - each * (keys.length - 1) : each;
    });
    return out;
  }
  let running = 0;
  keys.forEach((k, i) => {
    if (i === keys.length - 1) {
      out[k] = Math.max(0, 100 - running);
    } else {
      const p = Math.round((vals[i] / sum) * 100);
      out[k] = p;
      running += p;
    }
  });
  return out;
}

function extractJsonObject(raw: string): Record<string, unknown> {
  let s = raw
    .trim()
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'");

  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) s = fenced[1].trim();

  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) {
    throw new Error("Could not find a JSON object in what you pasted. Make sure you copied the chatbot's full reply.");
  }
  let slice = s.slice(first, last + 1);
  slice = slice.replace(/,\s*([}\]])/g, "$1");

  const parsed = JSON.parse(slice);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected a JSON object from your chatbot.");
  }
  return parsed as Record<string, unknown>;
}

const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** Silently peek at chatbot & plan from pasted text so the UI auto-selects them immediately. */
export function peekMetaFromRaw(raw: string): { chatbot: ChatbotId | null; plan: PlanTier | null; planNote: string | null } {
  try {
    const root = extractJsonObject(raw);
    const metaR = rec(root.meta);
    if (!Object.keys(metaR).length) return { chatbot: null, plan: null, planNote: null };
    const chatbot = inferChatbotId(metaR.chatbot_self_id, metaR.chatbot_name_raw, metaR.model_note);
    const plan = pick(metaR.plan_tier, PLAN_VALS, "unknown");
    const planNote = metaR.plan_note ? str(metaR.plan_note, "", 32) : null;
    return { chatbot, plan, planNote };
  } catch {
    return { chatbot: null, plan: null, planNote: null };
  }
}

export function parseWrappedJson(raw: string): ParseResult {
  if (!raw.trim()) {
    return { ok: false, error: "Paste your chatbot's JSON reply first." };
  }

  let root: Record<string, unknown>;
  try {
    root = extractJsonObject(raw);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Invalid JSON";
    return {
      ok: false,
      error: `That reply wasn't valid JSON (${msg}). Use the "Copy quick fix prompt" button below and paste it back into your chatbot.`,
    };
  }

  const warnings: string[] = [];
  const metaR = rec(root.meta);
  const volR = rec(root.volume);
  const topR = rec(root.topics);
  const etqR = rec(root.etiquette_and_conflict);
  const emoR = rec(root.emotional_and_relationship);
  const idR = rec(root.wrapped_identity);
  const resR = rec(root.research_deep_signals);

  const sectionsPresent = [metaR, volR, topR, etqR, emoR, idR].filter((x) => Object.keys(x).length > 0).length;
  if (sectionsPresent < 2) {
    return {
      ok: false,
      error: "This JSON doesn't match the AI Wrapped format. Copy the prompt from Step 1 and paste it into your chatbot.",
    };
  }

  const coverage = pick(metaR.coverage, COVERAGE_VALS, "memory_only");
  const historyAccess = typeof metaR.history_access === "boolean" ? metaR.history_access : coverage !== "almost_none";
  const limitedHistory = coverage === "almost_none" || !historyAccess;
  if (limitedHistory) {
    warnings.push("Your chatbot reported very limited access to past chats — results may be sparse.");
  }

  const rawMonths = Array.isArray(volR.monthly_intensity) ? volR.monthly_intensity : [];
  const monthly_intensity = Array.from({ length: 12 }, (_, i) => num(rawMonths[i], 0, 10) ?? 0);
  const maxMonthVal = Math.max(...monthly_intensity);
  const derivedBusiest = maxMonthVal > 0 ? monthly_intensity.indexOf(maxMonthVal) + 1 : null;
  const busiest_month = num(volR.busiest_month, 1, 12) ?? derivedBusiest;

  const use_case_mix = normalizeMix(
    topR.use_case_mix,
    ["coding_tech", "studying_learning", "work_productivity", "writing_editing", "life_advice_venting", "creative_fun", "random_curiosity"] as const,
    false,
  );
  const rawTopics = Array.isArray(topR.top_topics) ? topR.top_topics : [];
  const top_topics: TopicItem[] = rawTopics
    .map((item) => {
      const t = rec(item);
      const name = str(t.name, "", 48);
      if (!name) return null;
      return {
        name,
        share_pct: num(t.share_pct, 1, 100) ?? 15,
        era_note: str(t.era_note, "", 80),
      };
    })
    .filter((x): x is TopicItem => !!x)
    .slice(0, 5);

  const evoR = rec(topR.year_evolution);

  const rawPrompts = Array.isArray(root.prompts_hall_of_fame) ? root.prompts_hall_of_fame : [];
  const prompts_hall_of_fame: PromptHighlight[] = rawPrompts
    .map((item, idx) => {
      const p = rec(item);
      const prompt_scrubbed = str(p.prompt_scrubbed ?? p.prompt, "", 340);
      if (!prompt_scrubbed) return null;
      const category = pick(p.category, CAT_VALS, CAT_VALS[idx % CAT_VALS.length]);
      const defaultLabel: Record<PromptCategory, string> = {
        favorite: "Favorite prompt",
        funniest: "Funniest moment",
        smartest: "Sharpest question",
        most_desperate: "Most desperate ask",
        most_unhinged: "Wildest curveball",
      };
      return {
        category,
        label: str(p.label, defaultLabel[category], 44),
        prompt_scrubbed,
        ai_commentary: str(p.ai_commentary, "Unforgettable 2026 moment.", 240),
        approx_month: str(p.approx_month, `${CURRENT_YEAR}`, 32),
      };
    })
    .filter((x): x is PromptHighlight => !!x)
    .slice(0, 6);

  const rawAwards = Array.isArray(idR.awards) ? idR.awards : [];
  const awards: WrappedAward[] = rawAwards
    .map((item) => {
      const a = rec(item);
      const title = str(a.title, "", 52);
      if (!title) return null;
      return {
        title,
        stat: str(a.stat, "Verified pattern", 52),
        reason: str(a.reason, "", 220),
      };
    })
    .filter((x): x is WrappedAward => !!x)
    .slice(0, 4);

  const triggers = (Array.isArray(etqR.frustration_triggers) ? etqR.frustration_triggers : [])
    .map((x) => str(x, "", 140))
    .filter(Boolean)
    .slice(0, 5);

  const multiR = rec(resR.multilingual_use);
  const secondaryLangs = (Array.isArray(multiR.secondary_languages) ? multiR.secondary_languages : [])
    .map((x) => str(x, "", 32))
    .filter(Boolean)
    .slice(0, 5);

  const chatbot_self_id = inferChatbotId(metaR.chatbot_self_id, metaR.chatbot_name_raw, metaR.model_note);

  const data: WrappedPayload = {
    schema_version: str(root.schema_version, SCHEMA_VERSION, 12),
    year: num(root.year, 2024, 2030) ?? CURRENT_YEAR,
    meta: {
      chatbot_self_id,
      chatbot_name_raw: metaR.chatbot_name_raw ? str(metaR.chatbot_name_raw, "", 40) : null,
      plan_tier: pick(metaR.plan_tier, PLAN_VALS, "unknown"),
      plan_note: metaR.plan_note ? str(metaR.plan_note, "", 36) : null,
      model_note: metaR.model_note ? str(metaR.model_note, "", 48) : null,
      primary_platform: pick(metaR.primary_platform, PLATFORM_VALS, "unknown"),
      memory_enabled: boolOrNull(metaR.memory_enabled),
      custom_instructions_detected: boolOrNull(metaR.custom_instructions_detected),
      history_access: historyAccess,
      coverage,
      earliest_month_seen: num(metaR.earliest_month_seen, 1, 12),
      latest_month_seen: num(metaR.latest_month_seen, 1, 12),
      honesty_note: str(metaR.honesty_note, "Generated from available chat history and memory.", 420),
    },
    volume: {
      chats_tier: pick(volR.chats_tier, CHATS_VALS, "unknown"),
      chats_estimate: parseEstimate(volR.chats_estimate, 100000),
      active_days_tier: pick(volR.active_days_tier, DAYS_VALS, "unknown"),
      active_days_estimate: parseEstimate(volR.active_days_estimate, 366),
      cadence: pick(volR.cadence, CADENCE_VALS, "unknown"),
      avg_session_depth: pick(volR.avg_session_depth, DEPTH_VALS, "unknown"),
      peak_time_of_day: pick(volR.peak_time_of_day, PEAK_VALS, "unknown"),
      late_night_frequency: pick(volR.late_night_frequency, FREQ5_VALS, "unknown"),
      weekday_vs_weekend: pick(volR.weekday_vs_weekend, WEEK_VALS, "unknown"),
      monthly_intensity,
      monthly_confidence: pick(volR.monthly_confidence, CONF_VALS, "unknown"),
      busiest_month,
      busiest_era_note: str(volR.busiest_era_note, "Your chats hit peak momentum here.", 320),
    },
    topics: {
      use_case_mix,
      top_topics,
      biggest_rabbit_hole: str(topR.biggest_rabbit_hole, "Too many side quests to pick just one.", 340),
      year_evolution: {
        early_2026: str(evoR.early_2026, "Finding your rhythm", 72),
        mid_2026: str(evoR.mid_2026, "Pushing deeper", 72),
        late_2026: str(evoR.late_2026, "Full momentum", 72),
        shift_summary: str(evoR.shift_summary, "Your prompts evolved from quick lookups to real collaboration.", 320),
      },
    },
    etiquette_and_conflict: {
      swearing_tier: pick(etqR.swearing_tier, SWEAR_VALS, "unknown"),
      swear_count_estimate: parseEstimate(etqR.swear_count_estimate, 50000),
      politeness_score: num(etqR.politeness_score, 0, 100),
      please_thanks_frequency: pick(etqR.please_thanks_frequency, FREQ5_ALT_VALS, "unknown"),
      apologized_to_ai: pick(etqR.apologized_to_ai, APOLOGY_VALS, "unknown"),
      argued_or_corrected: pick(etqR.argued_or_corrected, ARGUE_VALS, "unknown"),
      frustration_triggers: triggers,
      etiquette_verdict: str(etqR.etiquette_verdict, "Firm when it mattered, polite when it counted.", 320),
    },
    emotional_and_relationship: {
      relationship_role: pick(emoR.relationship_role, ROLE_VALS, "mixed"),
      relationship_nickname: emoR.relationship_nickname ? str(emoR.relationship_nickname, "", 48) : null,
      emotional_venting_frequency: pick(emoR.emotional_venting_frequency, FREQ5_VALS, "unknown"),
      life_decisions_delegated: pick(emoR.life_decisions_delegated, DECISIONS_VALS, "unknown"),
      anthropomorphism_score: num(emoR.anthropomorphism_score, 0, 100),
      validation_seeking: pick(emoR.validation_seeking, ["low", "moderate", "high", "unknown"] as const, "unknown"),
      vibe_split: normalizeMix(emoR.vibe_split, ["curious", "chaotic", "polite", "existential"] as const, true),
      relationship_summary: str(emoR.relationship_summary, "Equal parts co-pilot and sounding board.", 320),
    },
    prompts_hall_of_fame,
    wrapped_identity: {
      archetype_title: str(idR.archetype_title, "The Prompt Explorer", 56),
      archetype_emoji: str(idR.archetype_emoji, "✨", 8),
      archetype_tagline: str(idR.archetype_tagline, "One whole year of prompts, zero filter.", 200),
      contrast_pair: (() => {
        const cp = rec(idR.contrast_pair);
        const h = str(cp.highbrow, "", 96);
        const u = str(cp.unhinged, "", 96);
        return h && u ? { highbrow: h, unhinged: u } : null;
      })(),
      awards,
      final_verdict_letter: str(
        idR.final_verdict_letter,
        "You brought curiosity, urgency, and plenty of late-night questions to 2026. Here's to even sharper prompts next year.",
        520,
      ),
    },
    research_deep_signals: {
      dependency_vs_collaboration: pick(
        resR.dependency_vs_collaboration,
        ["mostly_delegates_full_work", "mixes_delegation_and_learning", "mostly_collaborates_and_learns", "pure_reference_lookup", "unknown"] as const,
        "unknown",
      ),
      critical_pushback_level: pick(
        resR.critical_pushback_level,
        ["blind_trust", "occasional_check", "frequent_fact_check", "skeptical_challenger", "unknown"] as const,
        "unknown",
      ),
      abandonment_or_rage_quit_rate: pick(resR.abandonment_or_rage_quit_rate, LMH_VALS, "unknown"),
      prompt_style: pick(
        resR.prompt_style,
        ["ultra_short_lazy", "conversational_casual", "structured_detailed", "iterative_engineer", "mixed", "unknown"] as const,
        "unknown",
      ),
      avg_prompt_length_tier: pick(
        resR.avg_prompt_length_tier,
        ["one_liner", "short_paragraph", "detailed_brief", "wall_of_text", "unknown"] as const,
        "unknown",
      ),
      roleplay_or_persona_use: pick(resR.roleplay_or_persona_use, ["never", "rare", "sometimes", "often", "unknown"] as const, "unknown"),
      multilingual_use: {
        primary_language: str(multiR.primary_language, "Unknown", 32),
        secondary_languages: secondaryLangs,
        code_switching: pick(multiR.code_switching, ["never", "rare", "sometimes", "often", "unknown"] as const, "unknown"),
      },
      self_correction_loops: pick(resR.self_correction_loops, LMH_VALS, "unknown"),
      broad_life_stage_inferred: pick(
        resR.broad_life_stage_inferred,
        ["student", "early_career", "mid_senior_pro", "founder_builder", "creative_researcher", "general_mixed", "unknown"] as const,
        "unknown",
      ),
      broad_domain_inferred: pick(
        resR.broad_domain_inferred,
        ["software_tech", "stem_other", "business_finance", "arts_media_writing", "health_life", "humanities_law", "everyday_general", "unknown"] as const,
        "unknown",
      ),
      ai_literacy_tier: pick(
        resR.ai_literacy_tier,
        ["beginner", "everyday_user", "power_user", "builder_developer", "unknown"] as const,
        "unknown",
      ),
      trust_calibration_note: str(resR.trust_calibration_note, "", 220),
    },
  };

  return { ok: true, data, warnings, limitedHistory };
}
