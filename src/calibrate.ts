import {
  MONTHS_LONG,
  PEAK_TIME_LABEL,
  isKnown,
  type Cadence,
  type CalibratedStats,
  type Coverage,
  type SessionDepth,
  type SwearingLevel,
  type WrappedPayload,
} from "./schema";

type CadenceRail = { min: number; mid: number; max: number; activeFrac: number };

const CADENCE_RAILS: Record<Cadence, CadenceRail> = {
  occasional: { min: 0.03, mid: 0.1, max: 0.25, activeFrac: 0.08 },
  weekly: { min: 0.1, mid: 0.2, max: 0.35, activeFrac: 0.16 },
  few_times_week: { min: 0.35, mid: 0.55, max: 0.9, activeFrac: 0.42 },
  daily: { min: 0.8, mid: 1.2, max: 1.8, activeFrac: 0.78 },
  multiple_daily: { min: 1.6, mid: 2.6, max: 4.5, activeFrac: 0.9 },
  unknown: { min: 0.03, mid: 0.45, max: 4.5, activeFrac: 0.35 },
};

const DEPTH_TURNS: Record<SessionDepth, number> = {
  quick_lookup: 3,
  back_and_forth: 7,
  deep_dive: 13,
  marathon: 20,
  unknown: 6,
};

const DEPTH_MINS_PER_TURN: Record<SessionDepth, number> = {
  quick_lookup: 1.0,
  back_and_forth: 1.5,
  deep_dive: 2.2,
  marathon: 2.8,
  unknown: 1.5,
};

const COVERAGE_SWEAR_MULT: Record<Coverage, number> = {
  full_year: 1.0,
  most_of_year: 1.3,
  recent_months: 2.2,
  memory_only: 1.5,
  almost_none: 1.0,
};

const SWEAR_RAILS: Record<Exclude<SwearingLevel, "none">, [number, number, number]> = {
  mild: [1, 8, 4],
  spicy: [9, 28, 16],
  sailor: [29, 95, 45],
  unknown: [1, 8, 4],
};

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const roundStep = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);

function parseRefMs(referenceDate?: Date | string): number {
  if (referenceDate instanceof Date && Number.isFinite(referenceDate.getTime())) {
    return referenceDate.getTime();
  }
  if (typeof referenceDate === "string") {
    const parsed = Date.parse(referenceDate);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Date.now();
}

/**
 * When a model (like Gemini) leaves `cadence: "unknown"` and `recent_chats_seen: null`
 * despite clearly seeing active months in `monthly_intensity`, infer a realistic cadence
 * from the active months' intensity so we never wrongly show "could not see much of 2026".
 */
function inferCadence(data: WrappedPayload): Cadence {
  if (data.usage.cadence !== "unknown") return data.usage.cadence;
  const nonZero = data.usage.monthly_intensity.filter((x) => x > 0);
  if (nonZero.length > 0) {
    const avg = nonZero.reduce((a, b) => a + b, 0) / nonZero.length;
    if (avg >= 8) return "multiple_daily";
    if (avg >= 6) return "daily";
    if (avg >= 4) return "few_times_week";
    if (avg >= 2) return "weekly";
    return "occasional";
  }
  if (data.usage.session_depth === "deep_dive" || data.usage.session_depth === "marathon") {
    return "few_times_week";
  }
  if (data.meta.coverage === "full_year" || data.meta.coverage === "most_of_year") {
    return "few_times_week";
  }
  return "unknown";
}

export function calibrateWrapped(data: WrappedPayload, referenceDate?: Date | string): CalibratedStats {
  const year = data.year;
  const yearStart = Date.UTC(year, 0, 1);
  const yearEnd = Date.UTC(year, 11, 31, 23, 59, 59);
  const rawNow = parseRefMs(referenceDate);
  const refMs = rawNow < yearStart ? yearEnd : Math.min(rawNow, yearEnd);
  const daysElapsedInYear = Math.max(1, Math.ceil((refMs - yearStart) / 86400000));

  const cov = data.meta.coverage;
  const hasObservedChats = typeof data.usage.recent_chats_seen === "number" && data.usage.recent_chats_seen > 0;
  const canClaimZeroSwears = cov === "full_year" || cov === "most_of_year" || cov === "recent_months";
  const effectiveCadence = inferCadence(data);

  if (!data.meta.history_access || cov === "almost_none" || (effectiveCadence === "unknown" && !hasObservedChats)) {
    return {
      hasMetrics: false,
      estChats: null,
      estPrompts: null,
      estHours: null,
      estActiveDays: null,
      estSwears: null,
      canClaimZeroSwears: false,
      isRough: true,
      spanCalendarDays: 0,
      effectiveCadence: "unknown",
    };
  }

  let earliest = data.meta.earliest_month_seen;
  let latest = data.meta.latest_month_seen;
  if (earliest === null) {
    const firstActive = data.usage.monthly_intensity.findIndex((x) => x > 0);
    if (firstActive >= 0) earliest = firstActive + 1;
  }
  if (earliest !== null && latest !== null && latest < earliest) {
    latest = earliest;
  }

  let spanCalendarDays: number;
  if (earliest !== null) {
    const startMs = Date.UTC(year, earliest - 1, 1);
    const endMs = latest !== null ? Math.min(Date.UTC(year, latest, 0, 23, 59, 59), refMs) : refMs;
    const rawSpan = Math.ceil((Math.max(startMs, endMs) - startMs) / 86400000) + 1;
    spanCalendarDays = clamp(rawSpan, 14, daysElapsedInYear);
  } else if (cov === "full_year") {
    spanCalendarDays = daysElapsedInYear;
  } else if (cov === "most_of_year") {
    spanCalendarDays = Math.max(14, Math.round(daysElapsedInYear * 0.75));
  } else if (cov === "recent_months") {
    spanCalendarDays = Math.min(75, daysElapsedInYear);
  } else {
    spanCalendarDays = Math.min(180, daysElapsedInYear);
  }

  const rail = CADENCE_RAILS[effectiveCadence];
  const hasWindow =
    hasObservedChats &&
    typeof data.usage.recent_window_days === "number" &&
    data.usage.recent_window_days > 0;

  let rate: number;
  let isRough: boolean;
  if (hasWindow) {
    const observedRate = (data.usage.recent_chats_seen! / Math.max(1, data.usage.recent_window_days!)) * 0.75;
    rate = clamp(observedRate, rail.min, rail.max);
    isRough = cov === "memory_only";
  } else {
    rate = rail.mid;
    isRough = true;
  }

  const minChatsFloor = hasObservedChats ? data.usage.recent_chats_seen! : 1;
  const rawChats = Math.max(minChatsFloor, Math.round(rate * spanCalendarDays));
  const estActiveDays = clamp(Math.round(spanCalendarDays * rail.activeFrac), 1, Math.min(rawChats, daysElapsedInYear));

  const turnsPerChat =
    typeof data.usage.avg_user_prompts_per_chat === "number" && data.usage.avg_user_prompts_per_chat > 0
      ? clamp(Math.round(data.usage.avg_user_prompts_per_chat), 2, 25)
      : DEPTH_TURNS[data.usage.session_depth];

  const rawPrompts = rawChats * turnsPerChat;
  const minsPerTurn = DEPTH_MINS_PER_TURN[data.usage.session_depth];
  const maxHoursCap = Math.max(1, Math.round(estActiveDays * (data.usage.session_depth === "marathon" ? 3.5 : 2.5)));
  const rawHours = clamp(Math.round((rawPrompts * minsPerTurn) / 60), 1, maxHoursCap);

  const estChats =
    isRough && rawChats >= 20 ? Math.max(minChatsFloor, roundStep(rawChats, 5)) : rawChats;
  const estHours =
    isRough && rawHours >= 20 ? Math.min(maxHoursCap, roundStep(rawHours, 5)) : rawHours;
  const estPrompts = rawPrompts >= 100 ? roundStep(rawPrompts, isRough ? 50 : 10) : rawPrompts;

  let estSwears: number | null;
  if (!data.manners.swearing_detected || data.manners.swearing_level === "none") {
    estSwears = canClaimZeroSwears ? 0 : null;
  } else {
    const [lo, hi, mid] = SWEAR_RAILS[data.manners.swearing_level];
    const mult = COVERAGE_SWEAR_MULT[cov];
    const base = data.manners.observed_swear_hits > 0 ? Math.round(data.manners.observed_swear_hits * mult) : mid;
    estSwears = clamp(base, lo, hi);
  }

  return {
    hasMetrics: true,
    estChats,
    estPrompts,
    estHours,
    estActiveDays,
    estSwears,
    canClaimZeroSwears,
    isRough,
    spanCalendarDays,
    effectiveCadence,
  };
}

export function hoursKicker(data: WrappedPayload, stats: CalibratedStats): string {
  const topThing = data.topics.things_you_built_or_chased[0] || data.topics.top_topics[0]?.name;
  const peak = data.usage.peak_time;
  const month = data.usage.busiest_month ? MONTHS_LONG[data.usage.busiest_month - 1] : null;

  if (topThing && (peak === "chaotic_2am" || peak === "late_night")) {
    return `Mostly ${topThing.toLowerCase()}, usually past midnight.`;
  }
  if (topThing && month) {
    return `Heavy on ${topThing.toLowerCase()}, peaking in ${month}.`;
  }
  if (topThing && isKnown(peak)) {
    return `Heavy on ${topThing.toLowerCase()} in the ${PEAK_TIME_LABEL[peak].toLowerCase()}.`;
  }
  if ((stats.estHours ?? 0) >= 120) return "Basically a part-time job.";
  if ((stats.estHours ?? 0) >= 40) return "A real weekly habit by now.";
  return "Short check-ins, big questions.";
}
