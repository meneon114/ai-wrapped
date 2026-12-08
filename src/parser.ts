import {
  CURRENT_YEAR,
  ISO_LANGUAGE_NAMES,
  PROMPT_VERSION,
  RECEIPT_TAG_LABEL,
  SCHEMA_VERSION,
  type Cadence,
  type ChatbotId,
  type CollaborationMode,
  type ContextMix,
  type Coverage,
  type DayVsNight,
  type EmotionalReliance,
  type ExchangeTurn,
  type IntentMix,
  type LeakReport,
  type ModelFamily,
  type PeakTime,
  type PlanTier,
  type PleaseFreq,
  type PromptReceipt,
  type ReceiptTag,
  type RepeatedPrompt,
  type ResearchSignals,
  type RetrievalMethod,
  type RobotUprising,
  type RomanEmpire,
  type SessionDepth,
  type SimpleFreq,
  type SwearingLevel,
  type TopicCategory,
  type TopicItem,
  type VerificationHabit,
  type WrappedAward,
  type WrappedPayload,
} from "./schema";

export type ParseResult =
  | { ok: true; data: WrappedPayload; warnings: string[]; limitedHistory: boolean; sparseHistory: boolean }
  | { ok: false; error: string };

const MAX_RAW_CHARS = 120_000;
const MAX_OBJECT_KEYS = 80;
const MAX_ARRAY_LEN = 30;

const MONTH_RANGE_RE =
  /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s*[\u2013\u2014]\s*(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b/gi;

// Bounded linear-time regexes (zero nested quantifiers, safe inside 10ms Cloudflare Worker Free CPU limit)
const EMAIL_RE = /[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){1,4}/g;
const QUERY_URL_RE = /https?:\/\/[^\s?]{1,200}\?[^\s]{1,400}/gi;
const API_KEY_RE = /\b(?:sk-[A-Za-z0-9_-]{16,80}|AIza[0-9A-Za-z_-]{20,60}|ghp_[A-Za-z0-9]{20,60}|gho_[A-Za-z0-9]{20,60})\b/g;
const BD_MOBILE_RE = /(?:\+?88)?\b01[3-9]\d{8}\b/g;
const BD_NID_RE = /\b(?:\d{10}|\d{13}|\d{17})\b/g;
const INTL_PHONE_RE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]\d{3,4}\b/g;
const HANDLE_RE = /(^|\s)@[A-Za-z0-9_]{3,32}\b/g;

// Crisis & high-sensitivity free-text blocklist (client-side Tier 2 safeguard)
const CRISIS_PATTERNS = [
  /\b(kill\s+myself|commit\s+suicide|suicidal|end\s+my\s+life|self[- ]?harm|cut\s+myself|overdose\s+on)\b/i,
  /\b(how\s+to\s+make\s+a\s+bomb|buy\s+illegal\s+drugs|hack\s+into\s+someone|doxx?\s+someone)\b/i,
  /\b(diagnosed\s+with\s+(?:cancer|hiv|bipolar|schizophrenia|borderline|depression)|my\s+prescription\s+for)\b/i,
];

export function containsCrisisOrSensitiveText(input: string): boolean {
  if (!input) return false;
  const bounded = input.slice(0, 800);
  return CRISIS_PATTERNS.some((re) => re.test(bounded));
}

export function scrubPiiWithCount(input: string, maxInput = 1200): { text: string; hits: number } {
  let out = input.slice(0, maxInput);
  let hits = 0;

  const replaceCount = (re: RegExp, replacement: string) => {
    out = out.replace(re, (...args) => {
      hits += 1;
      if (replacement === "$1[handle]") {
        return `${args[1] as string}[handle]`;
      }
      return replacement;
    });
  };

  if (out.includes("@")) {
    replaceCount(EMAIL_RE, "[email]");
    replaceCount(HANDLE_RE, "$1[handle]");
  }
  if (out.includes("http") && out.includes("?")) {
    replaceCount(QUERY_URL_RE, "[link]");
  }
  if (out.includes("sk-") || out.includes("AIza") || out.includes("ghp_") || out.includes("gho_")) {
    replaceCount(API_KEY_RE, "[secret]");
  }
  if (/\d/.test(out)) {
    replaceCount(BD_MOBILE_RE, "[phone]");
    replaceCount(BD_NID_RE, "[id]");
    replaceCount(INTL_PHONE_RE, "[phone]");
  }

  return { text: out.trim(), hits };
}

export function scrubPii(input: string, maxInput = 1200): string {
  return scrubPiiWithCount(input, maxInput).text;
}

export function stripOuterQuotes(s: string): string {
  let out = s.trim();
  while (out.length >= 2) {
    const first = out[0];
    const last = out[out.length - 1];
    const isDouble = (first === '"' && last === '"') || (first === "\u201C" && last === "\u201D");
    const isSingle = (first === "'" && last === "'") || (first === "\u2018" && last === "\u2019");
    if (!isDouble && !isSingle) break;
    const inner = out.slice(1, -1).trim();
    if (!inner) break;
    if (isDouble && inner.includes('"')) break;
    if (isSingle && inner.includes("'")) break;
    out = inner;
  }
  return out;
}

export function sanitizeHumanText(input: unknown, fallback = "", max = 280): string {
  if (typeof input !== "string") return fallback;
  // Pre-slice BEFORE scrubbing to guarantee O(1)-bounded CPU time under adversarial inputs
  const preSliced = input.slice(0, Math.max(64, max * 3));
  const s = scrubPii(preSliced, Math.max(64, max * 3))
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

const GENERIC_NAME_BLOCKLIST = new Set([
  "user",
  "unknown",
  "n/a",
  "na",
  "none",
  "null",
  "anonymous",
  "anon",
  "[name]",
  "friend",
  "me",
  "you",
  "human",
  "default",
  "guest",
]);

export function sanitizeDisplayName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const raw = input.slice(0, 64).trim();
  if (!raw) return null;
  const { text, hits } = scrubPiiWithCount(raw, 64);
  if (hits > 0 || text.includes("[email]") || text.includes("[handle]") || text.includes("[phone]") || text.includes("[id]")) {
    return null;
  }
  const cleaned = stripOuterQuotes(text)
    .replace(/[\u2013\u2014]/g, " ")
    .replace(/[@<>`{}[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 22)
    .trim();

  if (!cleaned || cleaned.length < 2) return null;
  if (GENERIC_NAME_BLOCKLIST.has(cleaned.toLowerCase())) return null;
  // Reject instructional placeholder echoes from the prompt template
  if (/first name|nickname|clearly known|else null/i.test(cleaned)) return null;
  return cleaned;
}

const num = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, Math.round(n)));
};

const rawNum = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

function normKey(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.slice(0, 80).trim().toLowerCase().replace(/[\s/-]+/g, "_").replace(/[^a-z0-9_]/g, "");
}

/** Strict exact-match + explicit synonym map lookup (zero fuzzy .includes() bugs). */
function pickExact<T extends string>(
  v: unknown,
  allowed: readonly T[],
  fallback: T,
  synonyms?: Readonly<Record<string, T>>,
): T {
  const k = normKey(v);
  if (!k) return fallback;
  if ((allowed as readonly string[]).includes(k)) return k as T;
  if (synonyms && Object.prototype.hasOwnProperty.call(synonyms, k)) {
    return synonyms[k];
  }
  return fallback;
}

const rec = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const obj = v as Record<string, unknown>;
  const keys = Object.keys(obj);
  if (keys.length <= MAX_OBJECT_KEYS) return obj;
  const bounded: Record<string, unknown> = {};
  for (let i = 0; i < MAX_OBJECT_KEYS; i++) {
    bounded[keys[i]] = obj[keys[i]];
  }
  return bounded;
};

const arrSlice = (v: unknown, max = MAX_ARRAY_LEN): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);

const CHATBOT_VALS = ["chatgpt", "claude", "gemini", "other"] as const satisfies readonly ChatbotId[];
const PLAN_VALS = ["free", "paid", "team_enterprise", "unknown"] as const satisfies readonly PlanTier[];
const COVERAGE_VALS = ["full_year", "most_of_year", "recent_months", "memory_only", "almost_none"] as const satisfies readonly Coverage[];
const RETRIEVAL_VALS = [
  "full_search_tools",
  "partial_search",
  "saved_memory_only",
  "current_context_only",
  "unknown",
] as const satisfies readonly RetrievalMethod[];
const MODEL_FAMILY_VALS = [
  "gpt_4o",
  "gpt_4_1",
  "gpt_5",
  "o_series",
  "claude_sonnet",
  "claude_opus",
  "claude_haiku",
  "gemini_pro",
  "gemini_flash",
  "other",
  "unknown",
] as const satisfies readonly ModelFamily[];
const CADENCE_VALS = ["multiple_daily", "daily", "few_times_week", "weekly", "occasional", "unknown"] as const satisfies readonly Cadence[];
const DEPTH_VALS = ["quick_lookup", "back_and_forth", "deep_dive", "marathon", "unknown"] as const satisfies readonly SessionDepth[];
const PEAK_VALS = ["early_morning", "morning", "afternoon", "evening", "late_night", "chaotic_2am", "unknown"] as const satisfies readonly PeakTime[];
const SWEAR_VALS = ["none", "mild", "spicy", "sailor", "unknown"] as const satisfies readonly SwearingLevel[];
const PLEASE_VALS = ["never", "rare", "sometimes", "often", "always", "unknown"] as const satisfies readonly PleaseFreq[];
const SIMPLE_FREQ_VALS = ["never", "rarely", "sometimes", "often", "unknown"] as const satisfies readonly SimpleFreq[];
const TAG_VALS = ["favorite", "funniest", "smartest", "desperate", "late_night"] as const satisfies readonly ReceiptTag[];
const TOPIC_CAT_VALS = [
  "coding_swe",
  "academics_stem",
  "writing_comms",
  "work_ops_biz",
  "health_life",
  "creative_media",
  "personal_emotion",
  "general_curiosity",
  "other",
  "unknown",
] as const satisfies readonly TopicCategory[];
const COLLAB_VALS = [
  "directive_automation",
  "task_iteration",
  "learning_exploration",
  "validation_review",
  "mixed",
  "unknown",
] as const satisfies readonly CollaborationMode[];
const EMO_VALS = ["none", "occasional_venting", "companion_like", "personal_counsel", "unknown"] as const satisfies readonly EmotionalReliance[];
const VERIFY_VALS = [
  "accepts_as_is",
  "spot_checks",
  "cross_checks_sources",
  "tests_and_iterates",
  "unknown",
] as const satisfies readonly VerificationHabit[];
const USE_CASE_VALS = [
  "coding_tech",
  "studying_learning",
  "work_productivity",
  "writing_editing",
  "life_advice",
  "creative_fun",
  "curiosity",
  "unknown",
] as const;
const PUSHBACK_VALS = ["blind_trust", "occasional", "frequent", "challenger", "unknown"] as const;
const PROMPT_STYLE_VALS = ["one_liner", "casual", "structured", "iterative", "mixed", "unknown"] as const;
const CODE_SWITCH_VALS = ["never", "rare", "sometimes", "often", "unknown"] as const;
const LIFE_STAGE_VALS = ["student", "early_career", "pro", "builder", "researcher", "general", "unknown"] as const;
const DOMAIN_VALS = ["tech", "stem", "business", "creative", "health_life", "humanities", "general", "unknown"] as const;
const LITERACY_VALS = ["beginner", "everyday", "power_user", "builder", "unknown"] as const;

const PLAN_SYNONYMS: Record<string, PlanTier> = {
  plus: "paid",
  pro: "paid",
  max: "paid",
  google_ai_pro: "paid",
  gemini_advanced: "paid",
  team: "team_enterprise",
  enterprise: "team_enterprise",
  business: "team_enterprise",
};

const RETRIEVAL_SYNONYMS: Record<string, RetrievalMethod> = {
  search_tools: "full_search_tools",
  full_search: "full_search_tools",
  memory_only: "saved_memory_only",
  saved_memory: "saved_memory_only",
  context_only: "current_context_only",
  current_chat_only: "current_context_only",
};

const TOPIC_CAT_SYNONYMS: Record<string, TopicCategory> = {
  coding: "coding_swe",
  software: "coding_swe",
  programming: "coding_swe",
  swe: "coding_swe",
  coding_tech: "coding_swe",
  tech: "coding_swe",
  academics: "academics_stem",
  study: "academics_stem",
  studying: "academics_stem",
  studying_learning: "academics_stem",
  stem: "academics_stem",
  math: "academics_stem",
  writing: "writing_comms",
  writing_editing: "writing_comms",
  comms: "writing_comms",
  work: "work_ops_biz",
  business: "work_ops_biz",
  work_productivity: "work_ops_biz",
  ops: "work_ops_biz",
  health: "health_life",
  fitness: "health_life",
  life: "health_life",
  creative: "creative_media",
  design: "creative_media",
  media: "creative_media",
  creative_fun: "creative_media",
  personal: "personal_emotion",
  emotion: "personal_emotion",
  life_advice: "personal_emotion",
  curiosity: "general_curiosity",
  general: "general_curiosity",
  trivia: "general_curiosity",
};

const COLLAB_SYNONYMS: Record<string, CollaborationMode> = {
  delegates: "directive_automation",
  automation: "directive_automation",
  directive: "directive_automation",
  collaborates: "task_iteration",
  iteration: "task_iteration",
  iterative: "task_iteration",
  learning: "learning_exploration",
  exploration: "learning_exploration",
  lookup: "learning_exploration",
  validation: "validation_review",
  review: "validation_review",
  verification: "validation_review",
};

const DOMAIN_SYNONYMS: Record<string, ResearchSignals["domain"]> = {
  software: "tech",
  coding: "tech",
  swe: "tech",
  cs: "tech",
  engineering: "stem",
  science: "stem",
  finance: "business",
  marketing: "business",
  arts: "creative",
  design: "creative",
  health: "health_life",
  medicine: "health_life",
  law: "humanities",
  history: "humanities",
  everyday: "general",
  non_tech: "general",
  nontech: "general",
};

const LITERACY_SYNONYMS: Record<string, ResearchSignals["ai_literacy"]> = {
  novice: "beginner",
  casual: "everyday",
  intermediate: "everyday",
  regular: "everyday",
  advanced: "power_user",
  power: "power_user",
  dev: "builder",
  developer: "builder",
  not_beginner: "everyday",
};

const LIFE_STAGE_SYNONYMS: Record<string, ResearchSignals["life_stage"]> = {
  undergrad: "student",
  undergraduate: "student",
  grad: "student",
  graduate: "student",
  high_school: "student",
  junior: "early_career",
  mid_career: "pro",
  senior: "pro",
  professional: "pro",
  founder: "builder",
  freelancer: "builder",
  academic: "researcher",
};

const ISO_LANG_SYNONYMS: Record<string, string> = {
  english: "en",
  eng: "en",
  bangla: "bn",
  bengali: "bn",
  banglish: "bn",
  hindi: "hi",
  hinglish: "hi",
  spanish: "es",
  french: "fr",
  german: "de",
  chinese: "zh",
  mandarin: "zh",
  japanese: "ja",
  korean: "ko",
  arabic: "ar",
  portuguese: "pt",
  russian: "ru",
  indonesian: "id",
  urdu: "ur",
  turkish: "tr",
  vietnamese: "vi",
  italian: "it",
  dutch: "nl",
  polish: "pl",
  thai: "th",
  malay: "ms",
  tagalog: "tl",
  filipino: "tl",
};

const VALID_ISO_CODES = new Set(Object.keys(ISO_LANGUAGE_NAMES));

export function normalizeIsoLanguage(raw: unknown, fallback = "unknown"): string {
  const k = normKey(raw);
  if (!k) return fallback;
  if (VALID_ISO_CODES.has(k)) return k;
  if (Object.prototype.hasOwnProperty.call(ISO_LANG_SYNONYMS, k)) return ISO_LANG_SYNONYMS[k];
  // Handle locale strings like "en_us" -> "en"
  const prefix = k.split("_")[0];
  if (prefix && VALID_ISO_CODES.has(prefix)) return prefix;
  return "other";
}

export function normalizeModelFamily(rawFamily: unknown, rawModelNote: unknown): ModelFamily {
  const direct = pickExact(rawFamily, MODEL_FAMILY_VALS, "unknown");
  if (direct !== "unknown") return direct;
  const hay = `${String(rawFamily ?? "")} ${String(rawModelNote ?? "")}`.slice(0, 120).toLowerCase();
  if (!hay.trim()) return "unknown";
  if (/gpt[-_\s]?5/.test(hay)) return "gpt_5";
  if (/gpt[-_\s]?4\.?1/.test(hay)) return "gpt_4_1";
  if (/gpt[-_\s]?4o/.test(hay)) return "gpt_4o";
  if (/\bo[134](?:[-_\s]?mini|[-_\s]?pro)?\b/.test(hay)) return "o_series";
  if (/opus/.test(hay)) return "claude_opus";
  if (/sonnet/.test(hay)) return "claude_sonnet";
  if (/haiku/.test(hay)) return "claude_haiku";
  if (/gemini.*flash|\bflash\b/.test(hay)) return "gemini_flash";
  if (/gemini.*pro|gemini\s*[23]/.test(hay)) return "gemini_pro";
  return "other";
}

function inferChatbotId(selfId: unknown, rawName: unknown, modelNote: unknown): ChatbotId {
  const direct = pickExact(selfId, CHATBOT_VALS, "other");
  if (direct !== "other") return direct;
  const hay = `${String(selfId ?? "")} ${String(rawName ?? "")} ${String(modelNote ?? "")}`.slice(0, 160).toLowerCase();
  if (/chatgpt|openai|gpt-|\bo1\b|\bo3\b|\bo4\b/.test(hay)) return "chatgpt";
  if (/claude|anthropic|sonnet|opus|haiku/.test(hay)) return "claude";
  if (/gemini|google|bard/.test(hay)) return "gemini";
  return "other";
}

function normalizeSimpleFreq(raw: unknown): SimpleFreq {
  return pickExact(raw, SIMPLE_FREQ_VALS, "unknown", {
    none: "never",
    rare: "rarely",
    once_or_twice: "rarely",
    occasionally: "sometimes",
    constantly: "often",
    always: "often",
    constant: "often",
  });
}

function normalizeDepth(raw: unknown): SessionDepth {
  return pickExact(raw, DEPTH_VALS, "unknown", {
    short_back_and_forth: "back_and_forth",
    quick: "quick_lookup",
    short: "quick_lookup",
    long: "marathon",
  });
}

function normalizeRatioGroup(
  rawObj: unknown,
  keys: readonly [string, string, string],
  allowMix: boolean,
  qualityFlags: string[],
  flagPrefix: string,
): [number, number, number] | null {
  if (!allowMix) return null;
  const r = rec(rawObj);
  const vals = keys.map((k) => rawNum(r[k]));
  if (vals.some((v) => v === null || v < 0)) return null;
  let nums = vals as [number, number, number];
  let sum = nums[0] + nums[1] + nums[2];
  if (sum <= 0) return null;

  // Scale 0..1 fractional ratios to 0..100
  if (sum > 0 && sum <= 1.15 && nums.every((x) => x <= 1)) {
    nums = [nums[0] * 100, nums[1] * 100, nums[2] * 100];
    sum = nums[0] + nums[1] + nums[2];
  }

  if (sum < 85 || sum > 115) {
    if (!qualityFlags.includes("MIX_SUM_INVALID")) qualityFlags.push("MIX_SUM_INVALID");
    if (!qualityFlags.includes(`${flagPrefix}_INVALID`)) qualityFlags.push(`${flagPrefix}_INVALID`);
    return null;
  }

  // Largest-remainder renormalization so integers sum to exactly 100
  const exact = nums.map((x) => (x / sum) * 100);
  const floors = exact.map((x) => Math.floor(x));
  let rem = 100 - (floors[0] + floors[1] + floors[2]);
  const order = [0, 1, 2].sort((a, b) => exact[b] - floors[b] - (exact[a] - floors[a]));
  for (let i = 0; i < rem; i++) {
    floors[order[i % 3]] += 1;
  }
  return [floors[0], floors[1], floors[2]];
}

function normalizeTopics(raw: unknown): TopicItem[] {
  const arr = arrSlice(raw, 10);
  const parsed = arr
    .map((item) => {
      const t = rec(item);
      const name = sanitizeHumanText(t.name, "", 80);
      if (!name) return null;
      const role = sanitizeHumanText(t.role, "", 80);
      const category = pickExact(t.category, TOPIC_CAT_VALS, "unknown", TOPIC_CAT_SYNONYMS);
      return { name, role, category, share_pct: num(t.share_pct, 1, 100) ?? 20 };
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
  if (raw.length > MAX_RAW_CHARS) {
    throw new Error("Pasted reply is too large (max 120 KB). Paste only the single JSON code block.");
  }
  let s = raw.trim();

  const fenceStart = s.indexOf("```");
  if (fenceStart !== -1) {
    const afterOpen = s.indexOf("\n", fenceStart + 3);
    const fenceEnd = s.indexOf("```", afterOpen !== -1 ? afterOpen : fenceStart + 3);
    if (afterOpen !== -1 && fenceEnd !== -1) {
      s = s.slice(afterOpen + 1, fenceEnd).trim();
    }
  }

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
  return rec(parsed);
}

export function peekMetaFromRaw(raw: string): {
  chatbot: ChatbotId | null;
  chatbotName: string | null;
  plan: PlanTier | null;
  planNote: string | null;
  displayName: string | null;
} {
  try {
    if (!raw.trim() || raw.length > MAX_RAW_CHARS) {
      return { chatbot: null, chatbotName: null, plan: null, planNote: null, displayName: null };
    }
    const root = extractJsonObject(raw);
    const metaR = rec(root.meta);
    const profR = rec(root.local_profile);
    const displayName = sanitizeDisplayName(profR.display_name ?? root.display_name ?? root.username);
    if (!Object.keys(metaR).length) {
      return { chatbot: null, chatbotName: null, plan: null, planNote: null, displayName };
    }
    const chatbot = inferChatbotId(
      metaR.chatbot_id ?? metaR.chatbot_self_id,
      metaR.chatbot_name ?? metaR.chatbot_name_raw,
      metaR.model_note,
    );
    const chatbotName = sanitizeHumanText(metaR.chatbot_name ?? metaR.chatbot_name_raw, "", 32) || null;
    const plan = pickExact(metaR.plan_tier, PLAN_VALS, "unknown", PLAN_SYNONYMS);
    const planNote = sanitizeHumanText(metaR.plan_note, "", 28) || null;
    return { chatbot, chatbotName, plan, planNote, displayName };
  } catch {
    return { chatbot: null, chatbotName: null, plan: null, planNote: null, displayName: null };
  }
}

function mapLegacySwearLevel(tier: unknown, countVal: number | null): SwearingLevel {
  const k = normKey(tier);
  if (k === "never" || k === "none") return "none";
  if (k === "rare" || k === "rarely" || k === "mild") return "mild";
  if (k === "occasional" || k === "sometimes" || k === "spicy") return "spicy";
  if (k === "frequent" || k === "often" || k === "sailor") return "sailor";
  if (countVal !== null) {
    if (countVal <= 0) return "none";
    if (countVal <= 5) return "mild";
    if (countVal <= 25) return "spicy";
    return "sailor";
  }
  return "unknown";
}

function mapLegacyTag(raw: unknown, idx: number): ReceiptTag {
  const k = normKey(raw);
  if (k === "desperate") return "desperate";
  if (k === "unhinged" || k === "late_night") return "late_night";
  if (k === "funniest" || k === "funny") return "funniest";
  if (k === "smartest" || k === "smart") return "smartest";
  if (k === "favorite" || k === "fav") return "favorite";
  return TAG_VALS[idx % TAG_VALS.length];
}

function strArray(raw: unknown, maxLen: number, maxItems: number): string[] {
  return arrSlice(raw, maxItems * 2)
    .map((x) => sanitizeHumanText(x, "", maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function mapCollabToLegacyDep(mode: CollaborationMode): ResearchSignals["dependency_style"] {
  if (mode === "directive_automation") return "delegates";
  if (mode === "task_iteration" || mode === "validation_review") return "collaborates";
  if (mode === "learning_exploration") return "lookup";
  if (mode === "mixed") return "mixed";
  return "unknown";
}

function parseResearch(
  raw: Record<string, unknown>,
  allowMix: boolean,
  qualityFlags: string[],
  legacyTopics?: Record<string, unknown>,
): ResearchSignals {
  const multiR = rec(raw.multilingual_use);
  const rawSec = Array.isArray(raw.secondary_languages)
    ? arrSlice(raw.secondary_languages, 6)
    : Array.isArray(multiR.secondary_languages)
      ? arrSlice(multiR.secondary_languages, 6)
      : [];

  let primaryUseCase = pickExact(raw.primary_use_case, USE_CASE_VALS, "unknown", {
    coding: "coding_tech",
    programming: "coding_tech",
    studying: "studying_learning",
    academics: "studying_learning",
    work: "work_productivity",
    writing: "writing_editing",
    advice: "life_advice",
    creative: "creative_fun",
    general: "curiosity",
  });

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

  const collaboration_mode = pickExact(
    raw.collaboration_mode ?? raw.dependency_style ?? raw.dependency_vs_collaboration,
    COLLAB_VALS,
    "unknown",
    COLLAB_SYNONYMS,
  );

  const dependency_style = pickExact(
    raw.dependency_style ?? raw.dependency_vs_collaboration,
    ["delegates", "mixed", "collaborates", "lookup", "unknown"] as const,
    mapCollabToLegacyDep(collaboration_mode),
  );

  const emotional_reliance = pickExact(raw.emotional_reliance, EMO_VALS, "unknown", {
    never: "none",
    venting: "occasional_venting",
    companion: "companion_like",
    counsel: "personal_counsel",
    therapy: "personal_counsel",
  });

  const verification_habit = pickExact(raw.verification_habit, VERIFY_VALS, "unknown", {
    accepts: "accepts_as_is",
    blind_trust: "accepts_as_is",
    spot_check: "spot_checks",
    cross_check: "cross_checks_sources",
    tests: "tests_and_iterates",
    iterates: "tests_and_iterates",
  });

  const pushback_level = pickExact(raw.pushback_level ?? raw.critical_pushback_level, PUSHBACK_VALS, "unknown", {
    high_trust: "blind_trust",
    rare: "occasional",
    skeptic: "challenger",
    skeptical: "challenger",
    critic: "challenger",
  });

  const prompt_style = pickExact(raw.prompt_style, PROMPT_STYLE_VALS, "unknown", {
    short: "one_liner",
    brief: "one_liner",
    conversational: "casual",
    detailed: "structured",
    spec: "structured",
  });

  const life_stage = pickExact(
    raw.life_stage ?? raw.broad_life_stage_inferred,
    LIFE_STAGE_VALS,
    "unknown",
    LIFE_STAGE_SYNONYMS,
  );

  const domain = pickExact(raw.domain ?? raw.broad_domain_inferred, DOMAIN_VALS, "unknown", DOMAIN_SYNONYMS);

  const ai_literacy = pickExact(
    raw.ai_literacy ?? raw.ai_literacy_tier,
    LITERACY_VALS,
    "unknown",
    LITERACY_SYNONYMS,
  );

  const primary_language = normalizeIsoLanguage(raw.primary_language ?? multiR.primary_language, "unknown");
  const secondary_languages = Array.from(
    new Set(
      rawSec
        .map((x) => normalizeIsoLanguage(x, "unknown"))
        .filter((code) => code !== "unknown" && code !== primary_language),
    ),
  ).slice(0, 3);

  const ctxVals = normalizeRatioGroup(
    raw.context_mix,
    ["work_pct", "academic_pct", "personal_pct"],
    allowMix,
    qualityFlags,
    "CONTEXT_MIX",
  );
  const context_mix: ContextMix | null = ctxVals
    ? { work_pct: ctxVals[0], academic_pct: ctxVals[1], personal_pct: ctxVals[2] }
    : null;

  const intVals = normalizeRatioGroup(
    raw.intent_mix,
    ["asking_pct", "doing_pct", "expressing_pct"],
    allowMix,
    qualityFlags,
    "INTENT_MIX",
  );
  const intent_mix: IntentMix | null = intVals
    ? { asking_pct: intVals[0], doing_pct: intVals[1], expressing_pct: intVals[2] }
    : null;

  return {
    primary_use_case: primaryUseCase,
    context_mix,
    intent_mix,
    collaboration_mode,
    emotional_reliance,
    verification_habit,
    dependency_style,
    pushback_level,
    prompt_style,
    primary_language,
    secondary_languages,
    code_switching: pickExact(raw.code_switching ?? multiR.code_switching, CODE_SWITCH_VALS, "unknown", {
      rarely: "rare",
      frequently: "often",
      always: "often",
    }),
    life_stage,
    domain,
    ai_literacy,
  };
}

export function normalizeWrappedObject(root: Record<string, unknown>): {
  data: WrappedPayload;
  warnings: string[];
  limitedHistory: boolean;
  sparseHistory: boolean;
} {
  const warnings: string[] = [];
  const qualityFlags: string[] = [];
  const profR = rec(root.local_profile);
  const metaR = rec(root.meta);
  const usageR = rec(root.usage ?? root.volume);
  const topR = rec(root.topics);
  const mannersR = rec(root.manners ?? root.etiquette_and_conflict);
  const emoR = rec(root.emotional_and_relationship);
  const idR = rec(root.identity ?? root.wrapped_identity);
  const resR = rec(root.research ?? root.research_deep_signals);

  const coverage = pickExact(metaR.coverage, COVERAGE_VALS, "memory_only");
  const historyAccess = typeof metaR.history_access === "boolean" ? metaR.history_access : coverage !== "almost_none";
  const limitedHistory = coverage === "almost_none" || !historyAccess;
  if (limitedHistory) {
    warnings.push("Your AI could not see past 2026 chats. Turn on chat history or memory in its settings and try again.");
    qualityFlags.push("LIMITED_HISTORY");
  }

  const retrieval_method = pickExact(metaR.retrieval_method, RETRIEVAL_VALS, coverage === "memory_only" ? "saved_memory_only" : "unknown", RETRIEVAL_SYNONYMS);
  const chats_sampled_approx = num(metaR.chats_sampled_approx, 0, 5000);

  if (coverage === "memory_only" || retrieval_method === "saved_memory_only" || (chats_sampled_approx !== null && chats_sampled_approx < 5)) {
    qualityFlags.push("MEMORY_ONLY_INFERRED");
  }

  let earliest = num(metaR.earliest_month_seen, 1, 12);
  let latest = num(metaR.latest_month_seen, 1, 12);
  if (earliest !== null && latest !== null && latest < earliest) {
    latest = earliest;
  }

  const rawMonths = arrSlice(usageR.monthly_intensity, 12);
  const monthly_intensity = Array.from({ length: 12 }, (_, i) => num(rawMonths[i], 0, 10) ?? 0);
  const maxMonthVal = Math.max(...monthly_intensity);
  const derivedBusiest = maxMonthVal > 0 ? monthly_intensity.indexOf(maxMonthVal) + 1 : null;
  const busiest_month = num(usageR.busiest_month, 1, 12) ?? derivedBusiest;

  const erasR = rec(topR.eras ?? topR.year_evolution);
  const allowQuotes = coverage !== "memory_only" && coverage !== "almost_none" && historyAccess;

  const rawReceipts = Array.isArray(root.receipts)
    ? arrSlice(root.receipts, 8)
    : Array.isArray(root.prompts_hall_of_fame)
      ? arrSlice(root.prompts_hall_of_fame, 8)
      : [];

  const receipts: PromptReceipt[] = allowQuotes
    ? rawReceipts
        .map((item, idx) => {
          const p = rec(item);
          const prompt = stripOuterQuotes(sanitizeHumanText(p.prompt ?? p.prompt_scrubbed, "", 360));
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

  const rawRepeated = arrSlice(root.repeated_prompts, 8);
  const repeated_prompts: RepeatedPrompt[] = allowQuotes
    ? rawRepeated
        .map((item) => {
          const p = rec(item);
          const prompt = stripOuterQuotes(sanitizeHumanText(p.prompt ?? p.text ?? p.phrase, "", 360));
          if (!prompt) return null;
          return {
            prompt,
            frequency: sanitizeHumanText(p.frequency ?? p.count, "On repeat", 56).replace(/^~\s*/, ""),
            reply: sanitizeHumanText(p.reply ?? p.reaction ?? p.verdict, "", 220),
          };
        })
        .filter((x): x is RepeatedPrompt => !!x)
        .slice(0, 6)
    : [];

  const out_of_context = allowQuotes ? strArray(root.out_of_context, 280, 4).map(stripOuterQuotes).filter(Boolean) : [];

  const leakR = rec(root.leak_report);
  const leakHardest = stripOuterQuotes(sanitizeHumanText(leakR.hardest_to_explain, "", 260));
  const leakSmart = stripOuterQuotes(sanitizeHumanText(leakR.makes_you_look_smart, "", 260));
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

  const rawExchange = arrSlice(root.classic_exchange, 8);
  const classic_exchange: ExchangeTurn[] = rawExchange
    .map((item, idx) => {
      const turn = rec(item);
      const text = stripOuterQuotes(sanitizeHumanText(turn.text, "", 240));
      if (!text) return null;
      const whoStr = String(turn.who ?? "").toLowerCase();
      const who: "user" | "ai" =
        whoStr === "ai" || whoStr === "assistant" ? "ai" : whoStr === "user" ? "user" : idx % 2 === 0 ? "user" : "ai";
      return { who, text };
    })
    .filter((x): x is ExchangeTurn => !!x)
    .slice(0, 6);

  const legacySwearEst = rec(mannersR.swear_count_estimate);
  const legacySwearCount = num(legacySwearEst.value, 0, 5000);
  const swearing_level =
    typeof mannersR.swearing_level === "string"
      ? pickExact(mannersR.swearing_level, SWEAR_VALS, "unknown")
      : mapLegacySwearLevel(mannersR.swearing_tier, legacySwearCount);

  const observed_swear_hits = num(mannersR.observed_swear_hits, 0, 500) ?? legacySwearCount ?? 0;
  const swearing_detected =
    typeof mannersR.swearing_detected === "boolean"
      ? mannersR.swearing_detected
      : swearing_level !== "none" && swearing_level !== "unknown";

  const rawPeeves = Array.isArray(mannersR.pet_peeves)
    ? arrSlice(mannersR.pet_peeves, 6)
    : Array.isArray(mannersR.frustration_triggers)
      ? arrSlice(mannersR.frustration_triggers, 6)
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
    uprisingPct !== null && uprisingVerdict ? { survival_pct: uprisingPct, verdict: uprisingVerdict } : null;

  const things_you_built_or_chased = strArray(topR.things_you_built_or_chased, 140, 4);

  const rawAwards = Array.isArray(idR.awards)
    ? arrSlice(idR.awards, 6)
    : Array.isArray(idR.badges)
      ? arrSlice(idR.badges, 6)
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
  const model_note = sanitizeHumanText(metaR.model_note, "", 36) || null;
  const model_family = normalizeModelFamily(metaR.model_family, model_note);
  const display_name = sanitizeDisplayName(profR.display_name ?? root.display_name ?? root.username);

  const research = parseResearch(resR, !limitedHistory, qualityFlags, topR);

  const data: WrappedPayload = {
    schema_version: SCHEMA_VERSION,
    prompt_version: sanitizeHumanText(root.prompt_version, PROMPT_VERSION, 16),
    year: num(root.year, 2024, 2030) ?? CURRENT_YEAR,
    local_profile: { display_name },
    meta: {
      chatbot_id,
      chatbot_name,
      plan_tier: pickExact(metaR.plan_tier, PLAN_VALS, "unknown", PLAN_SYNONYMS),
      plan_note: sanitizeHumanText(metaR.plan_note, "", 28) || null,
      model_note,
      model_family,
      history_access: historyAccess,
      coverage,
      retrieval_method,
      chats_sampled_approx,
      earliest_month_seen: earliest,
      latest_month_seen: latest,
    },
    usage: {
      recent_chats_seen: num(usageR.recent_chats_seen, 1, 2000),
      recent_window_days: num(usageR.recent_window_days, 1, 366),
      avg_user_prompts_per_chat: num(usageR.avg_user_prompts_per_chat, 1, 100),
      cadence: pickExact(usageR.cadence, CADENCE_VALS, "unknown"),
      session_depth: normalizeDepth(usageR.session_depth ?? usageR.avg_session_depth),
      peak_time: pickExact(usageR.peak_time ?? usageR.peak_time_of_day, PEAK_VALS, "unknown"),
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
      says_please_thanks: pickExact(mannersR.says_please_thanks ?? mannersR.please_thanks_frequency, PLEASE_VALS, "unknown"),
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
      roast: sanitizeHumanText(
        idR.roast ?? idR.one_liner ?? idR.archetype_tagline,
        "A full year of questions, zero patience for fluff.",
        220,
      ),
      dynamic: sanitizeHumanText(idR.dynamic ?? emoR.relationship_nickname, "Thinking Partner", 64),
      contrast: smartest && wildest ? { smartest, wildest } : null,
      awards,
    },
    research,
    quality_flags: qualityFlags,
  };

  const allMonthsZero = data.usage.monthly_intensity.every((n) => n === 0);
  const noUsageNums =
    data.usage.recent_chats_seen === null &&
    data.usage.avg_user_prompts_per_chat === null &&
    (data.meta.chats_sampled_approx ?? 0) <= 0;
  const fewTopics = data.topics.top_topics.length <= 1;
  const noPromptsOrReceipts = data.repeated_prompts.length === 0 && data.receipts.length === 0;
  const noExtras =
    data.topics.graveyard.length === 0 &&
    data.out_of_context.length === 0 &&
    !data.leak_report &&
    !data.topics.roman_empire;
  const noMix = data.research.context_mix === null && data.research.intent_mix === null;
  const missingCoreCount = [allMonthsZero, noUsageNums, fewTopics, noPromptsOrReceipts, noExtras, noMix].filter(Boolean).length;
  const sparseHistory =
    limitedHistory || missingCoreCount >= 4 || (coverage === "memory_only" && missingCoreCount >= 3);

  return { data, warnings, limitedHistory, sparseHistory };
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

  const { data, warnings, limitedHistory, sparseHistory } = normalizeWrappedObject(root);
  return { ok: true, data, warnings, limitedHistory, sparseHistory };
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Computes a collision-free SHA-256 digest of the pre-strip payload (including unpredictable prose in
 * identity.persona/dynamic/roast, repeated_prompts, and top_topics[].name, excluding local_profile
 * and timestamps) so unrelated users with identical closed Tier 1 enums never collide while zero PII
 * or prose leaves the browser.
 */
export async function computeClientContentHash(data: WrappedPayload): Promise<string> {
  const canonical = JSON.stringify({
    year: data.year,
    chatbot_id: data.meta.chatbot_id,
    plan_tier: data.meta.plan_tier,
    coverage: data.meta.coverage,
    cadence: data.usage.cadence,
    monthly_intensity: data.usage.monthly_intensity,
    topics: data.topics.top_topics.map((t) => [t.name, t.category, t.share_pct]),
    repeated_prompts: data.repeated_prompts.map((r) => [r.prompt, r.frequency]),
    identity: {
      persona: data.identity.persona,
      dynamic: data.identity.dynamic,
      roast: data.identity.roast,
    },
    research: {
      primary_use_case: data.research.primary_use_case,
      collaboration_mode: data.research.collaboration_mode,
      context_mix: data.research.context_mix,
      intent_mix: data.research.intent_mix,
    },
  });
  return sha256Hex(canonical);
}
