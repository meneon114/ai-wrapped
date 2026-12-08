import { normalizeWrappedObject, sanitizeDisplayName } from "./parser";
import { SCHEMA_VERSION, type ChatbotId, type PlanTier, type SubmissionRecord, type WrappedPayload } from "./schema";

const CURRENT_KEY = "aiwrapped.current.v1";
const VAULT_KEY = "aiwrapped.research.vault.v1";

export const nav = { moved: false };
if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => {
    nav.moved = true;
  });
}

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `aw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function migrateRecord(raw: unknown): SubmissionRecord | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (obj.is_sample === true) return null;
  const rawId = typeof obj.id === "string" ? obj.id : "";
  if (rawId.startsWith("sample-")) return null;

  const rawData = obj.data;
  if (!rawData || typeof rawData !== "object" || Array.isArray(rawData)) return null;

  try {
    const { data } = normalizeWrappedObject(rawData as Record<string, unknown>);
    const legacyBot = typeof obj.selected_chatbot === "string" ? obj.selected_chatbot : obj.detected_chatbot;
    const detected_chatbot: ChatbotId =
      legacyBot === "chatgpt" || legacyBot === "claude" || legacyBot === "gemini" ? legacyBot : data.meta.chatbot_id;
    const rawPlan = obj.plan_tier;
    const plan_tier: PlanTier =
      rawPlan === "free" || rawPlan === "paid" || rawPlan === "team_enterprise" || rawPlan === "unknown"
        ? rawPlan
        : data.meta.plan_tier;

    return {
      id: rawId || makeId(),
      submitted_at: typeof obj.submitted_at === "string" ? obj.submitted_at : new Date().toISOString(),
      detected_chatbot,
      plan_tier,
      data: {
        ...data,
        schema_version: SCHEMA_VERSION,
      },
    };
  } catch {
    return null;
  }
}

export function loadCurrentWrapped(): SubmissionRecord | null {
  try {
    const raw = localStorage.getItem(CURRENT_KEY);
    if (!raw) return null;
    const migrated = migrateRecord(JSON.parse(raw));
    if (!migrated) {
      localStorage.removeItem(CURRENT_KEY);
      return null;
    }
    return migrated;
  } catch {
    return null;
  }
}

export function saveCurrentWrapped(record: SubmissionRecord): void {
  try {
    localStorage.setItem(CURRENT_KEY, JSON.stringify(record));
  } catch {
    /* storage blocked */
  }
}

export function updateCurrentDisplayName(record: SubmissionRecord, rawName: string): SubmissionRecord {
  const display_name = sanitizeDisplayName(rawName);
  const updated: SubmissionRecord = {
    ...record,
    data: {
      ...record.data,
      local_profile: { display_name },
    },
  };
  saveCurrentWrapped(updated);
  return updated;
}

export function clearCurrentWrapped(): void {
  try {
    localStorage.removeItem(CURRENT_KEY);
  } catch {
    /* storage blocked */
  }
}

export function loadResearchVault(): SubmissionRecord[] {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(migrateRecord).filter((x): x is SubmissionRecord => !!x);
  } catch {
    return [];
  }
}

export function clearResearchVault(): void {
  try {
    localStorage.removeItem(VAULT_KEY);
  } catch {
    /* storage blocked */
  }
}

/**
 * Strictly local-only unwrap persistence.
 * ZERO network requests are ever made here; voluntary research donation happens ONLY via
 * explicit user opt-in through src/telemetry.ts.
 */
export function recordSubmission(data: WrappedPayload): SubmissionRecord {
  const record: SubmissionRecord = {
    id: makeId(),
    submitted_at: new Date().toISOString(),
    detected_chatbot: data.meta.chatbot_id,
    plan_tier: data.meta.plan_tier,
    data,
  };

  saveCurrentWrapped(record);

  if (data.meta.coverage === "almost_none" && !data.meta.history_access) {
    return record;
  }

  try {
    const vault = loadResearchVault();
    vault.unshift(record);
    localStorage.setItem(VAULT_KEY, JSON.stringify(vault.slice(0, 500)));
  } catch {
    /* storage blocked */
  }

  return record;
}

/** Neutralizes Excel/Sheets CSV formula injection (=, +, -, @, tab, CR) and quotes safely. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * Schema v3.0 empirical CSV export:
 * - Excludes local_profile.display_name (PII)
 * - Excludes synthetic calibrate.ts estimates (estHours/estPrompts/estChats)
 * - Excludes local-only UI scores (politeness_score, observed_swear_hits) and dead v2.2 columns
 */
export function exportVaultCsv(records: SubmissionRecord[]): string {
  const headers = [
    "id",
    "submitted_date_utc",
    "detected_chatbot",
    "plan_tier",
    "model_family",
    "schema_version",
    "prompt_version",
    "year",
    "history_access",
    "coverage",
    "retrieval_method",
    "chats_sampled_approx",
    "has_display_name",
    "earliest_month_seen",
    "latest_month_seen",
    "recent_chats_seen",
    "recent_window_days",
    "avg_user_prompts_per_chat",
    "cadence",
    "session_depth",
    "peak_time",
    "busiest_month",
    "monthly_intensity_json",
    "top_topic_categories_json",
    "swearing_detected",
    "swearing_level",
    "says_please_thanks",
    "apologized_to_ai",
    "pushed_back",
    "context_work_pct",
    "context_academic_pct",
    "context_personal_pct",
    "intent_asking_pct",
    "intent_doing_pct",
    "intent_expressing_pct",
    "collaboration_mode",
    "emotional_reliance",
    "verification_habit",
    "primary_use_case",
    "pushback_level",
    "prompt_style",
    "primary_language",
    "secondary_languages",
    "code_switching",
    "life_stage",
    "domain",
    "ai_literacy",
    "quality_flags",
  ];

  const rows = records.map((r) => {
    const d = r.data;
    const dateUtc = r.submitted_at.slice(0, 10);
    return [
      r.id,
      dateUtc,
      r.detected_chatbot,
      r.plan_tier,
      d.meta.model_family,
      d.schema_version,
      d.prompt_version ?? "2026.3",
      d.year,
      d.meta.history_access ? 1 : 0,
      d.meta.coverage,
      d.meta.retrieval_method,
      d.meta.chats_sampled_approx ?? "",
      d.local_profile?.display_name ? 1 : 0,
      d.meta.earliest_month_seen ?? "",
      d.meta.latest_month_seen ?? "",
      d.usage.recent_chats_seen ?? "",
      d.usage.recent_window_days ?? "",
      d.usage.avg_user_prompts_per_chat ?? "",
      d.usage.cadence,
      d.usage.session_depth,
      d.usage.peak_time,
      d.usage.busiest_month ?? "",
      JSON.stringify(d.usage.monthly_intensity),
      JSON.stringify(d.topics.top_topics.map((t) => ({ category: t.category, share_pct: t.share_pct }))),
      d.manners.swearing_detected ? 1 : 0,
      d.manners.swearing_level,
      d.manners.says_please_thanks,
      d.manners.apologized_to_ai,
      d.manners.pushed_back,
      d.research.context_mix?.work_pct ?? "",
      d.research.context_mix?.academic_pct ?? "",
      d.research.context_mix?.personal_pct ?? "",
      d.research.intent_mix?.asking_pct ?? "",
      d.research.intent_mix?.doing_pct ?? "",
      d.research.intent_mix?.expressing_pct ?? "",
      d.research.collaboration_mode,
      d.research.emotional_reliance,
      d.research.verification_habit,
      d.research.primary_use_case,
      d.research.pushback_level,
      d.research.prompt_style,
      d.research.primary_language,
      d.research.secondary_languages.join("|"),
      d.research.code_switching,
      d.research.life_stage,
      d.research.domain,
      d.research.ai_literacy,
      JSON.stringify(d.quality_flags ?? []),
    ].map(csvCell);
  });

  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
}

/** Exports strictly de-identified Tier 1 records (strips local_profile.display_name and local-only prose). */
export function exportVaultJsonl(records: SubmissionRecord[]): string {
  return records
    .map((r) => {
      const { local_profile: _dropProfile, leak_report: _dropLeak, out_of_context: _dropOoc, classic_exchange: _dropEx, ...rest } = r.data;
      return JSON.stringify({
        id: r.id,
        submitted_date_utc: r.submitted_at.slice(0, 10),
        detected_chatbot: r.detected_chatbot,
        plan_tier: r.plan_tier,
        has_display_name: Boolean(r.data.local_profile?.display_name),
        data: rest,
      });
    })
    .join("\n");
}

export function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
