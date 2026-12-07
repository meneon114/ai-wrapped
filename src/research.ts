import { calibrateWrapped } from "./calibrate";
import { normalizeWrappedObject } from "./parser";
import { SCHEMA_VERSION, type ChatbotId, type PlanTier, type SubmissionRecord, type WrappedPayload } from "./schema";

const CURRENT_KEY = "aiwrapped.current.v1";
const VAULT_KEY = "aiwrapped.research.vault.v1";
const COLLECT_URL: string = (import.meta.env.PUBLIC_COLLECT_URL as string | undefined)?.trim() ?? "";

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

/**
 * Safely migrate any stored v1.2 or v2.0 record into a valid v2.0 SubmissionRecord.
 * Drops legacy sample records (is_sample === true) and malformed entries.
 */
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
      legacyBot === "chatgpt" || legacyBot === "claude" || legacyBot === "gemini"
        ? legacyBot
        : data.meta.chatbot_id;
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

  if (COLLECT_URL) {
    try {
      const calibrated = calibrateWrapped(data, record.submitted_at);
      void fetch(COLLECT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ ...record, calibrated }),
        keepalive: true,
      });
    } catch {
      /* non-blocking */
    }
  }

  return record;
}

export const isRemoteCollectorConfigured = () => Boolean(COLLECT_URL);

const csvCell = (v: unknown): string => {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export function exportVaultCsv(records: SubmissionRecord[]): string {
  const headers = [
    "id",
    "submitted_at",
    "detected_chatbot",
    "chatbot_name",
    "plan_tier",
    "plan_note",
    "model_note",
    "schema_version",
    "year",
    "history_access",
    "coverage",
    "earliest_month_seen",
    "latest_month_seen",
    "recent_chats_seen",
    "recent_window_days",
    "avg_user_prompts_per_chat",
    "cadence",
    "session_depth",
    "peak_time",
    "busiest_month",
    "est_hours",
    "est_prompts",
    "est_chats",
    "est_active_days",
    "est_swears",
    "top_topic_1",
    "weirdest_rabbit_hole",
    "swearing_detected",
    "swearing_level",
    "politeness_score",
    "says_please_thanks",
    "apologized_to_ai",
    "pushed_back",
    "pet_peeves",
    "persona",
    "dynamic",
    "primary_use_case",
    "dependency_style",
    "pushback_level",
    "prompt_style",
    "primary_language",
    "secondary_languages",
    "code_switching",
    "life_stage",
    "domain",
    "ai_literacy",
    "receipts_json",
  ];

  const rows = records.map((r) => {
    const d = r.data;
    const cal = calibrateWrapped(d, r.submitted_at);
    return [
      r.id,
      r.submitted_at,
      r.detected_chatbot,
      d.meta.chatbot_name ?? "",
      r.plan_tier,
      d.meta.plan_note ?? "",
      d.meta.model_note ?? "",
      d.schema_version,
      d.year,
      d.meta.history_access,
      d.meta.coverage,
      d.meta.earliest_month_seen,
      d.meta.latest_month_seen,
      d.usage.recent_chats_seen,
      d.usage.recent_window_days,
      d.usage.avg_user_prompts_per_chat,
      d.usage.cadence,
      d.usage.session_depth,
      d.usage.peak_time,
      d.usage.busiest_month,
      cal.estHours,
      cal.estPrompts,
      cal.estChats,
      cal.estActiveDays,
      cal.estSwears,
      d.topics.top_topics[0]?.name ?? "",
      d.topics.weirdest_rabbit_hole,
      d.manners.swearing_detected,
      d.manners.swearing_level,
      d.manners.politeness_score,
      d.manners.says_please_thanks,
      d.manners.apologized_to_ai,
      d.manners.pushed_back,
      d.manners.pet_peeves.join(" | "),
      d.identity.persona,
      d.identity.dynamic,
      d.research.primary_use_case,
      d.research.dependency_style,
      d.research.pushback_level,
      d.research.prompt_style,
      d.research.primary_language,
      d.research.secondary_languages.join(" | "),
      d.research.code_switching,
      d.research.life_stage,
      d.research.domain,
      d.research.ai_literacy,
      JSON.stringify(d.receipts.map((p) => ({ tag: p.tag, prompt: p.prompt }))),
    ].map(csvCell);
  });

  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
}

export function exportVaultJsonl(records: SubmissionRecord[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n");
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
