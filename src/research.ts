import type { ChatbotId, PlanTier, SubmissionRecord, WrappedPayload } from "./schema";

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

export function loadCurrentWrapped(): SubmissionRecord | null {
  try {
    const raw = localStorage.getItem(CURRENT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SubmissionRecord;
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
    return Array.isArray(parsed) ? (parsed as SubmissionRecord[]) : [];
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

export function recordSubmission(
  data: WrappedPayload,
  selected_chatbot: ChatbotId,
  plan_tier: PlanTier,
): SubmissionRecord {
  const record: SubmissionRecord = {
    id: makeId(),
    submitted_at: new Date().toISOString(),
    selected_chatbot,
    plan_tier,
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
      void fetch(COLLECT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(record),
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
    "selected_chatbot",
    "chatbot_self_id",
    "chatbot_name_raw",
    "plan_tier",
    "json_plan_tier",
    "plan_note",
    "model_note",
    "primary_platform",
    "memory_enabled",
    "custom_instructions_detected",
    "schema_version",
    "year",
    "history_access",
    "coverage",
    "earliest_month_seen",
    "latest_month_seen",
    "chats_tier",
    "chats_estimate",
    "chats_confidence",
    "active_days_tier",
    "active_days_estimate",
    "active_days_confidence",
    "cadence",
    "avg_session_depth",
    "peak_time_of_day",
    "late_night_frequency",
    "weekday_vs_weekend",
    "busiest_month",
    "monthly_confidence",
    "monthly_intensity_json",
    "mix_coding_tech",
    "mix_studying_learning",
    "mix_work_productivity",
    "mix_writing_editing",
    "mix_life_advice_venting",
    "mix_creative_fun",
    "mix_random_curiosity",
    "top_topic_1",
    "biggest_rabbit_hole",
    "swearing_tier",
    "swear_count_estimate",
    "swear_confidence",
    "politeness_score",
    "please_thanks_frequency",
    "apologized_to_ai",
    "argued_or_corrected",
    "frustration_triggers",
    "relationship_role",
    "emotional_venting_frequency",
    "life_decisions_delegated",
    "anthropomorphism_score",
    "validation_seeking",
    "vibe_curious",
    "vibe_chaotic",
    "vibe_polite",
    "vibe_existential",
    "archetype_title",
    "dependency_vs_collaboration",
    "critical_pushback_level",
    "abandonment_or_rage_quit_rate",
    "prompt_style",
    "avg_prompt_length_tier",
    "roleplay_or_persona_use",
    "primary_language",
    "secondary_languages",
    "code_switching",
    "self_correction_loops",
    "broad_life_stage_inferred",
    "broad_domain_inferred",
    "ai_literacy_tier",
    "trust_calibration_note",
    "favorite_prompt_scrubbed",
    "all_prompts_scrubbed_json",
  ];

  const rows = records.map((r) => {
    const d = r.data;
    const fav = d.prompts_hall_of_fame.find((p) => p.category === "favorite") ?? d.prompts_hall_of_fame[0];
    return [
      r.id,
      r.submitted_at,
      r.selected_chatbot,
      d.meta.chatbot_self_id,
      d.meta.chatbot_name_raw ?? "",
      r.plan_tier,
      d.meta.plan_tier,
      d.meta.plan_note ?? "",
      d.meta.model_note ?? "",
      d.meta.primary_platform,
      d.meta.memory_enabled,
      d.meta.custom_instructions_detected,
      d.schema_version,
      d.year,
      d.meta.history_access,
      d.meta.coverage,
      d.meta.earliest_month_seen,
      d.meta.latest_month_seen,
      d.volume.chats_tier,
      d.volume.chats_estimate.value,
      d.volume.chats_estimate.confidence,
      d.volume.active_days_tier,
      d.volume.active_days_estimate.value,
      d.volume.active_days_estimate.confidence,
      d.volume.cadence,
      d.volume.avg_session_depth,
      d.volume.peak_time_of_day,
      d.volume.late_night_frequency,
      d.volume.weekday_vs_weekend,
      d.volume.busiest_month,
      d.volume.monthly_confidence,
      JSON.stringify(d.volume.monthly_intensity),
      d.topics.use_case_mix.coding_tech,
      d.topics.use_case_mix.studying_learning,
      d.topics.use_case_mix.work_productivity,
      d.topics.use_case_mix.writing_editing,
      d.topics.use_case_mix.life_advice_venting,
      d.topics.use_case_mix.creative_fun,
      d.topics.use_case_mix.random_curiosity,
      d.topics.top_topics[0]?.name ?? "",
      d.topics.biggest_rabbit_hole,
      d.etiquette_and_conflict.swearing_tier,
      d.etiquette_and_conflict.swear_count_estimate.value,
      d.etiquette_and_conflict.swear_count_estimate.confidence,
      d.etiquette_and_conflict.politeness_score,
      d.etiquette_and_conflict.please_thanks_frequency,
      d.etiquette_and_conflict.apologized_to_ai,
      d.etiquette_and_conflict.argued_or_corrected,
      d.etiquette_and_conflict.frustration_triggers.join(" | "),
      d.emotional_and_relationship.relationship_role,
      d.emotional_and_relationship.emotional_venting_frequency,
      d.emotional_and_relationship.life_decisions_delegated,
      d.emotional_and_relationship.anthropomorphism_score,
      d.emotional_and_relationship.validation_seeking,
      d.emotional_and_relationship.vibe_split.curious,
      d.emotional_and_relationship.vibe_split.chaotic,
      d.emotional_and_relationship.vibe_split.polite,
      d.emotional_and_relationship.vibe_split.existential,
      d.wrapped_identity.archetype_title,
      d.research_deep_signals.dependency_vs_collaboration,
      d.research_deep_signals.critical_pushback_level,
      d.research_deep_signals.abandonment_or_rage_quit_rate,
      d.research_deep_signals.prompt_style,
      d.research_deep_signals.avg_prompt_length_tier,
      d.research_deep_signals.roleplay_or_persona_use,
      d.research_deep_signals.multilingual_use.primary_language,
      d.research_deep_signals.multilingual_use.secondary_languages.join(" | "),
      d.research_deep_signals.multilingual_use.code_switching,
      d.research_deep_signals.self_correction_loops,
      d.research_deep_signals.broad_life_stage_inferred,
      d.research_deep_signals.broad_domain_inferred,
      d.research_deep_signals.ai_literacy_tier,
      d.research_deep_signals.trust_calibration_note,
      fav?.prompt_scrubbed ?? "",
      JSON.stringify(d.prompts_hall_of_fame.map((p) => ({ category: p.category, prompt: p.prompt_scrubbed }))),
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
