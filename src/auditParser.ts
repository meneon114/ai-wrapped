import { CURRENT_YEAR, type AuditPlatform, type GroundTruthAuditMetrics } from "./schema";

const POLITENESS_RE = /\b(please|pls|plz|thank\s+you|thanks|thx|ty|sorry|apologies|excuse\s+me|dhonnobad|shukriya)\b/i;
const SWEAR_RE = /\b(fuck\w*|shit\w*|damn|bitch\w*|asshole|wtf|stfu|bullshit|crap|hell|bastard|idiot|stupid\s+bot|bara|bal|chod\w*|madarchod)\b/i;
const NON_LATIN_RE = /[\u0980-\u09FF\u0900-\u097F\u0600-\u06FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0400-\u04FF]/;

const GAP_SESSION_MS = 30 * 60 * 1000;

type UserPromptSample = {
  tsMs: number;
  text: string;
  threadId?: string;
};

function toMs(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    // Unix seconds vs milliseconds
    return raw < 1e12 ? raw * 1000 : raw;
  }
  if (typeof raw === "string" && raw.trim()) {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function median(sorted: number[]): number {
  if (!sorted.length) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function extractChatGptPrompts(parsed: unknown): UserPromptSample[] {
  const convs = Array.isArray(parsed) ? parsed : [];
  const samples: UserPromptSample[] = [];

  for (let ci = 0; ci < convs.length; ci++) {
    const conv = convs[ci] as Record<string, unknown> | null;
    if (!conv || typeof conv !== "object") continue;
    const mapping = conv.mapping as Record<string, Record<string, unknown>> | undefined;
    if (!mapping || typeof mapping !== "object") continue;

    const threadId = typeof conv.id === "string" ? conv.id : `cg-${ci}`;
    const visited = new Set<string>();
    const chain: Record<string, unknown>[] = [];

    // Walk active DAG branch current_node -> parent when available
    let cur = typeof conv.current_node === "string" ? conv.current_node : null;
    while (cur && mapping[cur] && !visited.has(cur) && visited.size < 20000) {
      visited.add(cur);
      const node = mapping[cur];
      chain.push(node);
      cur = typeof node.parent === "string" ? node.parent : null;
    }

    const nodes = chain.length > 0 ? chain.reverse() : Object.values(mapping);
    for (const node of nodes) {
      const msg = node?.message as Record<string, unknown> | null | undefined;
      if (!msg || typeof msg !== "object") continue;
      const author = msg.author as Record<string, unknown> | undefined;
      if (author?.role !== "user") continue;

      const content = msg.content as Record<string, unknown> | undefined;
      let text = "";
      if (Array.isArray(content?.parts)) {
        text = content.parts.filter((p): p is string => typeof p === "string").join("\n").trim();
      } else if (typeof content?.text === "string") {
        text = content.text.trim();
      }
      if (!text) continue;

      const tsMs = toMs(msg.create_time ?? conv.create_time ?? conv.update_time);
      if (tsMs === null) continue;
      samples.push({ tsMs, text, threadId });
    }
  }
  return samples;
}

function extractClaudePrompts(parsed: unknown): UserPromptSample[] {
  const convs = Array.isArray(parsed) ? parsed : [];
  const samples: UserPromptSample[] = [];

  for (let ci = 0; ci < convs.length; ci++) {
    const conv = convs[ci] as Record<string, unknown> | null;
    if (!conv || typeof conv !== "object") continue;
    const msgs = Array.isArray(conv.chat_messages) ? conv.chat_messages : [];
    const threadId = typeof conv.uuid === "string" ? conv.uuid : `cl-${ci}`;

    for (const rawMsg of msgs) {
      const msg = rawMsg as Record<string, unknown> | null;
      if (!msg || typeof msg !== "object") continue;
      const sender = String(msg.sender ?? msg.role ?? "").toLowerCase();
      if (sender !== "human" && sender !== "user") continue;

      let text = "";
      if (typeof msg.text === "string") {
        text = msg.text.trim();
      } else if (Array.isArray(msg.content)) {
        text = msg.content
          .map((blk) => (blk && typeof blk === "object" && typeof (blk as Record<string, unknown>).text === "string" ? (blk as Record<string, unknown>).text : ""))
          .join("\n")
          .trim();
      }
      if (!text) continue;

      const tsMs = toMs(msg.created_at ?? conv.created_at ?? conv.updated_at);
      if (tsMs === null) continue;
      samples.push({ tsMs, text, threadId });
    }
  }
  return samples;
}

function extractGeminiTakeoutPrompts(parsed: unknown): UserPromptSample[] {
  const items = Array.isArray(parsed) ? parsed : [];
  const samples: UserPromptSample[] = [];

  for (const rawItem of items) {
    const item = rawItem as Record<string, unknown> | null;
    if (!item || typeof item !== "object") continue;

    const header = String(item.header ?? "").toLowerCase();
    const products = Array.isArray(item.products) ? item.products.map((p) => String(p).toLowerCase()) : [];
    const isGemini =
      header.includes("gemini") ||
      header.includes("bard") ||
      products.some((p) => p.includes("gemini") || p.includes("bard"));
    if (!isGemini) continue;

    const rawTitle = typeof item.title === "string" ? item.title : "";
    // Google Takeout prefixes Gemini user prompts with "Prompted "
    const text = rawTitle.replace(/^Prompted\s+/i, "").trim();
    if (!text) continue;

    const tsMs = toMs(item.time);
    if (tsMs === null) continue;
    samples.push({ tsMs, text });
  }
  return samples;
}

export function detectExportPlatform(parsed: unknown): AuditPlatform | null {
  if (!Array.isArray(parsed) || parsed.length === 0) return null;
  const sample = parsed.slice(0, 10);
  for (const item of sample) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if ("mapping" in obj && typeof obj.mapping === "object") return "chatgpt";
    if ("chat_messages" in obj && Array.isArray(obj.chat_messages)) return "claude";
    if ("header" in obj && "time" in obj && "title" in obj) return "gemini";
  }
  return null;
}

/**
 * 100% offline browser export parser supporting:
 * - ChatGPT conversations.json (DAG current_node -> parent walk, native_thread)
 * - Claude conversations.json (chat_messages array, native_thread)
 * - Gemini Google Takeout MyActivity.json (30-minute inactivity gap heuristic)
 *
 * ZERO raw prompt text is ever returned in the output metrics object.
 */
export function analyzeOfficialExport(
  parsedFiles: unknown[],
  explicitPlatform?: AuditPlatform,
  targetYear = CURRENT_YEAR,
): { ok: true; metrics: GroundTruthAuditMetrics; totalPromptsAllYears: number } | { ok: false; error: string } {
  const flatItems: unknown[] = [];
  for (const f of parsedFiles) {
    if (Array.isArray(f)) flatItems.push(...f);
  }
  if (!flatItems.length) {
    return { ok: false, error: "File did not contain an array of conversations or activity entries." };
  }

  const platform = explicitPlatform ?? detectExportPlatform(flatItems);
  if (!platform) {
    return {
      ok: false,
      error:
        "Could not recognize export format. Drop ChatGPT conversations.json, Claude conversations.json, or Google Takeout Gemini MyActivity.json.",
    };
  }

  const allSamples =
    platform === "chatgpt"
      ? extractChatGptPrompts(flatItems)
      : platform === "claude"
        ? extractClaudePrompts(flatItems)
        : extractGeminiTakeoutPrompts(flatItems);

  if (!allSamples.length) {
    return {
      ok: false,
      error: `No user prompts found for ${platform}. Make sure you selected the official export JSON file.`,
    };
  }

  const yearSamples = allSamples.filter((s) => new Date(s.tsMs).getFullYear() === targetYear);
  if (!yearSamples.length) {
    return {
      ok: false,
      error: `Found ${allSamples.length} prompts across other years, but 0 prompts dated in ${targetYear}.`,
    };
  }

  yearSamples.sort((a, b) => a.tsMs - b.tsMs);

  const monthly = new Array<number>(12).fill(0);
  const hourHist = new Array<number>(24).fill(0);
  const activeDays = new Set<string>();
  const charLengths: number[] = [];
  let politeHits = 0;
  let swearHits = 0;
  let nonLatinHits = 0;

  let morning = 0;
  let afternoon = 0;
  let evening = 0;
  let lateNight = 0;

  const sessionCounts = new Map<string, number>();
  let gapSessionIdx = 0;
  let prevGapTs = -1;

  for (const s of yearSamples) {
    const dt = new Date(s.tsMs);
    const m = dt.getMonth();
    const h = dt.getHours();
    monthly[m] += 1;
    hourHist[h] += 1;
    activeDays.add(`${dt.getFullYear()}-${String(m + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`);

    if (h >= 6 && h < 12) morning += 1;
    else if (h >= 12 && h < 17) afternoon += 1;
    else if (h >= 17 && h < 22) evening += 1;
    else lateNight += 1;

    charLengths.push(s.text.length);
    if (POLITENESS_RE.test(s.text)) politeHits += 1;
    if (SWEAR_RE.test(s.text)) swearHits += 1;
    if (NON_LATIN_RE.test(s.text)) nonLatinHits += 1;

    if (platform === "gemini") {
      if (prevGapTs === -1 || s.tsMs - prevGapTs > GAP_SESSION_MS) {
        gapSessionIdx += 1;
      }
      prevGapTs = s.tsMs;
      const sid = `gem-${gapSessionIdx}`;
      sessionCounts.set(sid, (sessionCounts.get(sid) ?? 0) + 1);
    } else {
      const sid = s.threadId ?? "unknown";
      sessionCounts.set(sid, (sessionCounts.get(sid) ?? 0) + 1);
    }
  }

  const n = yearSamples.length;
  const turnsArr = [...sessionCounts.values()].sort((a, b) => a - b);
  const numChats = turnsArr.length;
  charLengths.sort((a, b) => a - b);

  const metrics: GroundTruthAuditMetrics = {
    platform,
    sessionization_method: platform === "gemini" ? "30min_gap_heuristic" : "native_thread",
    true_chats_2026: numChats,
    true_user_prompts_2026: n,
    true_active_days_2026: activeDays.size,
    true_monthly_prompts: monthly,
    true_time_bucket_shares: {
      morning: round4(morning / n),
      afternoon: round4(afternoon / n),
      evening: round4(evening / n),
      late_night: round4(lateNight / n),
    },
    true_hour_hist: hourHist,
    true_mean_turns_per_chat: numChats > 0 ? Math.round((n / numChats) * 100) / 100 : null,
    true_median_turns_per_chat: numChats > 0 ? Math.round(median(turnsArr) * 100) / 100 : null,
    true_median_prompt_chars: Math.round(median(charLengths)),
    true_politeness_rate: round4(politeHits / n),
    true_swear_rate: round4(swearHits / n),
    true_non_latin_script_rate: round4(nonLatinHits / n),
  };

  return { ok: true, metrics, totalPromptsAllYears: allSamples.length };
}
