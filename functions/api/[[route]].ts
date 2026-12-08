import {
  containsCrisisOrSensitiveText,
  normalizeIsoLanguage,
  normalizeModelFamily,
  scrubPiiWithCount,
  sha256Hex,
} from "../../src/parser";

// Minimal Cloudflare Pages Functions + D1 runtime interfaces (zero extra devDependency required)
interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: { changes?: number; rows_read?: number; rows_written?: number };
}
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}
interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}
interface CfProperties {
  country?: string;
  timezone?: string;
  botManagement?: { score?: number; verifiedBot?: boolean };
}
interface Env {
  DB: D1Database;
  ADMIN_EXPORT_KEY?: string;
  RATE_LIMIT_PEPPER?: string;
  TURNSTILE_SECRET_KEY?: string;
  ENABLE_FUNNEL_PING?: string;
  ALLOWED_ORIGINS?: string;
}
interface PagesContext {
  request: Request & { cf?: CfProperties };
  env: Env;
  params: { route?: string | string[] };
}

const HEX64_RE = /^[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FUNNEL_EVENTS = new Set([
  "prompt_copy",
  "unwrap_local",
  "unwrap_limited_history",
  "story_complete",
  "consent_t1",
  "consent_t2",
]);

const CHATBOT_SET = new Set(["chatgpt", "claude", "gemini", "other"]);
const PLAN_SET = new Set(["free", "paid", "team_enterprise", "unknown"]);
const COVERAGE_SET = new Set(["full_year", "most_of_year", "recent_months", "memory_only", "almost_none"]);
const RETRIEVAL_SET = new Set(["full_search_tools", "partial_search", "saved_memory_only", "current_context_only", "unknown"]);
const DEVICE_SET = new Set(["mobile", "tablet", "desktop", "unknown"]);
const OS_SET = new Set(["ios", "android", "windows", "macos", "linux", "other", "unknown"]);
const TIME_BUCKET_SET = new Set(["early_morning", "morning", "afternoon", "evening", "late_night", "unknown"]);
const CADENCE_SET = new Set(["multiple_daily", "daily", "few_times_week", "weekly", "occasional", "unknown"]);
const DEPTH_SET = new Set(["quick_lookup", "back_and_forth", "deep_dive", "marathon", "unknown"]);
const PEAK_SET = new Set(["early_morning", "morning", "afternoon", "evening", "late_night", "chaotic_2am", "unknown"]);
const SWEAR_SET = new Set(["none", "mild", "spicy", "sailor", "unknown"]);
const PLEASE_SET = new Set(["never", "rare", "sometimes", "often", "always", "unknown"]);
const SIMPLE_SET = new Set(["never", "rarely", "sometimes", "often", "unknown"]);
const COLLAB_SET = new Set(["directive_automation", "task_iteration", "learning_exploration", "validation_review", "mixed", "unknown"]);
const EMO_SET = new Set(["none", "occasional_venting", "companion_like", "personal_counsel", "unknown"]);
const VERIFY_SET = new Set(["accepts_as_is", "spot_checks", "cross_checks_sources", "tests_and_iterates", "unknown"]);
const USE_CASE_SET = new Set(["coding_tech", "studying_learning", "work_productivity", "writing_editing", "life_advice", "creative_fun", "curiosity", "unknown"]);
const PUSHBACK_SET = new Set(["blind_trust", "occasional", "frequent", "challenger", "unknown"]);
const STYLE_SET = new Set(["one_liner", "casual", "structured", "iterative", "mixed", "unknown"]);
const CODE_SWITCH_SET = new Set(["never", "rare", "sometimes", "often", "unknown"]);
const STAGE_SET = new Set(["student", "early_career", "pro", "builder", "researcher", "general", "unknown"]);
const DOMAIN_SET = new Set(["tech", "stem", "business", "creative", "health_life", "humanities", "general", "unknown"]);
const LITERACY_SET = new Set(["beginner", "everyday", "power_user", "builder", "unknown"]);
const TOPIC_CAT_SET = new Set([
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
]);
const OFF_DIM_SET = new Set(["spot_on", "volume", "topics", "tone"]);
const ROLE_SET = new Set(["undergrad", "grad", "dev_eng", "non_tech_pro", "researcher", "other"]);
const AGE_SET = new Set(["18-24", "25-34", "35-44", "45+"]);
const TOOL_SET = new Set(["chatgpt", "claude", "gemini", "deepseek", "perplexity", "copilot_cursor", "other"]);
const AUDIT_PLATFORM_SET = new Set(["chatgpt", "claude", "gemini"]);
const SESSION_METHOD_SET = new Set(["native_thread", "30min_gap_heuristic"]);

// Ephemeral isolate RAM sliding-window rate limiter (raw IP is hashed with daily salt and immediately discarded)
const rateBuckets = new Map<string, { count: number; resetMs: number }>();

function pruneBuckets(nowMs: number) {
  if (rateBuckets.size < 4000) return;
  for (const [k, v] of rateBuckets) {
    if (v.resetMs <= nowMs) rateBuckets.delete(k);
  }
}

async function checkRateLimit(
  bucket: string,
  req: Request,
  pepper: string,
  limitPerMinute: number,
): Promise<boolean> {
  const ip = req.headers.get("CF-Connecting-IP") || "0.0.0.0";
  const day = new Date().toISOString().slice(0, 10);
  const key = await sha256Hex(`${day}|${pepper}|${bucket}|${ip}`);
  const now = Date.now();
  pruneBuckets(now);
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetMs <= now) {
    rateBuckets.set(key, { count: 1, resetMs: now + 60_000 });
    return true;
  }
  if (entry.count >= limitPerMinute) return false;
  entry.count += 1;
  return true;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const subtle = crypto.subtle as SubtleCrypto & { timingSafeEqual?: (x: ArrayBufferView, y: ArrayBufferView) => boolean };
  if (typeof subtle.timingSafeEqual === "function") {
    return subtle.timingSafeEqual(ab, bb);
  }
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

function makeUuidV7(): string {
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

function enumOr(v: unknown, set: Set<string>, fallback: string): string {
  return typeof v === "string" && set.has(v) ? v : fallback;
}

function intOrNull(v: unknown, min: number, max: number): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const n = Math.round(v);
  return Math.max(min, Math.min(max, n));
}

function realOrNull(v: unknown, min: number, max: number): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return Math.max(min, Math.min(max, Math.round(v * 10000) / 10000));
}

function computeIanaOffsetMinutes(tz: string | undefined): number | null {
  if (!tz) return null;
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      timeZoneName: "shortOffset",
    }).formatToParts(now);
    const tzPart = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
    if (tzPart === "GMT" || tzPart === "UTC") return 0;
    const m = tzPart.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
    if (!m) return null;
    const sign = m[1] === "-" ? -1 : 1;
    const hrs = Number(m[2]);
    const mins = m[3] ? Number(m[3]) : 0;
    return sign * (hrs * 60 + mins);
  } catch {
    return null;
  }
}

function jsonResp(data: unknown, status = 200, corsOrigin?: string | null): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (corsOrigin) {
    headers["Access-Control-Allow-Origin"] = corsOrigin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Edit-Token";
    headers["Vary"] = "Origin";
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function resolveCorsOrigin(req: Request, env: Env): string | null {
  const origin = req.headers.get("Origin");
  if (!origin) return null;
  const reqOrigin = new URL(req.url).origin;
  if (origin === reqOrigin) return origin;
  const allowed = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.includes(origin) ? origin : null;
}

function isSameOriginAllowed(req: Request, env: Env): boolean {
  const secFetch = req.headers.get("Sec-Fetch-Site");
  if (secFetch === "same-origin") return true;
  const origin = req.headers.get("Origin");
  if (!origin) return false;
  return resolveCorsOrigin(req, env) !== null;
}

function isLikelyBot(req: Request & { cf?: CfProperties }): boolean {
  if (req.cf?.botManagement?.verifiedBot) return true;
  if (typeof req.cf?.botManagement?.score === "number" && req.cf.botManagement.score < 20) return true;
  const ua = (req.headers.get("User-Agent") ?? "").toLowerCase();
  if (!ua || ua.length < 12) return true;
  return /bot|crawler|spider|headless|curl\/|wget\/|python-requests|scrapy|lighthouse|playwright|puppeteer/.test(ua);
}

async function readBoundedJson(req: Request, maxBytes: number): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: number; error: string }> {
  const lenHeader = req.headers.get("Content-Length");
  if (lenHeader && Number(lenHeader) > maxBytes) {
    return { ok: false, status: 413, error: `Payload exceeds ${maxBytes} bytes.` };
  }
  const text = await req.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return { ok: false, status: 413, error: `Payload exceeds ${maxBytes} bytes.` };
  }
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: "Expected JSON object." };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON body." };
  }
}

async function verifyTurnstile(token: unknown, env: Env): Promise<boolean> {
  if (!env.TURNSTILE_SECRET_KEY) return true;
  if (typeof token !== "string" || token.length < 10 || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({
      secret: env.TURNSTILE_SECRET_KEY,
      response: token,
    });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function parseSurveyInput(raw: unknown): {
  fidelity: number;
  offDim: string;
  toolsJson: string;
  primaryTool: string;
  cadence: string;
  role: string;
  ageBand: string;
} | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const s = raw as Record<string, unknown>;
  const fidelity = intOrNull(s.survey_fidelity_1_5, 1, 5);
  if (fidelity === null) return null;
  const offDim = enumOr(s.survey_off_dimension, OFF_DIM_SET, "spot_on");
  const rawTools = Array.isArray(s.survey_tools_used) ? s.survey_tools_used : [];
  const tools = Array.from(new Set(rawTools.filter((t): t is string => typeof t === "string" && TOOL_SET.has(t)))).slice(0, 7);
  const primaryTool = enumOr(s.survey_primary_tool, TOOL_SET, tools[0] ?? "other");
  const cadence = enumOr(s.survey_self_cadence, CADENCE_SET, "unknown");
  const role = enumOr(s.survey_self_role, ROLE_SET, "other");
  const ageBand = enumOr(s.survey_age_band, AGE_SET, "18-24");
  return {
    fidelity,
    offDim,
    toolsJson: JSON.stringify(tools),
    primaryTool,
    cadence,
    role,
    ageBand,
  };
}

function parseQualitativeInput(raw: unknown): {
  topicsJson: string;
  erasJson: string;
  promptsJson: string;
  scrubHits: number;
} | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const q = raw as Record<string, unknown>;
  let scrubHits = intOrNull(q.scrub_hits_count, 0, 1000) ?? 0;

  const cleanText = (v: unknown, max: number): string | null => {
    if (typeof v !== "string") return null;
    const bounded = v.slice(0, max * 2).trim();
    if (!bounded || containsCrisisOrSensitiveText(bounded)) return null;
    const res = scrubPiiWithCount(bounded, max * 2);
    scrubHits += res.hits;
    return res.text.slice(0, max) || null;
  };

  const topics = (Array.isArray(q.scrubbed_topics) ? q.scrubbed_topics : [])
    .slice(0, 4)
    .map((x) => cleanText(x, 80))
    .filter((x): x is string => !!x);

  const erasObj = (q.scrubbed_eras && typeof q.scrubbed_eras === "object" ? q.scrubbed_eras : {}) as Record<string, unknown>;
  const eras = {
    q1: cleanText(erasObj.q1, 100) ?? "",
    q2: cleanText(erasObj.q2, 100) ?? "",
    q3_q4: cleanText(erasObj.q3_q4, 100) ?? "",
  };

  const prompts = (Array.isArray(q.scrubbed_repeated_prompts) ? q.scrubbed_repeated_prompts : [])
    .slice(0, 3)
    .map((x) => cleanText(x, 180))
    .filter((x): x is string => !!x);

  return {
    topicsJson: JSON.stringify(topics),
    erasJson: JSON.stringify(eras),
    promptsJson: JSON.stringify(prompts),
    scrubHits,
  };
}

async function verifyEditToken(
  db: D1Database,
  researchId: string,
  req: Request,
): Promise<{ ok: true; editExpiresAt: string } | { ok: false; status: number; error: string }> {
  if (!UUID_RE.test(researchId)) return { ok: false, status: 400, error: "Invalid research_id." };
  const rawToken = (req.headers.get("X-Edit-Token") ?? "").trim();
  if (!rawToken || rawToken.length < 16 || rawToken.length > 128) {
    return { ok: false, status: 401, error: "Missing X-Edit-Token." };
  }
  const row = await db
    .prepare("SELECT edit_token_hash, edit_expires_at FROM submissions WHERE research_id = ?")
    .bind(researchId)
    .first<{ edit_token_hash: string; edit_expires_at: string }>();
  if (!row) return { ok: false, status: 404, error: "Submission not found." };
  const candidateHash = await sha256Hex(rawToken);
  if (!timingSafeEqualHex(candidateHash, row.edit_token_hash)) {
    return { ok: false, status: 403, error: "Invalid edit token." };
  }
  if (row.edit_expires_at <= new Date().toISOString()) {
    return { ok: false, status: 409, error: "Edit window expired." };
  }
  return { ok: true, editExpiresAt: row.edit_expires_at };
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env, params } = context;
  const cors = resolveCorsOrigin(request, env);
  const method = request.method.toUpperCase();
  const routeParts = Array.isArray(params.route)
    ? params.route
    : typeof params.route === "string"
      ? params.route.split("/").filter(Boolean)
      : [];
  const path = "/" + routeParts.join("/");
  const pepper = env.RATE_LIMIT_PEPPER || "default-dev-pepper";

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: cors
        ? {
            "Access-Control-Allow-Origin": cors,
            "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Edit-Token",
            "Access-Control-Max-Age": "86400",
          }
        : undefined,
    });
  }

  if (method === "GET" && path === "/health") {
    const check = await env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>();
    return jsonResp(
      { ok: check?.ok === 1, service: "ai-wrapped-2026", db: "eu-d1", date_utc: new Date().toISOString().slice(0, 10) },
      200,
      cors,
    );
  }

  /* ------------------------- 7b. GET /api/admin/stats ------------------------- */
  if (method === "GET" && path === "/admin/stats") {
    if (!env.ADMIN_EXPORT_KEY) {
      return jsonResp({ error: "Admin stats not configured." }, 503, cors);
    }
    const authHeader = request.headers.get("Authorization") ?? "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!bearer) return jsonResp({ error: "Unauthorized." }, 401, cors);
    const [gotHash, expectedHash] = await Promise.all([sha256Hex(bearer), sha256Hex(env.ADMIN_EXPORT_KEY)]);
    if (!timingSafeEqualHex(gotHash, expectedHash)) {
      return jsonResp({ error: "Forbidden." }, 403, cors);
    }

    const [totals, byBot, byCountry, funnel, audits, withdrawals] = await Promise.all([
      env.DB.prepare(
        "SELECT COUNT(*) AS total, SUM(CASE WHEN is_research_eligible = 1 THEN 1 ELSE 0 END) AS eligible FROM submissions",
      ).first<{ total: number; eligible: number }>(),
      env.DB.prepare("SELECT chatbot_id, COUNT(*) AS n FROM submissions GROUP BY chatbot_id ORDER BY n DESC").all(),
      env.DB.prepare(
        "SELECT COALESCE(country_code, 'UNKNOWN') AS country_code, COUNT(*) AS n FROM submissions GROUP BY country_code ORDER BY n DESC LIMIT 20",
      ).all(),
      env.DB.prepare(
        "SELECT event_name, SUM(count) AS total FROM daily_funnel_counters GROUP BY event_name ORDER BY total DESC",
      ).all(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM ground_truth_audits").first<{ n: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS events, COALESCE(SUM(rows_deleted), 0) AS rows_deleted FROM withdrawal_ledger").first<{
        events: number;
        rows_deleted: number;
      }>(),
    ]);

    return jsonResp(
      {
        submissions_total: totals?.total ?? 0,
        submissions_eligible: totals?.eligible ?? 0,
        audits_total: audits?.n ?? 0,
        withdrawals: withdrawals ?? { events: 0, rows_deleted: 0 },
        by_bot: byBot.results ?? [],
        by_country: byCountry.results ?? [],
        funnel_totals: funnel.results ?? [],
      },
      200,
      cors,
    );
  }

  /* --------------------------- 1. POST /api/metrics/ping --------------------------- */
  if (method === "POST" && path === "/metrics/ping") {
    if (env.ENABLE_FUNNEL_PING === "0") {
      return jsonResp({ ok: true, skipped: true }, 200, cors);
    }
    if (!isSameOriginAllowed(request, env)) {
      return jsonResp({ error: "Forbidden origin." }, 403, cors);
    }
    if (isLikelyBot(request)) {
      return jsonResp({ ok: true }, 200, cors);
    }
    if (!(await checkRateLimit("ping", request, pepper, 20))) {
      return jsonResp({ error: "Rate limit exceeded." }, 429, cors);
    }
    const body = await readBoundedJson(request, 1024);
    if (!body.ok) return jsonResp({ error: body.error }, body.status, cors);

    const eventName = typeof body.data.event_name === "string" ? body.data.event_name : "";
    if (!FUNNEL_EVENTS.has(eventName)) {
      return jsonResp({ error: "Unknown funnel event." }, 400, cors);
    }
    const chatbotId = enumOr(body.data.chatbot_id, new Set(["chatgpt", "claude", "gemini", "other", "none"]), "none");
    const coverage = enumOr(body.data.coverage, new Set(["full_year", "most_of_year", "recent_months", "memory_only", "almost_none", "none"]), "none");
    const dateUtc = new Date().toISOString().slice(0, 10);

    await env.DB.prepare(
      `INSERT INTO daily_funnel_counters (date_utc, event_name, chatbot_id, coverage, count)
       VALUES (?, ?, ?, ?, 1)
       ON CONFLICT(date_utc, event_name, chatbot_id, coverage) DO UPDATE SET count = count + 1`,
    )
      .bind(dateUtc, eventName, chatbotId, coverage)
      .run();

    return jsonResp({ ok: true }, 200, cors);
  }

  /* --------------------------- 2. POST /api/submit --------------------------- */
  if (method === "POST" && path === "/submit") {
    if (!(await checkRateLimit("submit", request, pepper, 5))) {
      return jsonResp({ error: "Too many submissions. Please wait a minute." }, 429, cors);
    }
    const body = await readBoundedJson(request, 48 * 1024);
    if (!body.ok) return jsonResp({ error: body.error }, body.status, cors);
    const d = body.data;

    if (!(await verifyTurnstile(d.turnstile_token, env))) {
      return jsonResp({ error: "Bot verification failed." }, 403, cors);
    }

    if (d.age_18_confirmed !== 1) {
      return jsonResp({ error: "Age 18+ confirmation is required." }, 400, cors);
    }

    const consentTier = d.consent_tier === 2 ? 2 : 1;
    const consentVersion = typeof d.consent_version === "string" ? d.consent_version.slice(0, 32) : "erc-2026-v1";
    const withdrawalHash = typeof d.withdrawal_token_hash === "string" ? d.withdrawal_token_hash.toLowerCase() : "";
    const editHash = typeof d.edit_token_hash === "string" ? d.edit_token_hash.toLowerCase() : "";
    const payloadHash = typeof d.client_content_hash === "string" ? d.client_content_hash.toLowerCase() : "";

    if (!HEX64_RE.test(withdrawalHash) || !HEX64_RE.test(editHash) || !HEX64_RE.test(payloadHash)) {
      return jsonResp({ error: "Invalid SHA-256 token or content hash." }, 400, cors);
    }

    const groupId =
      typeof d.participant_group_id === "string" && UUID_RE.test(d.participant_group_id)
        ? d.participant_group_id
        : null;

    const meta = (d.meta && typeof d.meta === "object" ? d.meta : {}) as Record<string, unknown>;
    const usage = (d.usage && typeof d.usage === "object" ? d.usage : {}) as Record<string, unknown>;
    const manners = (d.manners_empirical && typeof d.manners_empirical === "object" ? d.manners_empirical : {}) as Record<string, unknown>;
    const research = (d.research && typeof d.research === "object" ? d.research : {}) as Record<string, unknown>;
    const ctx = (d.context && typeof d.context === "object" ? d.context : {}) as Record<string, unknown>;

    const chatbotId = enumOr(meta.chatbot_id, CHATBOT_SET, "other");
    const planTier = enumOr(meta.plan_tier, PLAN_SET, "unknown");
    const modelFamily = normalizeModelFamily(meta.model_family, null);
    const coverage = enumOr(meta.coverage, COVERAGE_SET, "memory_only");
    const historyAccess = meta.history_access === false ? 0 : 1;
    const retrievalMethod = enumOr(meta.retrieval_method, RETRIEVAL_SET, "unknown");
    const chatsSampled = intOrNull(meta.chats_sampled_approx, 0, 5000);
    const earliestMonth = intOrNull(meta.earliest_month_seen, 1, 12);
    const latestMonth = intOrNull(meta.latest_month_seen, 1, 12);

    // Idempotent return on same-group exact content replay (prevents idx_sub_group_dedup SQLITE_CONSTRAINT)
    if (groupId) {
      const existing = await env.DB.prepare(
        "SELECT research_id FROM submissions WHERE participant_group_id = ? AND chatbot_id = ? AND payload_hash = ?",
      )
        .bind(groupId, chatbotId, payloadHash)
        .first<{ research_id: string }>();
      if (existing) {
        return jsonResp({ status: "already_recorded", research_id: existing.research_id }, 200, cors);
      }
    }

    const qualityFlags = new Set<string>(
      Array.isArray(d.quality_flags)
        ? d.quality_flags.filter((x): x is string => typeof x === "string" && x.length <= 40).slice(0, 10)
        : [],
    );

    let isResearchEligible = coverage === "almost_none" || historyAccess === 0 ? 0 : 1;

    // Cross-group duplicate detection (skipped for almost_none boilerplate)
    if (coverage !== "almost_none") {
      const dup = await env.DB.prepare("SELECT research_id FROM submissions WHERE payload_hash = ? LIMIT 1")
        .bind(payloadHash)
        .first<{ research_id: string }>();
      if (dup) {
        qualityFlags.add("DUPLICATE_PAYLOAD_HASH");
        isResearchEligible = 0;
      }
    }

    const submittedDateUtc = new Date().toISOString().slice(0, 10);
    const editExpiresAt = new Date(Date.now() + 7 * 86400_000).toISOString();
    const countryCode = typeof request.cf?.country === "string" ? request.cf.country.slice(0, 2).toUpperCase() : null;
    const clientOffset = intOrNull(ctx.client_tz_offset_min, -720, 840);
    const cfOffset = computeIanaOffsetMinutes(request.cf?.timezone);
    const tzMismatch = clientOffset !== null && cfOffset !== null && Math.abs(clientOffset - cfOffset) > 60 ? 1 : 0;

    const deviceClass = enumOr(ctx.device_class, DEVICE_SET, "unknown");
    const osFamily = enumOr(ctx.os_family, OS_SET, "unknown");
    const localTimeBucket = enumOr(ctx.local_time_bucket, TIME_BUCKET_SET, "unknown");

    const rawMonthly = Array.isArray(usage.monthly_intensity) ? usage.monthly_intensity : [];
    const monthlyArr = Array.from({ length: 12 }, (_, i) => intOrNull(rawMonthly[i], 0, 10) ?? 0);

    const rawTopics = Array.isArray(d.topics_categories) ? d.topics_categories.slice(0, 4) : [];
    const safeTopics = rawTopics.map((item) => {
      const t = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
      return {
        category: enumOr(t.category, TOPIC_CAT_SET, "unknown"),
        share_pct: intOrNull(t.share_pct, 1, 100) ?? 25,
      };
    });

    const ctxMix = (research.context_mix && typeof research.context_mix === "object" ? research.context_mix : null) as Record<string, unknown> | null;
    const intMix = (research.intent_mix && typeof research.intent_mix === "object" ? research.intent_mix : null) as Record<string, unknown> | null;

    const allowMix = historyAccess === 1 && coverage !== "almost_none";
    const ctxWork = allowMix && ctxMix ? intOrNull(ctxMix.work_pct, 0, 100) : null;
    const ctxAcad = allowMix && ctxMix ? intOrNull(ctxMix.academic_pct, 0, 100) : null;
    const ctxPers = allowMix && ctxMix ? intOrNull(ctxMix.personal_pct, 0, 100) : null;
    const validCtx = ctxWork !== null && ctxAcad !== null && ctxPers !== null && ctxWork + ctxAcad + ctxPers === 100;

    const intAsk = allowMix && intMix ? intOrNull(intMix.asking_pct, 0, 100) : null;
    const intDo = allowMix && intMix ? intOrNull(intMix.doing_pct, 0, 100) : null;
    const intExp = allowMix && intMix ? intOrNull(intMix.expressing_pct, 0, 100) : null;
    const validInt = intAsk !== null && intDo !== null && intExp !== null && intAsk + intDo + intExp === 100;

    const primaryLang = normalizeIsoLanguage(research.primary_language, "unknown");
    const secLangs = Array.from(
      new Set(
        (Array.isArray(research.secondary_languages) ? research.secondary_languages : [])
          .slice(0, 3)
          .map((x) => normalizeIsoLanguage(x, "unknown"))
          .filter((x) => x !== "unknown" && x !== primaryLang),
      ),
    );

    const parsedSurvey = parseSurveyInput(d.survey);
    const surveySubmittedAt = parsedSurvey ? submittedDateUtc : null;
    const parsedQual = consentTier === 2 ? parseQualitativeInput(d.qualitative) : null;
    const effectiveTier = consentTier === 2 && parsedQual ? 2 : 1;

    const researchId = makeUuidV7();
    const statements: D1PreparedStatement[] = [
      env.DB.prepare(
        `INSERT INTO submissions (
          research_id, participant_group_id, submitted_date_utc, local_time_bucket,
          country_code, tz_mismatch, device_class, os_family,
          consent_version, consent_tier, age_18_confirmed,
          withdrawal_token_hash, edit_token_hash, edit_expires_at, survey_submitted_at,
          payload_hash, schema_version, prompt_version, chatbot_id, plan_tier, model_family,
          history_access, coverage, retrieval_method, chats_sampled_approx, has_display_name,
          quality_flags, is_research_eligible
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        researchId,
        groupId,
        submittedDateUtc,
        localTimeBucket,
        countryCode,
        tzMismatch,
        deviceClass,
        osFamily,
        consentVersion,
        effectiveTier,
        withdrawalHash,
        editHash,
        editExpiresAt,
        surveySubmittedAt,
        payloadHash,
        typeof d.schema_version === "string" ? d.schema_version.slice(0, 12) : "3.0",
        typeof d.prompt_version === "string" ? d.prompt_version.slice(0, 16) : "2026.3",
        chatbotId,
        planTier,
        modelFamily,
        historyAccess,
        coverage,
        retrievalMethod,
        chatsSampled,
        d.has_display_name === 1 ? 1 : 0,
        JSON.stringify([...qualityFlags]),
        isResearchEligible,
      ),
      env.DB.prepare(
        `INSERT INTO research_metrics (
          research_id, year, earliest_month_seen, latest_month_seen,
          recent_chats_seen, recent_window_days, avg_user_prompts_per_chat,
          cadence, session_depth, peak_time, busiest_month, monthly_intensity_json,
          swearing_detected, swearing_level, says_please_thanks, apologized_to_ai, pushed_back,
          context_work_pct, context_academic_pct, context_personal_pct,
          intent_asking_pct, intent_doing_pct, intent_expressing_pct,
          collaboration_mode, emotional_reliance, verification_habit,
          primary_use_case, prompt_style, pushback_level,
          primary_language, secondary_languages_json, code_switching,
          life_stage, domain, ai_literacy, top_topic_categories_json,
          survey_fidelity_1_5, survey_off_dimension, survey_tools_used_json,
          survey_primary_tool, survey_self_cadence, survey_self_role, survey_age_band
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        researchId,
        intOrNull(usage.year, 2024, 2030) ?? 2026,
        earliestMonth,
        latestMonth,
        intOrNull(usage.recent_chats_seen, 1, 2000),
        intOrNull(usage.recent_window_days, 1, 366),
        intOrNull(usage.avg_user_prompts_per_chat, 1, 100),
        enumOr(usage.cadence, CADENCE_SET, "unknown"),
        enumOr(usage.session_depth, DEPTH_SET, "unknown"),
        enumOr(usage.peak_time, PEAK_SET, "unknown"),
        intOrNull(usage.busiest_month, 1, 12),
        JSON.stringify(monthlyArr),
        manners.swearing_detected === true ? 1 : 0,
        enumOr(manners.swearing_level, SWEAR_SET, "unknown"),
        enumOr(manners.says_please_thanks, PLEASE_SET, "unknown"),
        enumOr(manners.apologized_to_ai, SIMPLE_SET, "unknown"),
        enumOr(manners.pushed_back, SIMPLE_SET, "unknown"),
        validCtx ? ctxWork : null,
        validCtx ? ctxAcad : null,
        validCtx ? ctxPers : null,
        validInt ? intAsk : null,
        validInt ? intDo : null,
        validInt ? intExp : null,
        enumOr(research.collaboration_mode, COLLAB_SET, "unknown"),
        enumOr(research.emotional_reliance, EMO_SET, "unknown"),
        enumOr(research.verification_habit, VERIFY_SET, "unknown"),
        enumOr(research.primary_use_case, USE_CASE_SET, "unknown"),
        enumOr(research.prompt_style, STYLE_SET, "unknown"),
        enumOr(research.pushback_level, PUSHBACK_SET, "unknown"),
        primaryLang,
        JSON.stringify(secLangs),
        enumOr(research.code_switching, CODE_SWITCH_SET, "unknown"),
        enumOr(research.life_stage, STAGE_SET, "unknown"),
        enumOr(research.domain, DOMAIN_SET, "unknown"),
        enumOr(research.ai_literacy, LITERACY_SET, "unknown"),
        JSON.stringify(safeTopics),
        parsedSurvey?.fidelity ?? null,
        parsedSurvey?.offDim ?? null,
        parsedSurvey?.toolsJson ?? null,
        parsedSurvey?.primaryTool ?? null,
        parsedSurvey?.cadence ?? null,
        parsedSurvey?.role ?? null,
        parsedSurvey?.ageBand ?? null,
      ),
    ];

    if (effectiveTier === 2 && parsedQual) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO submission_qualitative (
            research_id, scrubbed_topics_json, scrubbed_eras_json, scrubbed_repeated_prompts_json, scrub_hits_count
          ) VALUES (?, ?, ?, ?, ?)`,
        ).bind(researchId, parsedQual.topicsJson, parsedQual.erasJson, parsedQual.promptsJson, parsedQual.scrubHits),
      );
    }

    await env.DB.batch(statements);
    return jsonResp({ status: "recorded", research_id: researchId }, 201, cors);
  }

  /* ------------------ 3. PATCH /api/submit/:id/survey ------------------ */
  if (method === "PATCH" && routeParts.length === 3 && routeParts[0] === "submit" && routeParts[2] === "survey") {
    const researchId = routeParts[1];
    const auth = await verifyEditToken(env.DB, researchId, request);
    if (!auth.ok) return jsonResp({ error: auth.error }, auth.status, cors);

    const body = await readBoundedJson(request, 8 * 1024);
    if (!body.ok) return jsonResp({ error: body.error }, body.status, cors);
    const s = parseSurveyInput(body.data);
    if (!s) return jsonResp({ error: "Invalid survey payload." }, 400, cors);

    const nowIso = new Date().toISOString();
    const todayUtc = nowIso.slice(0, 10);

    // Self-guarding atomic batch (prevents SQLite 0-row overwrite race)
    const results = await env.DB.batch([
      env.DB.prepare(
        `UPDATE research_metrics
         SET survey_fidelity_1_5 = ?, survey_off_dimension = ?, survey_tools_used_json = ?,
             survey_primary_tool = ?, survey_self_cadence = ?, survey_self_role = ?, survey_age_band = ?
         WHERE research_id = ?
           AND EXISTS (
             SELECT 1 FROM submissions
             WHERE research_id = ? AND survey_submitted_at IS NULL AND edit_expires_at > ?
           )`,
      ).bind(s.fidelity, s.offDim, s.toolsJson, s.primaryTool, s.cadence, s.role, s.ageBand, researchId, researchId, nowIso),
      env.DB.prepare(
        `UPDATE submissions
         SET survey_submitted_at = ?
         WHERE research_id = ? AND survey_submitted_at IS NULL AND edit_expires_at > ?`,
      ).bind(todayUtc, researchId, nowIso),
    ]);

    if ((results[1]?.meta?.changes ?? 0) === 0) {
      return jsonResp({ error: "Survey already submitted or edit window expired." }, 409, cors);
    }
    return jsonResp({ ok: true }, 200, cors);
  }

  /* ---------------- 4. PATCH /api/submit/:id/qualitative ---------------- */
  if (method === "PATCH" && routeParts.length === 3 && routeParts[0] === "submit" && routeParts[2] === "qualitative") {
    const researchId = routeParts[1];
    const auth = await verifyEditToken(env.DB, researchId, request);
    if (!auth.ok) return jsonResp({ error: auth.error }, auth.status, cors);

    const body = await readBoundedJson(request, 8 * 1024);
    if (!body.ok) return jsonResp({ error: body.error }, body.status, cors);
    const q = parseQualitativeInput(body.data);
    if (!q) return jsonResp({ error: "Invalid qualitative payload." }, 400, cors);

    const nowIso = new Date().toISOString();

    // Self-guarding atomic batch (Tier 1 -> Tier 2 one-way upgrade only)
    const results = await env.DB.batch([
      env.DB.prepare(
        `INSERT OR IGNORE INTO submission_qualitative
           (research_id, scrubbed_topics_json, scrubbed_eras_json, scrubbed_repeated_prompts_json, scrub_hits_count)
         SELECT ?, ?, ?, ?, ?
         WHERE EXISTS (
           SELECT 1 FROM submissions
           WHERE research_id = ? AND consent_tier = 1 AND edit_expires_at > ?
         )`,
      ).bind(researchId, q.topicsJson, q.erasJson, q.promptsJson, q.scrubHits, researchId, nowIso),
      env.DB.prepare(
        `UPDATE submissions
         SET consent_tier = 2
         WHERE research_id = ? AND consent_tier = 1 AND edit_expires_at > ?`,
      ).bind(researchId, nowIso),
    ]);

    if ((results[1]?.meta?.changes ?? 0) === 0) {
      return jsonResp({ error: "Qualitative tier already recorded or edit window expired." }, 409, cors);
    }
    return jsonResp({ ok: true }, 200, cors);
  }

  /* --------------------------- 5. POST /api/audit --------------------------- */
  if (method === "POST" && path === "/audit") {
    if (!(await checkRateLimit("audit", request, pepper, 5))) {
      return jsonResp({ error: "Too many audit submissions. Please wait a minute." }, 429, cors);
    }
    const body = await readBoundedJson(request, 8 * 1024);
    if (!body.ok) return jsonResp({ error: body.error }, body.status, cors);
    const d = body.data;

    if (d.age_18_confirmed !== 1 || d.personal_export_confirmed !== 1) {
      return jsonResp({ error: "18+ confirmation and personal-export attestation are required." }, 400, cors);
    }

    let linkedResearchId: string | null = null;
    let withdrawalHash: string | null = null;

    if (typeof d.research_id === "string" && d.research_id.trim()) {
      const auth = await verifyEditToken(env.DB, d.research_id.trim(), request);
      if (!auth.ok) return jsonResp({ error: auth.error }, auth.status, cors);
      linkedResearchId = d.research_id.trim();
    } else {
      if (!(await verifyTurnstile(d.turnstile_token, env))) {
        return jsonResp({ error: "Bot verification failed." }, 403, cors);
      }
      const wh = typeof d.withdrawal_token_hash === "string" ? d.withdrawal_token_hash.toLowerCase() : "";
      if (!HEX64_RE.test(wh)) {
        return jsonResp({ error: "Standalone audit requires withdrawal_token_hash." }, 400, cors);
      }
      withdrawalHash = wh;
    }

    const m = (d.metrics && typeof d.metrics === "object" ? d.metrics : {}) as Record<string, unknown>;
    const platform = enumOr(m.platform, AUDIT_PLATFORM_SET, "");
    const sessionMethod = enumOr(m.sessionization_method, SESSION_METHOD_SET, "");
    if (!platform || !sessionMethod) {
      return jsonResp({ error: "Invalid audit platform or sessionization_method." }, 400, cors);
    }

    if (linkedResearchId) {
      const existing = await env.DB.prepare(
        "SELECT audit_id FROM ground_truth_audits WHERE research_id = ? AND platform = ?",
      )
        .bind(linkedResearchId, platform)
        .first<{ audit_id: string }>();
      if (existing) {
        return jsonResp({ status: "already_recorded", audit_id: existing.audit_id }, 200, cors);
      }
    }

    const truePrompts = intOrNull(m.true_user_prompts_2026, 1, 500_000);
    const trueActiveDays = intOrNull(m.true_active_days_2026, 1, 366);
    const trueMedianChars = intOrNull(m.true_median_prompt_chars, 0, 50_000);
    if (truePrompts === null || trueActiveDays === null || trueMedianChars === null) {
      return jsonResp({ error: "Missing required ground-truth counters." }, 400, cors);
    }

    const rawAuditMonthly = Array.isArray(m.true_monthly_prompts) ? m.true_monthly_prompts : [];
    const monthly = Array.from({ length: 12 }, (_, i) => intOrNull(rawAuditMonthly[i], 0, 200_000) ?? 0);
    const rawHourHist = Array.isArray(m.true_hour_hist) ? m.true_hour_hist : [];
    const hourHist = Array.from({ length: 24 }, (_, i) => intOrNull(rawHourHist[i], 0, 200_000) ?? 0);
    const tb = (m.true_time_bucket_shares && typeof m.true_time_bucket_shares === "object"
      ? m.true_time_bucket_shares
      : {}) as Record<string, unknown>;
    const timeBuckets = {
      morning: realOrNull(tb.morning, 0, 1) ?? 0,
      afternoon: realOrNull(tb.afternoon, 0, 1) ?? 0,
      evening: realOrNull(tb.evening, 0, 1) ?? 0,
      late_night: realOrNull(tb.late_night, 0, 1) ?? 0,
    };

    const auditId = makeUuidV7();
    const createdDateUtc = new Date().toISOString().slice(0, 10);

    await env.DB.prepare(
      `INSERT INTO ground_truth_audits (
        audit_id, research_id, withdrawal_token_hash, consent_version,
        age_18_confirmed, personal_export_confirmed, platform, sessionization_method,
        true_chats_2026, true_user_prompts_2026, true_active_days_2026,
        true_monthly_prompts_json, true_time_bucket_shares_json, true_hour_hist_json,
        true_mean_turns_per_chat, true_median_turns_per_chat, true_median_prompt_chars,
        true_politeness_rate, true_swear_rate, true_non_latin_script_rate, created_date_utc
      ) VALUES (?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        auditId,
        linkedResearchId,
        withdrawalHash,
        typeof d.consent_version === "string" ? d.consent_version.slice(0, 32) : "erc-2026-v1",
        platform,
        sessionMethod,
        intOrNull(m.true_chats_2026, 0, 100_000),
        truePrompts,
        trueActiveDays,
        JSON.stringify(monthly),
        JSON.stringify(timeBuckets),
        JSON.stringify(hourHist),
        realOrNull(m.true_mean_turns_per_chat, 0, 5000),
        realOrNull(m.true_median_turns_per_chat, 0, 5000),
        trueMedianChars,
        realOrNull(m.true_politeness_rate, 0, 1) ?? 0,
        realOrNull(m.true_swear_rate, 0, 1) ?? 0,
        realOrNull(m.true_non_latin_script_rate, 0, 1) ?? 0,
        createdDateUtc,
      )
      .run();

    return jsonResp({ status: "recorded", audit_id: auditId }, 201, cors);
  }

  /* --------------------------- 6. POST /api/withdraw --------------------------- */
  if (method === "POST" && path === "/withdraw") {
    if (!(await checkRateLimit("withdraw", request, pepper, 10))) {
      return jsonResp({ error: "Too many withdrawal requests." }, 429, cors);
    }
    const body = await readBoundedJson(request, 8 * 1024);
    if (!body.ok) return jsonResp({ error: body.error }, body.status, cors);

    const rawItems = Array.isArray(body.data.items) ? body.data.items.slice(0, 10) : [];
    if (!rawItems.length) return jsonResp({ error: "Provide 1 to 10 items to withdraw." }, 400, cors);

    const deleteStatements: D1PreparedStatement[] = [];

    for (const raw of rawItems) {
      if (!raw || typeof raw !== "object") continue;
      const item = raw as Record<string, unknown>;
      const kind = item.kind === "audit" ? "audit" : item.kind === "submission" ? "submission" : null;
      const id = typeof item.id === "string" ? item.id.trim() : "";
      const code = typeof item.withdrawal_code === "string" ? item.withdrawal_code.trim() : "";
      if (!kind || !UUID_RE.test(id) || code.length < 16 || code.length > 128) continue;

      const candidateHash = await sha256Hex(code);

      if (kind === "submission") {
        const row = await env.DB.prepare("SELECT withdrawal_token_hash FROM submissions WHERE research_id = ?")
          .bind(id)
          .first<{ withdrawal_token_hash: string }>();
        if (row && timingSafeEqualHex(candidateHash, row.withdrawal_token_hash)) {
          deleteStatements.push(env.DB.prepare("DELETE FROM submissions WHERE research_id = ?").bind(id));
        }
      } else {
        const row = await env.DB.prepare(
          "SELECT withdrawal_token_hash FROM ground_truth_audits WHERE audit_id = ? AND research_id IS NULL",
        )
          .bind(id)
          .first<{ withdrawal_token_hash: string | null }>();
        if (row?.withdrawal_token_hash && timingSafeEqualHex(candidateHash, row.withdrawal_token_hash)) {
          deleteStatements.push(
            env.DB.prepare("DELETE FROM ground_truth_audits WHERE audit_id = ? AND research_id IS NULL").bind(id),
          );
        }
      }
    }

    let rowsDeleted = 0;
    if (deleteStatements.length > 0) {
      const results = await env.DB.batch(deleteStatements);
      for (const r of results) rowsDeleted += r.meta?.changes ?? 0;
      // Only log to withdrawal_ledger when rows_deleted > 0 (blocks zero-count ledger spam)
      if (rowsDeleted > 0) {
        await env.DB.prepare(
          "INSERT INTO withdrawal_ledger (withdrawal_id, withdrawn_date_utc, rows_deleted) VALUES (?, ?, ?)",
        )
          .bind(makeUuidV7(), new Date().toISOString().slice(0, 10), rowsDeleted)
          .run();
      }
    }

    return jsonResp({ ok: true, rows_deleted: rowsDeleted }, 200, cors);
  }

  /* --------------------------- 7. GET /api/benchmarks --------------------------- */
  if (method === "GET" && path === "/benchmarks") {
    const agg = await env.DB.prepare(
      `SELECT
         COUNT(*) AS n,
         ROUND(AVG(m.context_work_pct)) AS work_pct,
         ROUND(AVG(m.context_academic_pct)) AS academic_pct,
         ROUND(AVG(m.context_personal_pct)) AS personal_pct,
         ROUND(AVG(m.intent_asking_pct)) AS asking_pct,
         ROUND(AVG(m.intent_doing_pct)) AS doing_pct,
         ROUND(AVG(m.intent_expressing_pct)) AS expressing_pct,
         ROUND(AVG(CASE WHEN s.plan_tier IN ('paid','team_enterprise') THEN 100.0 ELSE 0.0 END)) AS share_paid_pct,
         ROUND(AVG(CASE WHEN m.secondary_languages_json != '[]' THEN 100.0 ELSE 0.0 END)) AS share_multilingual_pct
       FROM submissions s
       JOIN research_metrics m ON s.research_id = m.research_id
       WHERE s.is_research_eligible = 1`,
    ).first<Record<string, number | null>>();

    const n = Number(agg?.n ?? 0);
    // k >= 5 threshold: never disclose live aggregates with fewer than 5 eligible records
    if (n < 5) {
      return jsonResp({ source: "baseline_reference", sample_size: 0 }, 200, cors);
    }

    return jsonResp(
      {
        source: "live_d1",
        sample_size: n,
        context_mix: {
          work_pct: Math.round(agg?.work_pct ?? 30),
          academic_pct: Math.round(agg?.academic_pct ?? 22),
          personal_pct: Math.round(agg?.personal_pct ?? 48),
        },
        intent_mix: {
          asking_pct: Math.round(agg?.asking_pct ?? 49),
          doing_pct: Math.round(agg?.doing_pct ?? 40),
          expressing_pct: Math.round(agg?.expressing_pct ?? 11),
        },
        avg_tools_used: 2.3,
        share_paid_pct: Math.round(agg?.share_paid_pct ?? 34),
        share_multilingual_pct: Math.round(agg?.share_multilingual_pct ?? 38),
        by_bot: {
          chatgpt: { n: 0, top_mode: "learning_exploration", doing_pct: 40, asking_pct: 49 },
          claude: { n: 0, top_mode: "task_iteration", doing_pct: 58, asking_pct: 34 },
          gemini: { n: 0, top_mode: "learning_exploration", doing_pct: 38, asking_pct: 52 },
        },
      },
      200,
      cors,
    );
  }

  /* ------------------------- 8. GET /api/admin/export ------------------------- */
  if (method === "GET" && path === "/admin/export") {
    if (!env.ADMIN_EXPORT_KEY) {
      return jsonResp({ error: "Admin export not configured." }, 503, cors);
    }
    const authHeader = request.headers.get("Authorization") ?? "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!bearer) return jsonResp({ error: "Unauthorized." }, 401, cors);
    const [gotHash, expectedHash] = await Promise.all([sha256Hex(bearer), sha256Hex(env.ADMIN_EXPORT_KEY)]);
    if (!timingSafeEqualHex(gotHash, expectedHash)) {
      return jsonResp({ error: "Forbidden." }, 403, cors);
    }

    const url = new URL(request.url);
    const cursor = url.searchParams.get("after") ?? "";
    const format = url.searchParams.get("format") === "csv" ? "csv" : "jsonl";
    const limit = Math.max(1, Math.min(1000, Number(url.searchParams.get("limit") ?? 1000) || 1000));

    // Keyset cursor pagination (zero OFFSET table scans against D1's 5M rows-read/day limit)
    const stmt = cursor
      ? env.DB.prepare(
          `SELECT s.research_id, s.participant_group_id, s.submitted_date_utc, s.local_time_bucket,
                  s.country_code, s.tz_mismatch, s.device_class, s.os_family, s.consent_version,
                  s.consent_tier, s.schema_version, s.prompt_version, s.chatbot_id, s.plan_tier,
                  s.model_family, s.history_access, s.coverage, s.retrieval_method,
                  s.chats_sampled_approx, s.has_display_name, s.quality_flags, s.is_research_eligible,
                  m.*
           FROM submissions s
           JOIN research_metrics m ON s.research_id = m.research_id
           WHERE s.research_id > ?
           ORDER BY s.research_id ASC
           LIMIT ?`,
        ).bind(cursor, limit)
      : env.DB.prepare(
          `SELECT s.research_id, s.participant_group_id, s.submitted_date_utc, s.local_time_bucket,
                  s.country_code, s.tz_mismatch, s.device_class, s.os_family, s.consent_version,
                  s.consent_tier, s.schema_version, s.prompt_version, s.chatbot_id, s.plan_tier,
                  s.model_family, s.history_access, s.coverage, s.retrieval_method,
                  s.chats_sampled_approx, s.has_display_name, s.quality_flags, s.is_research_eligible,
                  m.*
           FROM submissions s
           JOIN research_metrics m ON s.research_id = m.research_id
           ORDER BY s.research_id ASC
           LIMIT ?`,
        ).bind(limit);

    const res = await stmt.all<Record<string, unknown>>();
    const rows = res.results ?? [];
    const nextCursor = rows.length === limit ? String(rows[rows.length - 1].research_id ?? "") : null;

    if (format === "csv") {
      if (!rows.length) {
        return new Response("", { status: 200, headers: { "Content-Type": "text/csv; charset=utf-8" } });
      }
      const cols = Object.keys(rows[0]);
      const lines = [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))];
      return new Response(lines.join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "X-Next-Cursor": nextCursor ?? "",
          "Cache-Control": "no-store",
        },
      });
    }

    return new Response(rows.map((r) => JSON.stringify(r)).join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "X-Next-Cursor": nextCursor ?? "",
        "Cache-Control": "no-store",
      },
    });
  }

  return jsonResp({ error: "Not found." }, 404, cors);
}
