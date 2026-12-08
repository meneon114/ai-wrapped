import {
  computeClientContentHash,
  containsCrisisOrSensitiveText,
  scrubPiiWithCount,
  sha256Hex,
} from "./parser";
import {
  CURRENT_YEAR,
  PROMPT_VERSION,
  SCHEMA_VERSION,
  type CommunityBenchmarks,
  type DonationReceipt,
  type GroundTruthAuditMetrics,
  type MicroSurveyAnswers,
  type WrappedPayload,
} from "./schema";

const RECEIPTS_KEY = "aiwrapped.receipts.v1";
const GROUP_ID_KEY = "aiwrapped.group_id.v1";

const API_BASE: string = ((import.meta.env.PUBLIC_RESEARCH_API_BASE as string | undefined) ?? "").trim().replace(/\/+$/, "");
const RESEARCH_ENABLED =
  String(import.meta.env.PUBLIC_RESEARCH_ENABLED ?? "").toLowerCase() === "true" && Boolean(API_BASE);
const TURNSTILE_SITE_KEY: string = ((import.meta.env.PUBLIC_TURNSTILE_SITE_KEY as string | undefined) ?? "").trim();

export const STUDY_META = {
  consentVersion: "indep-2026-v1",
  ethicsBasis:
    ((import.meta.env.PUBLIC_ETHICS_BASIS as string | undefined) ??
      (import.meta.env.PUBLIC_ERC_PROTOCOL as string | undefined) ??
      "").trim() || "Independent Minimal-Risk Study (Belmont & Menlo Report Compliant)",
  piName: ((import.meta.env.PUBLIC_PI_NAME as string | undefined) ?? "").trim() || "Md. Rijun Islam Neon",
  contactEmail: ((import.meta.env.PUBLIC_CONTACT_EMAIL as string | undefined) ?? "").trim() || "meneon911@gmail.com",
  withdrawalCutoff: ((import.meta.env.PUBLIC_WITHDRAWAL_CUTOFF as string | undefined) ?? "").trim() || "February 15, 2027",
  isLive: RESEARCH_ENABLED,
  apiBase: API_BASE,
  turnstileSiteKey: TURNSTILE_SITE_KEY,
};

export const isResearchCollectionLive = () => RESEARCH_ENABLED;

export type FunnelMilestone =
  | "prompt_copy"
  | "unwrap_local"
  | "unwrap_limited_history"
  | "story_complete"
  | "consent_t1"
  | "consent_t2";

// Strictly in-memory SPA lifecycle deduplication (ZERO sessionStorage, ZERO localStorage, ZERO cookies)
const sentMilestonesInMemory = new Set<string>();

export function pingFunnelMilestone(
  eventName: FunnelMilestone,
  chatbotId = "none",
  coverage = "none",
): void {
  if (!RESEARCH_ENABLED || typeof window === "undefined") return;
  const dedupKey = `${eventName}|${chatbotId}|${coverage}`;
  if (sentMilestonesInMemory.has(dedupKey)) return;
  sentMilestonesInMemory.add(dedupKey);
  try {
    void fetch(`${API_BASE}/metrics/ping`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_name: eventName, chatbot_id: chatbotId, coverage }),
      keepalive: true,
    });
  } catch {
    /* non-blocking */
  }
}

export type CoarseDeviceClass = "mobile" | "tablet" | "desktop" | "unknown";
export type CoarseOsFamily = "ios" | "android" | "windows" | "macos" | "linux" | "other" | "unknown";
export type LocalTimeBucket = "early_morning" | "morning" | "afternoon" | "evening" | "late_night" | "unknown";

export type CoarsePostConsentContext = {
  device_class: CoarseDeviceClass;
  os_family: CoarseOsFamily;
  local_time_bucket: LocalTimeBucket;
  client_tz_offset_min: number;
};

/**
 * Coarse non-fingerprinting context collected ONLY after explicit opt-in consent.
 * Never requests high-entropy User-Agent Client Hints, exact device model, GPS, or screen pixels.
 */
export function detectCoarseContext(): CoarsePostConsentContext {
  if (typeof navigator === "undefined") {
    return { device_class: "unknown", os_family: "unknown", local_time_bucket: "unknown", client_tz_offset_min: 0 };
  }
  const ua = navigator.userAgent || "";
  const isIpad = /iPad/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isIphone = /iPhone|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isAndroidMobile = isAndroid && /Mobile/i.test(ua);
  const isTablet = isIpad || (isAndroid && !isAndroidMobile) || /Tablet/i.test(ua);
  const isMobile = isIphone || isAndroidMobile || /Mobi/i.test(ua);

  const device_class: CoarseDeviceClass = isTablet ? "tablet" : isMobile ? "mobile" : "desktop";

  let os_family: CoarseOsFamily = "other";
  if (isIphone || isIpad) os_family = "ios";
  else if (isAndroid) os_family = "android";
  else if (/Windows/i.test(ua)) os_family = "windows";
  else if (/Macintosh|Mac OS X/i.test(ua)) os_family = "macos";
  else if (/Linux/i.test(ua)) os_family = "linux";

  const hour = new Date().getHours();
  let local_time_bucket: LocalTimeBucket = "unknown";
  if (hour >= 5 && hour < 8) local_time_bucket = "early_morning";
  else if (hour >= 8 && hour < 12) local_time_bucket = "morning";
  else if (hour >= 12 && hour < 17) local_time_bucket = "afternoon";
  else if (hour >= 17 && hour < 22) local_time_bucket = "evening";
  else local_time_bucket = "late_night";

  // Standard UTC offset minutes (e.g. UTC+6 Dhaka => +360)
  const client_tz_offset_min = -new Date().getTimezoneOffset();

  return { device_class, os_family, local_time_bucket, client_tz_offset_min };
}

export function randomHex(bytesLen = 32): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function makeUuidV7(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const ms = BigInt(Date.now());
  bytes[0] = Number((ms >> 40n) & 0xffn);
  bytes[1] = Number((ms >> 32n) & 0xffn);
  bytes[2] = Number((ms >> 24n) & 0xffn);
  bytes[3] = Number((ms >> 16n) & 0xffn);
  bytes[4] = Number((ms >> 8n) & 0xffn);
  bytes[5] = Number(ms & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function loadReceipts(): DonationReceipt[] {
  try {
    const raw = localStorage.getItem(RECEIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is DonationReceipt =>
        r &&
        typeof r === "object" &&
        (r.kind === "submission" || r.kind === "audit") &&
        typeof r.id === "string" &&
        typeof r.withdrawal_code === "string",
    );
  } catch {
    return [];
  }
}

export const RECEIPTS_CHANGED_EVENT = "aiwrapped:receipts-changed";

export function saveReceipts(receipts: DonationReceipt[]): void {
  try {
    localStorage.setItem(RECEIPTS_KEY, JSON.stringify(receipts.slice(0, 40)));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(RECEIPTS_CHANGED_EVENT));
    }
  } catch {
    /* storage blocked */
  }
}

/** Auto-prunes expired edit_token entries after 7 days (shared-PC hygiene). */
export function pruneExpiredEditTokens(): void {
  try {
    const receipts = loadReceipts();
    if (!receipts.length) return;
    const nowIso = new Date().toISOString();
    let changed = false;
    const cleaned = receipts.map((r) => {
      if (r.edit_token && r.edit_expires_at && r.edit_expires_at <= nowIso) {
        changed = true;
        const { edit_token: _dropTok, edit_expires_at: _dropExp, ...rest } = r;
        return rest;
      }
      return r;
    });
    if (changed) saveReceipts(cleaned);
  } catch {
    /* ignore */
  }
}

export function clearSavedReceiptsFromBrowser(): void {
  try {
    localStorage.removeItem(RECEIPTS_KEY);
    localStorage.removeItem(GROUP_ID_KEY);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(RECEIPTS_CHANGED_EVENT));
    }
  } catch {
    /* ignore */
  }
}

export function getOrCreateParticipantGroupId(): string {
  try {
    const existing = localStorage.getItem(GROUP_ID_KEY);
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
    const fresh = crypto.randomUUID();
    localStorage.setItem(GROUP_ID_KEY, fresh);
    return fresh;
  } catch {
    return makeUuidV7();
  }
}

export function formatReceiptsTxt(receipts: DonationReceipt[]): string {
  const lines = [
    `AI WRAPPED ${CURRENT_YEAR} - RESEARCH DONATION WITHDRAWAL RECEIPT`,
    `================================================================`,
    `Keep this file safe if you ever want to delete your donated data.`,
    `Because we store ZERO email addresses, names, or logins, this code`,
    `is the ONLY way to identify and erase your anonymous record.`,
    `Withdrawal cutoff before public dataset freeze: ${STUDY_META.withdrawalCutoff}`,
    `Delete anytime at: ${typeof location !== "undefined" ? `${location.origin}${location.pathname}#/withdraw` : "#/withdraw"}`,
    ``,
  ];
  for (const r of receipts) {
    lines.push(`Kind: ${r.kind}`);
    lines.push(`ID: ${r.id}`);
    lines.push(`Platform / Bot: ${r.platform_or_bot}`);
    lines.push(`Date (UTC): ${r.date_utc}`);
    lines.push(`Withdrawal Code: ${r.withdrawal_code}`);
    if (r.preview_only) lines.push(`Status: Local Preview Only (not transmitted)`);
    lines.push(`----------------------------------------------------------------`);
  }
  return lines.join("\n");
}

export type Tier2Draft = {
  topics: string[];
  eras: { q1: string; q2: string; q3_q4: string };
  repeated_prompts: string[];
  crisisFlaggedCount: number;
  scrubHitsCount: number;
};

/**
 * Prepares scrubbed, crisis-filtered Tier 2 mild text for interactive user preview & editing.
 * Automatically drops snippets matching self-harm/crisis/medical/illegal patterns (zero logging).
 */
export function prepareTier2Draft(data: WrappedPayload): Tier2Draft {
  let crisisFlaggedCount = 0;
  let scrubHitsCount = 0;

  const filterItem = (raw: string, maxLen: number): string | null => {
    const trimmed = raw.trim().slice(0, maxLen);
    if (!trimmed) return null;
    if (containsCrisisOrSensitiveText(trimmed)) {
      crisisFlaggedCount += 1;
      return null;
    }
    const { text, hits } = scrubPiiWithCount(trimmed, maxLen);
    scrubHitsCount += hits;
    return text || null;
  };

  const topics = data.topics.top_topics
    .map((t) => filterItem(t.name, 80))
    .filter((x): x is string => !!x)
    .slice(0, 4);

  const eras = {
    q1: filterItem(data.topics.eras.q1, 100) ?? "",
    q2: filterItem(data.topics.eras.q2, 100) ?? "",
    q3_q4: filterItem(data.topics.eras.q3_q4, 100) ?? "",
  };

  const repeated_prompts = data.repeated_prompts
    .slice(0, 3)
    .map((r) => filterItem(r.prompt, 180))
    .filter((x): x is string => !!x);

  return { topics, eras, repeated_prompts, crisisFlaggedCount, scrubHitsCount };
}

export type StrictDonationPayload = {
  consent_version: string;
  consent_tier: 1 | 2;
  age_18_confirmed: 1;
  participant_group_id: string | null;
  client_content_hash: string;
  withdrawal_token_hash: string;
  edit_token_hash: string;
  context: CoarsePostConsentContext;
  schema_version: string;
  prompt_version: string;
  has_display_name: 0 | 1;
  meta: {
    chatbot_id: WrappedPayload["meta"]["chatbot_id"];
    plan_tier: WrappedPayload["meta"]["plan_tier"];
    model_family: WrappedPayload["meta"]["model_family"];
    history_access: boolean;
    coverage: WrappedPayload["meta"]["coverage"];
    retrieval_method: WrappedPayload["meta"]["retrieval_method"];
    chats_sampled_approx: number | null;
    earliest_month_seen: number | null;
    latest_month_seen: number | null;
  };
  usage: {
    year: number;
    recent_chats_seen: number | null;
    recent_window_days: number | null;
    avg_user_prompts_per_chat: number | null;
    cadence: WrappedPayload["usage"]["cadence"];
    session_depth: WrappedPayload["usage"]["session_depth"];
    peak_time: WrappedPayload["usage"]["peak_time"];
    busiest_month: number | null;
    monthly_intensity: number[];
  };
  manners_empirical: {
    swearing_detected: boolean;
    swearing_level: WrappedPayload["manners"]["swearing_level"];
    says_please_thanks: WrappedPayload["manners"]["says_please_thanks"];
    apologized_to_ai: WrappedPayload["manners"]["apologized_to_ai"];
    pushed_back: WrappedPayload["manners"]["pushed_back"];
  };
  topics_categories: { category: WrappedPayload["topics"]["top_topics"][number]["category"]; share_pct: number }[];
  research: {
    primary_use_case: WrappedPayload["research"]["primary_use_case"];
    context_mix: WrappedPayload["research"]["context_mix"];
    intent_mix: WrappedPayload["research"]["intent_mix"];
    collaboration_mode: WrappedPayload["research"]["collaboration_mode"];
    emotional_reliance: WrappedPayload["research"]["emotional_reliance"];
    verification_habit: WrappedPayload["research"]["verification_habit"];
    pushback_level: WrappedPayload["research"]["pushback_level"];
    prompt_style: WrappedPayload["research"]["prompt_style"];
    primary_language: string;
    secondary_languages: string[];
    code_switching: WrappedPayload["research"]["code_switching"];
    life_stage: WrappedPayload["research"]["life_stage"];
    domain: WrappedPayload["research"]["domain"];
    ai_literacy: WrappedPayload["research"]["ai_literacy"];
  };
  quality_flags: string[];
  survey?: MicroSurveyAnswers;
  qualitative?: {
    scrubbed_topics: string[];
    scrubbed_eras: { q1: string; q2: string; q3_q4: string };
    scrubbed_repeated_prompts: string[];
    scrub_hits_count: number;
  };
  turnstile_token?: string;
};

/**
 * STRICT ALLOWLIST SERIALIZER:
 * Physically constructs a fresh payload containing ONLY approved Tier 1 (and optionally reviewed Tier 2) keys.
 * NEVER serializes local_profile.display_name, politeness_score, observed_swear_hits, calibrate.ts,
 * leak_report, out_of_context, classic_exchange, roast, graveyard, roman_empire, or awards.
 */
export async function buildDonationPayload(opts: {
  data: WrappedPayload;
  consentTier: 1 | 2;
  linkMultiAi: boolean;
  withdrawalTokenHash: string;
  editTokenHash: string;
  survey?: MicroSurveyAnswers;
  tier2Reviewed?: {
    topics: string[];
    eras: { q1: string; q2: string; q3_q4: string };
    repeated_prompts: string[];
    scrub_hits_count: number;
  };
  turnstileToken?: string;
}): Promise<StrictDonationPayload> {
  const { data, consentTier, linkMultiAi, withdrawalTokenHash, editTokenHash, survey, tier2Reviewed, turnstileToken } = opts;
  const client_content_hash = await computeClientContentHash(data);
  const context = detectCoarseContext();

  const payload: StrictDonationPayload = {
    consent_version: STUDY_META.consentVersion,
    consent_tier: consentTier,
    age_18_confirmed: 1,
    participant_group_id: linkMultiAi ? getOrCreateParticipantGroupId() : null,
    client_content_hash,
    withdrawal_token_hash: withdrawalTokenHash,
    edit_token_hash: editTokenHash,
    context,
    schema_version: SCHEMA_VERSION,
    prompt_version: data.prompt_version ?? PROMPT_VERSION,
    has_display_name: data.local_profile?.display_name ? 1 : 0,
    meta: {
      chatbot_id: data.meta.chatbot_id,
      plan_tier: data.meta.plan_tier,
      model_family: data.meta.model_family,
      history_access: data.meta.history_access,
      coverage: data.meta.coverage,
      retrieval_method: data.meta.retrieval_method,
      chats_sampled_approx: data.meta.chats_sampled_approx,
      earliest_month_seen: data.meta.earliest_month_seen,
      latest_month_seen: data.meta.latest_month_seen,
    },
    usage: {
      year: data.year,
      recent_chats_seen: data.usage.recent_chats_seen,
      recent_window_days: data.usage.recent_window_days,
      avg_user_prompts_per_chat: data.usage.avg_user_prompts_per_chat,
      cadence: data.usage.cadence,
      session_depth: data.usage.session_depth,
      peak_time: data.usage.peak_time,
      busiest_month: data.usage.busiest_month,
      monthly_intensity: data.usage.monthly_intensity.slice(0, 12),
    },
    manners_empirical: {
      swearing_detected: data.manners.swearing_detected,
      swearing_level: data.manners.swearing_level,
      says_please_thanks: data.manners.says_please_thanks,
      apologized_to_ai: data.manners.apologized_to_ai,
      pushed_back: data.manners.pushed_back,
    },
    topics_categories: data.topics.top_topics.map((t) => ({
      category: t.category,
      share_pct: t.share_pct,
    })),
    research: {
      primary_use_case: data.research.primary_use_case,
      context_mix: data.research.context_mix,
      intent_mix: data.research.intent_mix,
      collaboration_mode: data.research.collaboration_mode,
      emotional_reliance: data.research.emotional_reliance,
      verification_habit: data.research.verification_habit,
      pushback_level: data.research.pushback_level,
      prompt_style: data.research.prompt_style,
      primary_language: data.research.primary_language,
      secondary_languages: data.research.secondary_languages.slice(0, 3),
      code_switching: data.research.code_switching,
      life_stage: data.research.life_stage,
      domain: data.research.domain,
      ai_literacy: data.research.ai_literacy,
    },
    quality_flags: [...(data.quality_flags ?? [])],
  };

  if (survey) {
    payload.survey = survey;
  }

  if (consentTier === 2 && tier2Reviewed) {
    // Re-filter right before serialization in case the user typed sensitive text in the editor
    const safeTopics = tier2Reviewed.topics
      .map((s) => s.trim().slice(0, 80))
      .filter((s) => s && !containsCrisisOrSensitiveText(s))
      .map((s) => scrubPiiWithCount(s, 80).text)
      .slice(0, 4);
    const safePrompts = tier2Reviewed.repeated_prompts
      .map((s) => s.trim().slice(0, 180))
      .filter((s) => s && !containsCrisisOrSensitiveText(s))
      .map((s) => scrubPiiWithCount(s, 180).text)
      .slice(0, 3);
    payload.qualitative = {
      scrubbed_topics: safeTopics,
      scrubbed_eras: {
        q1: containsCrisisOrSensitiveText(tier2Reviewed.eras.q1) ? "" : scrubPiiWithCount(tier2Reviewed.eras.q1, 100).text,
        q2: containsCrisisOrSensitiveText(tier2Reviewed.eras.q2) ? "" : scrubPiiWithCount(tier2Reviewed.eras.q2, 100).text,
        q3_q4: containsCrisisOrSensitiveText(tier2Reviewed.eras.q3_q4)
          ? ""
          : scrubPiiWithCount(tier2Reviewed.eras.q3_q4, 100).text,
      },
      scrubbed_repeated_prompts: safePrompts,
      scrub_hits_count: tier2Reviewed.scrub_hits_count,
    };
  }

  if (turnstileToken) {
    payload.turnstile_token = turnstileToken;
  }

  return payload;
}

export async function submitDonation(opts: {
  data: WrappedPayload;
  consentTier: 1 | 2;
  linkMultiAi: boolean;
  survey?: MicroSurveyAnswers;
  tier2Reviewed?: {
    topics: string[];
    eras: { q1: string; q2: string; q3_q4: string };
    repeated_prompts: string[];
    scrub_hits_count: number;
  };
  turnstileToken?: string;
}): Promise<{ ok: true; receipt: DonationReceipt; alreadyRecorded?: boolean } | { ok: false; error: string }> {
  const withdrawalCode = randomHex(24);
  const editToken = randomHex(24);
  const withdrawalTokenHash = await sha256Hex(withdrawalCode);
  const editTokenHash = await sha256Hex(editToken);
  const dateUtc = new Date().toISOString().slice(0, 10);
  const editExpiresAt = new Date(Date.now() + 7 * 86400_000).toISOString();

  const payload = await buildDonationPayload({
    ...opts,
    withdrawalTokenHash,
    editTokenHash,
  });

  if (!RESEARCH_ENABLED) {
    const previewReceipt: DonationReceipt = {
      kind: "submission",
      id: makeUuidV7(),
      platform_or_bot: opts.data.meta.chatbot_id,
      date_utc: dateUtc,
      withdrawal_code: withdrawalCode,
      edit_token: editToken,
      edit_expires_at: editExpiresAt,
      consent_tier: opts.consentTier,
      survey_done: Boolean(opts.survey),
      linked_group: opts.linkMultiAi,
      preview_only: true,
      created_ms: Date.now(),
    };
    const next = [previewReceipt, ...loadReceipts()];
    saveReceipts(next);
    return { ok: true, receipt: previewReceipt };
  }

  try {
    const res = await fetch(`${API_BASE}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as {
      research_id?: string;
      status?: string;
      error?: string;
    };
    if (!res.ok || !json.research_id) {
      return { ok: false, error: json.error || `Submission failed (HTTP ${res.status}).` };
    }
    const receipt: DonationReceipt = {
      kind: "submission",
      id: json.research_id,
      platform_or_bot: opts.data.meta.chatbot_id,
      date_utc: dateUtc,
      withdrawal_code: withdrawalCode,
      edit_token: editToken,
      edit_expires_at: editExpiresAt,
      consent_tier: opts.consentTier,
      survey_done: Boolean(opts.survey),
      linked_group: opts.linkMultiAi,
      preview_only: false,
      created_ms: Date.now(),
    };
    const existing = loadReceipts().filter((r) => !(r.kind === "submission" && r.id === receipt.id));
    saveReceipts([receipt, ...existing]);
    pingFunnelMilestone(opts.consentTier === 2 ? "consent_t2" : "consent_t1", opts.data.meta.chatbot_id, opts.data.meta.coverage);
    return { ok: true, receipt, alreadyRecorded: json.status === "already_recorded" };
  } catch {
    return { ok: false, error: "Could not reach the research server. Your card download still works normally." };
  }
}

export async function submitPostDownloadSurvey(
  receipt: DonationReceipt,
  survey: MicroSurveyAnswers,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (receipt.preview_only || !RESEARCH_ENABLED) {
    const updated = loadReceipts().map((r) => (r.id === receipt.id ? { ...r, survey_done: true } : r));
    saveReceipts(updated);
    return { ok: true };
  }
  if (!receipt.edit_token) {
    return { ok: false, error: "Edit token expired (7-day window)." };
  }
  try {
    const res = await fetch(`${API_BASE}/submit/${encodeURIComponent(receipt.id)}/survey`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-Edit-Token": receipt.edit_token,
      },
      body: JSON.stringify(survey),
    });
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, error: j.error || `Could not save survey (HTTP ${res.status}).` };
    }
    const updated = loadReceipts().map((r) => (r.id === receipt.id ? { ...r, survey_done: true } : r));
    saveReceipts(updated);
    return { ok: true };
  } catch {
    return { ok: false, error: "Network error while saving survey." };
  }
}

export async function submitGroundTruthAudit(opts: {
  metrics: GroundTruthAuditMetrics;
  linkedReceipt?: DonationReceipt | null;
  turnstileToken?: string;
}): Promise<{ ok: true; receipt?: DonationReceipt; auditId: string } | { ok: false; error: string }> {
  const dateUtc = new Date().toISOString().slice(0, 10);
  const linked = opts.linkedReceipt && opts.linkedReceipt.edit_token ? opts.linkedReceipt : null;

  let withdrawalCode = "";
  let withdrawalTokenHash: string | null = null;
  if (!linked) {
    withdrawalCode = randomHex(24);
    withdrawalTokenHash = await sha256Hex(withdrawalCode);
  }

  const body = {
    research_id: linked ? linked.id : null,
    withdrawal_token_hash: withdrawalTokenHash,
    consent_version: STUDY_META.consentVersion,
    age_18_confirmed: 1,
    personal_export_confirmed: 1,
    metrics: opts.metrics,
    turnstile_token: opts.turnstileToken,
  };

  if (!RESEARCH_ENABLED || linked?.preview_only) {
    const auditId = makeUuidV7();
    if (!linked) {
      const receipt: DonationReceipt = {
        kind: "audit",
        id: auditId,
        platform_or_bot: opts.metrics.platform,
        date_utc: dateUtc,
        withdrawal_code: withdrawalCode,
        preview_only: true,
        created_ms: Date.now(),
      };
      saveReceipts([receipt, ...loadReceipts()]);
      return { ok: true, auditId, receipt };
    }
    return { ok: true, auditId };
  }

  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (linked?.edit_token) headers["X-Edit-Token"] = linked.edit_token;
    const res = await fetch(`${API_BASE}/audit`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { audit_id?: string; error?: string };
    if (!res.ok || !json.audit_id) {
      return { ok: false, error: json.error || `Audit upload failed (HTTP ${res.status}).` };
    }
    if (!linked) {
      const receipt: DonationReceipt = {
        kind: "audit",
        id: json.audit_id,
        platform_or_bot: opts.metrics.platform,
        date_utc: dateUtc,
        withdrawal_code: withdrawalCode,
        preview_only: false,
        created_ms: Date.now(),
      };
      saveReceipts([receipt, ...loadReceipts()]);
      return { ok: true, auditId: json.audit_id, receipt };
    }
    return { ok: true, auditId: json.audit_id };
  } catch {
    return { ok: false, error: "Could not reach the audit server." };
  }
}

export async function withdrawItems(
  items: { kind: "submission" | "audit"; id: string; withdrawal_code: string; preview_only?: boolean }[],
): Promise<{ ok: true; deleted: number } | { ok: false; error: string }> {
  if (!items.length) return { ok: true, deleted: 0 };

  const localOnly = items.filter((x) => x.preview_only || !RESEARCH_ENABLED);
  const remoteItems = items.filter((x) => !x.preview_only && RESEARCH_ENABLED);

  let deletedCount = localOnly.length;

  if (remoteItems.length > 0) {
    try {
      const res = await fetch(`${API_BASE}/withdraw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: remoteItems.slice(0, 10).map((x) => ({
            kind: x.kind,
            id: x.id,
            withdrawal_code: x.withdrawal_code,
          })),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { rows_deleted?: number; error?: string };
      if (!res.ok) {
        return { ok: false, error: json.error || `Withdrawal failed (HTTP ${res.status}).` };
      }
      deletedCount += json.rows_deleted ?? 0;
    } catch {
      return { ok: false, error: "Network error while requesting deletion." };
    }
  }

  const removeIds = new Set(items.map((x) => `${x.kind}:${x.id}`));
  const remaining = loadReceipts().filter((r) => !removeIds.has(`${r.kind}:${r.id}`));
  saveReceipts(remaining);
  if (!remaining.some((r) => r.linked_group)) {
    try {
      localStorage.removeItem(GROUP_ID_KEY);
    } catch {
      /* ignore */
    }
  }

  return { ok: true, deleted: deletedCount };
}

/**
 * Baseline reference benchmarks grounded in published NBER WP #34255 (Chatterji et al., 2025)
 * and Anthropic Economic Index / Clio (2025-2026) reports, displayed transparently whenever
 * live D1 sample size is below k >= 5 or in Local Preview Mode.
 */
export const BASELINE_BENCHMARKS: CommunityBenchmarks = {
  source: "baseline_reference",
  sample_size: 0,
  context_mix: { work_pct: 30, academic_pct: 22, personal_pct: 48 },
  intent_mix: { asking_pct: 49, doing_pct: 40, expressing_pct: 11 },
  avg_tools_used: 2.3,
  share_paid_pct: 34,
  share_multilingual_pct: 38,
  by_bot: {
    chatgpt: { n: 0, top_mode: "learning_exploration", doing_pct: 40, asking_pct: 49 },
    claude: { n: 0, top_mode: "task_iteration", doing_pct: 58, asking_pct: 34 },
    gemini: { n: 0, top_mode: "learning_exploration", doing_pct: 38, asking_pct: 52 },
  },
};

export async function fetchCommunityBenchmarks(): Promise<CommunityBenchmarks> {
  if (!RESEARCH_ENABLED) return BASELINE_BENCHMARKS;
  try {
    const res = await fetch(`${API_BASE}/benchmarks`);
    if (!res.ok) return BASELINE_BENCHMARKS;
    const data = (await res.json()) as CommunityBenchmarks;
    if (!data || typeof data.sample_size !== "number" || data.sample_size < 5) {
      return BASELINE_BENCHMARKS;
    }
    return data;
  } catch {
    return BASELINE_BENCHMARKS;
  }
}

let turnstilePromise: Promise<void> | null = null;

/** Lazy-loads Cloudflare Turnstile ONLY when a user opens an opt-in consent surface. */
export function ensureTurnstileScript(): Promise<void> {
  if (!TURNSTILE_SITE_KEY || typeof document === "undefined") return Promise.resolve();
  if (turnstilePromise) return turnstilePromise;
  turnstilePromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
    if (existing) {
      resolve();
      return;
    }
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => resolve();
    document.head.appendChild(s);
  });
  return turnstilePromise;
}
