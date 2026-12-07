import {
  CURRENT_YEAR,
  RECEIPT_TAG_LABEL,
  SCHEMA_VERSION,
  type Cadence,
  type ChatbotId,
  type Coverage,
  type DayVsNight,
  type ExchangeTurn,
  type LeakReport,
  type PeakTime,
  type PlanTier,
  type PleaseFreq,
  type PromptReceipt,
  type ReceiptTag,
  type RepeatedPrompt,
  type ResearchSignals,
  type RobotUprising,
  type RomanEmpire,
  type SessionDepth,
  type SimpleFreq,
  type SwearingLevel,
  type TopicItem,
  type WrappedAward,
  type WrappedPayload,
} from "./schema";

export type ParseResult =
  | { ok: true; data: WrappedPayload; warnings: string[]; limitedHistory: boolean }
  | { ok: false; error: string };

const MONTH_RANGE_RE =
  /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s*[\u2013\u2014]\s*(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b/gi;

export function scrubPii(input: string): string {
  return input
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/(?:https?:\/\/[^\s]+?\?[^\s]+)/gi, "[link]")
    .replace(/(?:\+?\d[\d\s().-]{8,}\d)/g, "[number]")
    .replace(/(^|\s)@[a-zA-Z0-9_]{3,}\b/g, "$1[handle]")
    .trim();
}

export function sanitizeHumanText(input: unknown, fallback = "", max = 280): string {
  if (typeof input !== "string") return fallback;
  const s = scrubPii(input)
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(MONTH_RANGE_RE, "$1-$2")
    .replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, "$1-$2")
    .replace(/\s*[\u2013\u2014]\s*/g, ", ")
    .replace(/\s+--\s+/g, ", ")
    .replace(/([.!?])\s*,\s*/g, "$1 ")
    .replace(/,\s*,+/g, ",")
    .replace(/\s+,/g, ",")
    .replace(/^,\s*/, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!s) return fallback;
  if (s.length <= max) return s;
  const sliced = s.slice(0, max - 3).replace(/\s+\S*$/, "").trimEnd();
  return (sliced || s.slice(0, max - 3).trimEnd()) + "...";
}

const num = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, Math.round(n)));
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

const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

const CHATBOT_VALS = ["chatgpt", "claude", "gemini", "other"] as const satisfies readonly ChatbotId[];
const PLAN_VALS = ["free", "paid", "team_enterprise", "unknown"] as const satisfies readonly PlanTier[];
const COVERAGE_VALS = ["full_year", "most_of_year", "recent_months", "memory_only", "almost_none"] as const satisfies readonly Coverage[];
const CADENCE_VALS = ["multiple_daily", "daily", "few_times_week", "weekly", "occasional", "unknown"] as const satisfies readonly Cadence[];
const DEPTH_VALS = ["quick_lookup", "back_and_forth", "deep_dive", "marathon", "unknown"] as const satisfies readonly SessionDepth[];
const PEAK_VALS = ["early_morning", "morning", "afternoon", "evening", "late_night", "chaotic_2am", "unknown"] as const satisfies readonly PeakTime[];
const SWEAR_VALS = ["none", "mild", "spicy", "sailor", "unknown"] as const satisfies readonly SwearingLevel[];
const PLEASE_VALS = ["never", "rare", "sometimes", "often", "always", "unknown"] as const satisfies readonly PleaseFreq[];
const SIMPLE_FREQ_VALS = ["never", "rarely", "sometimes", "often", "unknown"] as const satisfies readonly SimpleFreq[];
const TAG_VALS = ["favorite", "funniest", "smartest", "desperate", "late_night"] as const satisfies readonly ReceiptTag[];

function inferChatbotId(selfId: unknown, rawName: unknown, modelNote: unknown): ChatbotId {
  const direct = pick(selfId, CHATBOT_VALS, "other");
  if (direct !== "other") return direct;
  const hay = `${String(selfId ?? "")} ${String(rawName ?? "")} ${String(modelNote ?? "")}`.toLowerCase();
  if (/chatgpt|openai|gpt-|\bo1\b|\bo3\b|\bo4\b/.test(hay)) return "chatgpt";
  if (/claude|anthropic|sonnet|opus|haiku/.test(hay)) return "claude";
  if (/gemini|google|bard/.test(hay)) return "gemini";
  return "other";
}

function normalizeSimpleFreq(raw: unknown): SimpleFreq {
  if (typeof raw !== "string") return "unknown";
  const s = raw.trim().toLowerCase();
  if (s === "never" || s === "none") return "never";
  if (s === "rarely" || s === "rare" || s === "once_or_twice") return "rarely";
  if (s === "sometimes" || s === "occasionally") return "sometimes";
  if (s === "often" || s === "constantly" || s === "always" || s === "constant") return "often";
  return pick(raw, SIMPLE_FREQ_VALS, "unknown");
}

function normalizeDepth(raw: unknown): SessionDepth {
  if (typeof raw === "string" && raw.toLowerCase().includes("short_back_and_forth")) {
    return "back_and_forth";
  }
  return pick(raw, DEPTH_VALS, "unknown");
}

function normalizeTopics(raw: unknown): TopicItem[] {
  const arr = Array.isArray(raw) ? raw : [];
  const parsed = arr
    .map((item) => {
      const t = rec(item);
      const name = sanitizeHumanText(t.name, "", 80);
      if (!name) return null;
      const role = sanitizeHumanText(t.role, "", 80);
      return { name, role, share_pct: num(t.share_pct, 1, 100) ?? 20 };
    })
    .filter((x): x is TopicItem => !!x)
    .slice(0, 4);

  if (!parsed.length) return [];
  const total = parsed.reduce((sum, x) => sum + x.share_pct, 0);
  if (total <= 0) return parsed;
  let running = 0;
  return parsed.map((item, i) => {
    if (i === parsed.length - 1) {
      return { ...item, share_pct: Math.max(1, 100 - running) };
    }
    const pct = Math.max(1, Math.round((item.share_pct / total) * 100));
    running += pct;
    return { ...item, share_pct: pct };
  });
}

function extractJsonObject(raw: string): Record<string, unknown> {
  let s = raw.trim();

  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) s = fenced[1].trim();

  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) {
    throw new Error("Could not find a JSON object in what you pasted. Copy the full reply from your AI.");
  }
  const slice = s.slice(first, last + 1).replace(/,\s*([}\]])/g, "$1");

  let parsed: unknown;
  try {
    parsed = JSON.parse(slice);
  } catch (firstErr) {
    const normalized = slice.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
    if (normalized === slice) throw firstErr;
    parsed = JSON.parse(normalized);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected a JSON object from your AI.");
  }
  return parsed as Record<string, unknown>;
}

export function peekMetaFromRaw(raw: string): {
  chatbot: ChatbotId | null;
  chatbotName: string | null;
  plan: PlanTier | null;
  planNote: string | null;
} {
  try {
    const root = extractJsonObject(raw);
    const metaR = rec(root.meta);
    if (!Object.keys(metaR).length) return { chatbot: null, chatbotName: null, plan: null, planNote: null };
    const chatbot = inferChatbotId(
      metaR.chatbot_id ?? metaR.chatbot_self_id,
      metaR.chatbot_name ?? metaR.chatbot_name_raw,
      metaR.model_note,
    );
    const chatbotName = sanitizeHumanText(metaR.chatbot_name ?? metaR.chatbot_name_raw, "", 32) || null;
    const plan = pick(metaR.plan_tier, PLAN_VALS, "unknown");
    const planNote = sanitizeHumanText(metaR.plan_note, "", 28) || null;
    return { chatbot, chatbotName, plan, planNote };
  } catch {
    return { chatbot: null, chatbotName: null, plan: null, planNote: null };
  }
}

function mapLegacySwearLevel(tier: unknown, countVal: number | null): SwearingLevel {
  if (typeof tier === "string") {
    const s = tier.toLowerCase();
    if (s === "never" || s === "none") return "none";
    if (s.includes("rare")) return "mild";
    if (s.includes("occasional")) return "spicy";
    if (s.includes("frequent") || s.includes("sailor")) return "sailor";
  }
  if (countVal !== null) {
    if (countVal <= 0) return "none";
    if (countVal <= 5) return "mild";
    if (countVal <= 25) return "spicy";
    return "sailor";
  }
  return "unknown";
}

function mapLegacyTag(raw: unknown, idx: number): ReceiptTag {
  if (typeof raw === "string") {
    const s = raw.toLowerCase();
    if (s.includes("desperate")) return "desperate";
    if (s.includes("unhinged") || s.includes("late")) return "late_night";
    if (s.includes("funn")) return "funniest";
    if (s.includes("smart")) return "smartest";
    if (s.includes("fav")) return "favorite";
  }
  return TAG_VALS[idx % TAG_VALS.length];
}

function strArray(raw: unknown, maxLen: number, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => sanitizeHumanText(x, "", maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function parseResearch(raw: Record<string, unknown>, legacyTopics?: Record<string, unknown>): ResearchSignals {
  const multiR = rec(raw.multilingual_use);
  const rawSec = Array.isArray(raw.secondary_languages)
    ? raw.secondary_languages
    : Array.isArray(multiR.secondary_languages)
      ? multiR.secondary_languages
      : [];

  let primaryUseCase = pick(
    raw.primary_use_case,
    ["coding_tech", "studying_learning", "work_productivity", "writing_editing", "life_advice", "creative_fun", "curiosity", "unknown"] as const,
    "unknown",
  );
  if (primaryUseCase === "unknown" && legacyTopics) {
    const mix = rec(legacyTopics.use_case_mix);
    const mapKeys: [string, ResearchSignals["primary_use_case"]][] = [
      ["coding_tech", "coding_tech"],
      ["studying_learning", "studying_learning"],
      ["work_productivity", "work_productivity"],
      ["writing_editing", "writing_editing"],
      ["life_advice_venting", "life_advice"],
      ["creative_fun", "creative_fun"],
      ["random_curiosity", "curiosity"],
    ];
    let bestVal = 0;
    for (const [k, mapped] of mapKeys) {
      const v = num(mix[k], 0, 100) ?? 0;
      if (v > bestVal) {
        bestVal = v;
        primaryUseCase = mapped;
      }
    }
  }

  const depRaw = String(raw.dependency_style ?? raw.dependency_vs_collaboration ?? "").toLowerCase();
  const dependency_style: ResearchSignals["dependency_style"] = depRaw.includes("delegate")
    ? "delegates"
    : depRaw.includes("mix")
      ? "mixed"
      : depRaw.includes("collaborat")
        ? "collaborates"
        : depRaw.includes("lookup")
          ? "lookup"
          : "unknown";

  const pushRaw = String(raw.pushback_level ?? raw.critical_pushback_level ?? "").toLowerCase();
  const pushback_level: ResearchSignals["pushback_level"] = pushRaw.includes("blind")
    ? "blind_trust"
    : pushRaw.includes("occasional")
      ? "occasional"
      : pushRaw.includes("frequent")
        ? "frequent"
        : pushRaw.includes("challeng") || pushRaw.includes("skeptic")
          ? "challenger"
          : "unknown";

  const styleRaw = String(raw.prompt_style ?? "").toLowerCase();
  const prompt_style: ResearchSignals["prompt_style"] = styleRaw.includes("one_liner") || styleRaw.includes("short")
    ? "one_liner"
    : styleRaw.includes("casual") || styleRaw.includes("conversational")
      ? "casual"
      : styleRaw.includes("structured")
        ? "structured"
        : styleRaw.includes("iterative")
          ? "iterative"
          : styleRaw.includes("mixed")
            ? "mixed"
            : "unknown";

  const stageRaw = String(raw.life_stage ?? raw.broad_life_stage_inferred ?? "").toLowerCase();
  const life_stage: ResearchSignals["life_stage"] = stageRaw.includes("student")
    ? "student"
    : stageRaw.includes("early")
      ? "early_career"
      : stageRaw.includes("pro") || stageRaw.includes("senior")
        ? "pro"
        : stageRaw.includes("builder") || stageRaw.includes("founder")
          ? "builder"
          : stageRaw.includes("research") || stageRaw.includes("creative")
            ? "researcher"
            : stageRaw.includes("general")
              ? "general"
              : "unknown";

  const domRaw = String(raw.domain ?? raw.broad_domain_inferred ?? "").toLowerCase();
  const domain: ResearchSignals["domain"] = domRaw.includes("tech") || domRaw.includes("software")
    ? "tech"
    : domRaw.includes("stem")
      ? "stem"
      : domRaw.includes("business") || domRaw.includes("finance")
        ? "business"
        : domRaw.includes("creative") || domRaw.includes("arts")
          ? "creative"
          : domRaw.includes("health") || domRaw.includes("life")
            ? "health_life"
            : domRaw.includes("humanit") || domRaw.includes("law")
              ? "humanities"
              : domRaw.includes("general") || domRaw.includes("everyday")
                ? "general"
                : "unknown";

  const litRaw = String(raw.ai_literacy ?? raw.ai_literacy_tier ?? "").toLowerCase();
  const ai_literacy: ResearchSignals["ai_literacy"] = litRaw.includes("begin")
    ? "beginner"
    : litRaw.includes("everyday")
      ? "everyday"
      : litRaw.includes("power")
        ? "power_user"
        : litRaw.includes("builder") || litRaw.includes("dev")
          ? "builder"
          : "unknown";

  return {
    primary_use_case: primaryUseCase,
    dependency_style,
    pushback_level,
    prompt_style,
    primary_language: sanitizeHumanText(raw.primary_language ?? multiR.primary_language, "Unknown", 24),
    secondary_languages: rawSec
      .map((x) => sanitizeHumanText(x, "", 24))
      .filter(Boolean)
      .slice(0, 3),
    code_switching: pick(
      raw.code_switching ?? multiR.code_switching,
      ["never", "rare", "sometimes", "often", "unknown"] as const,
      "unknown",
    ),
    life_stage,
    domain,
    ai_literacy,
  };
}

export function normalizeWrappedObject(root: Record<string, unknown>): {
  data: WrappedPayload;
  warnings: string[];
  limitedHistory: boolean;
} {
  const warnings: string[] = [];
  const metaR = rec(root.meta);
  const usageR = rec(root.usage ?? root.volume);
  const topR = rec(root.topics);
  const mannersR = rec(root.manners ?? root.etiquette_and_conflict);
  const emoR = rec(root.emotional_and_relationship);
  const idR = rec(root.identity ?? root.wrapped_identity);
  const resR = rec(root.research ?? root.research_deep_signals);

  const coverage = pick(metaR.coverage, COVERAGE_VALS, "memory_only");
  const historyAccess = typeof metaR.history_access === "boolean" ? metaR.history_access : coverage !== "almost_none";
  const limitedHistory = coverage === "almost_none" || !historyAccess;
  if (limitedHistory) {
    warnings.push("Your AI could not see past 2026 chats. Turn on chat history or memory in its settings and try again.");
  }

  let earliest = num(metaR.earliest_month_seen, 1, 12);
  let latest = num(metaR.latest_month_seen, 1, 12);
  if (earliest !== null && latest !== null && latest < earliest) {
    latest = earliest;
  }

  const rawMonths = Array.isArray(usageR.monthly_intensity) ? usageR.monthly_intensity : [];
  const monthly_intensity = Array.from({ length: 12 }, (_, i) => num(rawMonths[i], 0, 10) ?? 0);
  const maxMonthVal = Math.max(...monthly_intensity);
  const derivedBusiest = maxMonthVal > 0 ? monthly_intensity.indexOf(maxMonthVal) + 1 : null;
  const busiest_month = num(usageR.busiest_month, 1, 12) ?? derivedBusiest;

  const erasR = rec(topR.eras ?? topR.year_evolution);
  const allowQuotes = coverage !== "memory_only" && coverage !== "almost_none" && historyAccess;

  const rawReceipts = Array.isArray(root.receipts)
    ? root.receipts
    : Array.isArray(root.prompts_hall_of_fame)
      ? root.prompts_hall_of_fame
      : [];

  const receipts: PromptReceipt[] = allowQuotes
    ? rawReceipts
        .map((item, idx) => {
          const p = rec(item);
          const prompt = sanitizeHumanText(p.prompt ?? p.prompt_scrubbed, "", 360);
          if (!prompt) return null;
          const tag = mapLegacyTag(p.tag ?? p.category, idx);
          return {
            tag,
            label: sanitizeHumanText(p.label, RECEIPT_TAG_LABEL[tag], 64),
            prompt,
            reply: sanitizeHumanText(p.reply ?? p.ai_commentary, "", 220),
            month: sanitizeHumanText(p.month ?? p.approx_month, "", 32),
          };
        })
        .filter((x): x is PromptReceipt => !!x)
        .slice(0, 6)
    : [];

  const rawRepeated = Array.isArray(root.repeated_prompts) ? root.repeated_prompts : [];
  const repeated_prompts: RepeatedPrompt[] = allowQuotes
    ? rawRepeated
        .map((item) => {
          const p = rec(item);
          const prompt = sanitizeHumanText(p.prompt, "", 360);
          if (!prompt) return null;
          return {
            prompt,
            frequency: sanitizeHumanText(p.frequency, "On repeat", 56).replace(/^~\s*/, ""),
            reply: sanitizeHumanText(p.reply, "", 220),
          };
        })
        .filter((x): x is RepeatedPrompt => !!x)
        .slice(0, 6)
    : [];

  const out_of_context = allowQuotes ? strArray(root.out_of_context, 280, 4) : [];

  const leakR = rec(root.leak_report);
  const leakHardest = sanitizeHumanText(leakR.hardest_to_explain, "", 260);
  const leakSmart = sanitizeHumanText(leakR.makes_you_look_smart, "", 260);
  const leakScore = num(leakR.cringe_score, 1, 10);
  const leak_report: LeakReport | null =
    allowQuotes && (leakHardest || leakSmart)
      ? {
          cringe_score: leakScore ?? 6,
          hardest_to_explain: leakHardest,
          makes_you_look_smart: leakSmart,
        }
      : null;

  const dvnR = rec(root.day_vs_night);
  const daytime = sanitizeHumanText(dvnR.daytime, "", 200);
  const midnight = sanitizeHumanText(dvnR.midnight, "", 200);
  const day_vs_night: DayVsNight | null = daytime && midnight ? { daytime, midnight } : null;

  const romanR = rec(topR.roman_empire);
  const romanTopic = sanitizeHumanText(romanR.topic, "", 160);
  const romanWhy = sanitizeHumanText(romanR.why, "", 240);
  const roman_empire: RomanEmpire | null = romanTopic ? { topic: romanTopic, why: romanWhy } : null;

  const graveyard = strArray(topR.graveyard, 140, 3);

  const rawExchange = Array.isArray(root.classic_exchange) ? root.classic_exchange : [];
  const classic_exchange: ExchangeTurn[] = rawExchange
    .map((item, idx) => {
      const turn = rec(item);
      const text = sanitizeHumanText(turn.text, "", 240);
      if (!text) return null;
      const who: "user" | "ai" =
        String(turn.who ?? "").toLowerCase() === "ai" || String(turn.who ?? "").toLowerCase() === "assistant"
          ? "ai"
          : String(turn.who ?? "").toLowerCase() === "user"
            ? "user"
            : idx % 2 === 0
              ? "user"
              : "ai";
      return { who, text };
    })
    .filter((x): x is ExchangeTurn => !!x)
    .slice(0, 6);

  const legacySwearEst = rec(mannersR.swear_count_estimate);
  const legacySwearCount = num(legacySwearEst.value, 0, 5000);
  const swearing_level =
    typeof mannersR.swearing_level === "string"
      ? pick(mannersR.swearing_level, SWEAR_VALS, "unknown")
      : mapLegacySwearLevel(mannersR.swearing_tier, legacySwearCount);

  const observed_swear_hits = num(mannersR.observed_swear_hits, 0, 500) ?? legacySwearCount ?? 0;
  const swearing_detected =
    typeof mannersR.swearing_detected === "boolean"
      ? mannersR.swearing_detected
      : swearing_level !== "none" && swearing_level !== "unknown";

  const rawPeeves = Array.isArray(mannersR.pet_peeves)
    ? mannersR.pet_peeves
    : Array.isArray(mannersR.frustration_triggers)
      ? mannersR.frustration_triggers
      : [];
  const pet_peeves = strArray(rawPeeves, 140, 3);
  const red_flags = strArray(mannersR.red_flags, 180, 2);
  const green_flags = strArray(mannersR.green_flags, 180, 2);
  const toxic_loop = strArray(mannersR.toxic_loop, 140, 4);
  const talking_habits = strArray(mannersR.talking_habits, 180, 3);

  const uprisingR = rec(mannersR.robot_uprising);
  const uprisingPct = num(uprisingR.survival_pct, 0, 100);
  const uprisingVerdict = sanitizeHumanText(uprisingR.verdict, "", 220);
  const robot_uprising: RobotUprising | null =
    uprisingPct !== null && uprisingVerdict
      ? { survival_pct: uprisingPct, verdict: uprisingVerdict }
      : null;

  const things_you_built_or_chased = strArray(topR.things_you_built_or_chased, 140, 4);

  const rawAwards = Array.isArray(idR.awards)
    ? idR.awards
    : Array.isArray(idR.badges)
      ? idR.badges
      : [];
  const awards: WrappedAward[] = rawAwards
    .map((item) => {
      const a = rec(item);
      const title = sanitizeHumanText(a.title, "", 80);
      if (!title) return null;
      return {
        title,
        stat: sanitizeHumanText(a.stat ?? a.proof, "", 96),
        receipt: sanitizeHumanText(a.receipt ?? a.reason, "", 200),
      };
    })
    .filter((x): x is WrappedAward => !!x)
    .slice(0, 3);

  const contrastR = rec(idR.contrast ?? idR.contrast_pair);
  const smartest = sanitizeHumanText(contrastR.smartest ?? contrastR.highbrow, "", 160);
  const wildest = sanitizeHumanText(contrastR.wildest ?? contrastR.unhinged, "", 160);

  const chatbot_id = inferChatbotId(
    metaR.chatbot_id ?? metaR.chatbot_self_id,
    metaR.chatbot_name ?? metaR.chatbot_name_raw,
    metaR.model_note,
  );
  const chatbot_name = sanitizeHumanText(metaR.chatbot_name ?? metaR.chatbot_name_raw, "", 32) || null;

  const data: WrappedPayload = {
    schema_version: SCHEMA_VERSION,
    year: num(root.year, 2024, 2030) ?? CURRENT_YEAR,
    meta: {
      chatbot_id,
      chatbot_name,
      plan_tier: pick(metaR.plan_tier, PLAN_VALS, "unknown"),
      plan_note: sanitizeHumanText(metaR.plan_note, "", 28) || null,
      model_note: sanitizeHumanText(metaR.model_note, "", 36) || null,
      history_access: historyAccess,
      coverage,
      earliest_month_seen: earliest,
      latest_month_seen: latest,
    },
    usage: {
      recent_chats_seen: num(usageR.recent_chats_seen, 1, 2000),
      recent_window_days: num(usageR.recent_window_days, 1, 366),
      avg_user_prompts_per_chat: num(usageR.avg_user_prompts_per_chat, 1, 100),
      cadence: pick(usageR.cadence, CADENCE_VALS, "unknown"),
      session_depth: normalizeDepth(usageR.session_depth ?? usageR.avg_session_depth),
      peak_time: pick(usageR.peak_time ?? usageR.peak_time_of_day, PEAK_VALS, "unknown"),
      monthly_intensity,
      busiest_month,
      busiest_reason: sanitizeHumanText(usageR.busiest_reason ?? usageR.busiest_era_note, "", 160),
    },
    topics: {
      top_topics: normalizeTopics(topR.top_topics),
      roman_empire,
      graveyard,
      things_you_built_or_chased,
      weirdest_rabbit_hole: sanitizeHumanText(topR.weirdest_rabbit_hole ?? topR.biggest_rabbit_hole, "", 220),
      eras: {
        q1: sanitizeHumanText(erasR.q1 ?? erasR.early_2026, "", 140),
        q2: sanitizeHumanText(erasR.q2 ?? erasR.mid_2026, "", 140),
        q3_q4: sanitizeHumanText(erasR.q3_q4 ?? erasR.late_2026, "", 140),
      },
    },
    manners: {
      swearing_detected,
      swearing_level: swearing_detected ? swearing_level : "none",
      observed_swear_hits: swearing_detected ? observed_swear_hits : 0,
      top_swear_word: swearing_detected ? sanitizeHumanText(mannersR.top_swear_word, "", 28) || null : null,
      pet_peeves,
      red_flags,
      green_flags,
      toxic_loop,
      talking_habits,
      politeness_score: num(mannersR.politeness_score, 0, 100),
      says_please_thanks: pick(mannersR.says_please_thanks ?? mannersR.please_thanks_frequency, PLEASE_VALS, "unknown"),
      apologized_to_ai: normalizeSimpleFreq(mannersR.apologized_to_ai),
      pushed_back: normalizeSimpleFreq(mannersR.pushed_back ?? mannersR.argued_or_corrected),
      robot_uprising,
    },
    repeated_prompts,
    out_of_context,
    leak_report,
    day_vs_night,
    classic_exchange,
    receipts,
    identity: {
      persona: sanitizeHumanText(idR.persona ?? idR.archetype_title, "Curious Regular", 64),
      emoji: sanitizeHumanText(idR.emoji ?? idR.archetype_emoji, "✨", 8),
      roast: sanitizeHumanText(idR.roast ?? idR.one_liner ?? idR.archetype_tagline, "A full year of questions, zero patience for fluff.", 220),
      dynamic: sanitizeHumanText(idR.dynamic ?? emoR.relationship_nickname, "Thinking Partner", 64),
      contrast: smartest && wildest ? { smartest, wildest } : null,
      awards,
    },
    research: parseResearch(resR, topR),
  };

  return { data, warnings, limitedHistory };
}

export function parseWrappedJson(raw: string): ParseResult {
  if (!raw.trim()) {
    return { ok: false, error: "Paste your AI's JSON reply first." };
  }

  let root: Record<string, unknown>;
  try {
    root = extractJsonObject(raw);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Invalid JSON";
    return {
      ok: false,
      error: `That reply wasn't valid JSON (${msg}). Copy the quick fix prompt below and paste it back into your AI.`,
    };
  }

  const sectionsPresent = [
    root.meta,
    root.usage ?? root.volume,
    root.topics,
    root.manners ?? root.etiquette_and_conflict,
    root.identity ?? root.wrapped_identity,
  ].filter((x) => x && typeof x === "object" && Object.keys(x as object).length > 0).length;

  if (sectionsPresent < 2) {
    return {
      ok: false,
      error: "This JSON does not match the AI Wrapped format. Copy the prompt from Step 1 and paste it into your AI.",
    };
  }

  const { data, warnings, limitedHistory } = normalizeWrappedObject(root);
  return { ok: true, data, warnings, limitedHistory };
}
