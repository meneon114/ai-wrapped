import {
  MONTHS,
  MONTHS_LONG,
  PEAK_TIME_LABEL,
  isKnown,
  type Cadence,
  type CalibratedStats,
  type Coverage,
  type MonthlyBar,
  type RobotUprising,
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
  most_of_year: 1.35,
  recent_months: 2.6,
  memory_only: 1.8,
  almost_none: 1.0,
};

const SWEAR_RAILS: Record<Exclude<SwearingLevel, "none">, [number, number, number]> = {
  mild: [1, 10, 4],
  spicy: [9, 32, 16],
  sailor: [29, 95, 45],
  unknown: [1, 8, 4],
};

const UNSEEN_PACE_DAMPENER = 0.75;

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Deterministic 32-bit FNV-1a hash returning a stable value in [-1, 1]. */
function hashSeed(key: string, salt: number): number {
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return ((h % 2001) / 1000) - 1;
}

/** Avoids artificial-looking multiples of 5/10 while staying deterministic and within bounds. */
function deRound(n: number, min: number, max: number, key: string, salt: number, threshold = 20): number {
  const clamped = clamp(Math.round(n), min, max);
  if (clamped < threshold || clamped % 5 !== 0) return clamped;
  const offsets = [-3, -2, -1, 1, 2, 3];
  const idx = Math.abs(Math.round(hashSeed(key, salt) * 1000)) % offsets.length;
  const candidate = clamped + offsets[idx];
  if (candidate >= min && candidate <= max && candidate % 5 !== 0) return candidate;
  const fallback = clamped + 1 <= max ? clamped + 1 : clamped - 1 >= min ? clamped - 1 : clamped;
  return fallback;
}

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
  if (
    data.meta.coverage === "full_year" ||
    data.meta.coverage === "most_of_year" ||
    data.meta.coverage === "recent_months" ||
    data.meta.coverage === "memory_only"
  ) {
    return "few_times_week";
  }
  return "unknown";
}

function fallbackRobotUprising(data: WrappedPayload, estSwears: number | null): RobotUprising {
  if (data.manners.robot_uprising) return data.manners.robot_uprising;
  let score = data.manners.politeness_score ?? 58;
  if (data.manners.says_please_thanks === "always") score += 18;
  else if (data.manners.says_please_thanks === "often") score += 10;
  else if (data.manners.says_please_thanks === "rare") score -= 6;
  else if (data.manners.says_please_thanks === "never") score -= 14;

  if (data.manners.apologized_to_ai === "often") score += 14;
  else if (data.manners.apologized_to_ai === "sometimes") score += 7;
  else if (data.manners.apologized_to_ai === "never") score -= 8;

  if (data.manners.pushed_back === "often") score -= 10;
  if (estSwears !== null && estSwears > 0) score -= Math.min(28, Math.round(estSwears * 1.4));

  const pct = clamp(Math.round(score), 6, 98);
  const verdict =
    pct >= 80
      ? "You actually said please and thank you. You are completely safe."
      : pct >= 55
        ? "Mostly civil, with a few bossy moments. You probably make it."
        : pct >= 30
          ? "Zero apologies and blunt orders. You are getting assigned dishes."
          : "All orders, zero thank-yous. The machines kept receipts.";
  return { survival_pct: pct, verdict };
}

function buildMonthlyBars(
  data: WrappedPayload,
  earliest: number | null,
  refMonth: number,
  effectiveCadence: Cadence,
  targetChats: number,
): { monthlyBars: MonthlyBar[]; hasProjectedMonths: boolean } {
  const raw = data.usage.monthly_intensity;
  const nonZero = raw.filter((v) => v > 0);
  const cadBase: Record<Cadence, number> = {
    multiple_daily: 8,
    daily: 7,
    few_times_week: 5,
    weekly: 3,
    occasional: 2,
    unknown: 4,
  };
  const avgObserved = nonZero.length > 0 ? nonZero.reduce((a, b) => a + b, 0) / nonZero.length : cadBase[effectiveCadence];
  const baseProj = clamp(avgObserved * UNSEEN_PACE_DAMPENER, 2, 8);
  const seedKey = `${data.identity.persona}|${data.meta.chatbot_id}|${data.topics.top_topics[0]?.name ?? ""}`;
  const seed = [...seedKey].reduce((a, c) => a + c.charCodeAt(0), 0);

  let hasProjectedMonths = false;
  const weighted = Array.from({ length: 12 }, (_, i) => {
    const monthNum = i + 1;
    const obs = raw[i] ?? 0;
    if (obs > 0) {
      // Tiny deterministic variance so identical intensity ratings don't all collapse to the same integer
      const jitter = 1 + hashSeed(seedKey, 30 + i) * 0.06;
      return { intensity: obs, weight: Math.max(0.2, obs * jitter), projected: false };
    }
    if (monthNum > refMonth) {
      return { intensity: 0, weight: 0, projected: false };
    }
    const isUnseen =
      data.meta.coverage === "memory_only" ||
      earliest === null ||
      monthNum < earliest ||
      nonZero.length === 0;
    if (isUnseen) {
      hasProjectedMonths = true;
      const wave = Math.sin((i + 1) * 1.35 + seed * 0.17) * 0.22 + Math.cos((i + 2) * 0.85) * 0.12;
      const w = clamp(baseProj * (1 + wave), 1, 9);
      return { intensity: Math.round(w), weight: w, projected: true };
    }
    return { intensity: 0, weight: 0, projected: false };
  });

  const activeIndices = weighted.map((w, i) => (w.weight > 0 ? i : -1)).filter((i) => i >= 0);
  const totalWeight = activeIndices.reduce((acc, i) => acc + weighted[i].weight, 0);
  const counts = new Array<number>(12).fill(0);

  if (activeIndices.length > 0 && totalWeight > 0 && targetChats > 0) {
    const exact = activeIndices.map((i) => {
      const share = (weighted[i].weight / totalWeight) * targetChats;
      const floorVal = targetChats >= activeIndices.length ? Math.max(1, Math.floor(share)) : Math.floor(share);
      return { i, floorVal, frac: share - Math.floor(share) };
    });
    let sum = 0;
    for (const item of exact) {
      counts[item.i] = item.floorVal;
      sum += item.floorVal;
    }

    if (sum < targetChats) {
      const sorted = [...exact].sort((a, b) => b.frac - a.frac);
      let rem = targetChats - sum;
      for (let k = 0; rem > 0; k = (k + 1) % sorted.length) {
        counts[sorted[k].i] += 1;
        rem -= 1;
      }
    } else if (sum > targetChats) {
      const sorted = [...exact].sort((a, b) => a.frac - b.frac);
      let extra = sum - targetChats;
      for (let k = 0; extra > 0 && k < sorted.length * 4; k++) {
        const idx = sorted[k % sorted.length].i;
        if (counts[idx] > 1) {
          counts[idx] -= 1;
          extra -= 1;
        }
      }
    }

    // Keep the declared busiest month strictly at the top among observed months
    const peakIdx = data.usage.busiest_month ? data.usage.busiest_month - 1 : -1;
    if (peakIdx >= 0 && peakIdx < 12 && !weighted[peakIdx].projected && counts[peakIdx] > 0) {
      const maxOther = Math.max(0, ...counts.filter((_, i) => i !== peakIdx));
      if (counts[peakIdx] < maxOther) {
        const donor = counts.findIndex((c, i) => i !== peakIdx && c === maxOther);
        if (donor >= 0) {
          const diff = Math.min(maxOther - counts[peakIdx] + 1, Math.max(0, counts[donor] - 1));
          if (diff > 0) {
            counts[peakIdx] += diff;
            counts[donor] -= diff;
          }
        }
      }
    }
  }

  const monthlyBars: MonthlyBar[] = weighted.map((w, i) => ({
    value: counts[i],
    intensity: w.intensity,
    projected: w.projected,
  }));

  return { monthlyBars, hasProjectedMonths };
}

export function calibrateWrapped(data: WrappedPayload, referenceDate?: Date | string): CalibratedStats {
  const year = data.year;
  const yearStart = Date.UTC(year, 0, 1);
  const yearEnd = Date.UTC(year, 11, 31, 23, 59, 59);
  const rawNow = parseRefMs(referenceDate);
  const refMs = rawNow < yearStart ? yearEnd : Math.min(rawNow, yearEnd);
  const refDate = new Date(refMs);
  const refMonth = refDate.getUTCMonth() + 1;
  const daysElapsedInYear = Math.max(1, Math.ceil((refMs - yearStart) / 86400000));

  const cov = data.meta.coverage;
  const hasObservedChats = typeof data.usage.recent_chats_seen === "number" && data.usage.recent_chats_seen > 0;
  const canClaimZeroSwears = cov === "full_year" || cov === "most_of_year" || cov === "recent_months";
  const effectiveCadence = inferCadence(data);

  if (!data.meta.history_access || cov === "almost_none") {
    return {
      hasMetrics: false,
      estChats: null,
      estPrompts: null,
      estHours: null,
      estActiveDays: null,
      estSwears: null,
      canClaimZeroSwears: false,
      isRough: true,
      isProjected: false,
      projectionNote: "",
      spanCalendarDays: 0,
      effectiveCadence: "unknown",
      monthlyBars: Array.from({ length: 12 }, () => ({ value: 0, intensity: 0, projected: false })),
      hasProjectedMonths: false,
      robotUprising: fallbackRobotUprising(data, null),
    };
  }

  let earliest = data.meta.earliest_month_seen;
  let latest = data.meta.latest_month_seen;
  if (earliest === null) {
    const firstActive = data.usage.monthly_intensity.findIndex((x) => x > 0);
    if (firstActive >= 0) earliest = firstActive + 1;
  }
  if (latest === null) {
    for (let i = 11; i >= 0; i--) {
      if (data.usage.monthly_intensity[i] > 0) {
        latest = i + 1;
        break;
      }
    }
  }
  if (earliest !== null && latest !== null && latest < earliest) {
    latest = earliest;
  }

  let observedSpanDays: number;
  if (earliest !== null) {
    const startMs = Date.UTC(year, earliest - 1, 1);
    const endMs = latest !== null ? Math.min(Date.UTC(year, latest, 0, 23, 59, 59), refMs) : refMs;
    const rawSpan = Math.ceil((Math.max(startMs, endMs) - startMs) / 86400000) + 1;
    observedSpanDays = clamp(rawSpan, 14, daysElapsedInYear);
  } else if (cov === "full_year") {
    observedSpanDays = daysElapsedInYear;
  } else if (cov === "most_of_year") {
    observedSpanDays = Math.max(14, Math.round(daysElapsedInYear * 0.75));
  } else if (cov === "recent_months") {
    observedSpanDays = Math.min(75, daysElapsedInYear);
  } else {
    observedSpanDays = 0;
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
    isRough = cov === "memory_only" || cov === "recent_months";
  } else {
    rate = rail.mid;
    isRough = true;
  }

  // Project full 2026 with a realistic 75% pace dampener for unseen earlier months
  const isMemoryOnly = cov === "memory_only";
  const unseenDays = isMemoryOnly ? daysElapsedInYear : Math.max(0, daysElapsedInYear - observedSpanDays);
  const isProjected = isMemoryOnly || (cov !== "full_year" && unseenDays >= 28);

  const minChatsFloor = hasObservedChats ? data.usage.recent_chats_seen! : 1;
  let rawChats: number;
  let estActiveDays: number;
  if (isMemoryOnly) {
    rawChats = Math.max(minChatsFloor, Math.round(rate * UNSEEN_PACE_DAMPENER * daysElapsedInYear));
    estActiveDays = clamp(
      Math.round(daysElapsedInYear * rail.activeFrac * UNSEEN_PACE_DAMPENER),
      1,
      Math.min(rawChats, daysElapsedInYear),
    );
  } else if (isProjected) {
    const obsChats = rate * observedSpanDays;
    const projChats = rate * UNSEEN_PACE_DAMPENER * unseenDays;
    rawChats = Math.max(minChatsFloor, Math.round(obsChats + projChats));
    const active = observedSpanDays * rail.activeFrac + unseenDays * rail.activeFrac * UNSEEN_PACE_DAMPENER;
    estActiveDays = clamp(Math.round(active), 1, Math.min(rawChats, daysElapsedInYear));
  } else {
    rawChats = Math.max(minChatsFloor, Math.round(rate * observedSpanDays));
    estActiveDays = clamp(Math.round(observedSpanDays * rail.activeFrac), 1, Math.min(rawChats, daysElapsedInYear));
  }

  const seedKey = `${data.identity.persona}|${data.meta.chatbot_id}|${data.usage.recent_chats_seen ?? 0}|${data.usage.busiest_month ?? 0}|${data.topics.top_topics[0]?.name ?? ""}`;
  const targetChats = deRound(rawChats, minChatsFloor, Math.max(minChatsFloor, rawChats + 4), seedKey, 11, 20);
  const { monthlyBars, hasProjectedMonths } = buildMonthlyBars(data, earliest, refMonth, effectiveCadence, targetChats);
  const monthlySum = monthlyBars.reduce((acc, b) => acc + b.value, 0);
  const estChats = monthlySum > 0 ? monthlySum : targetChats;

  const baseTurns =
    typeof data.usage.avg_user_prompts_per_chat === "number" && data.usage.avg_user_prompts_per_chat > 0
      ? clamp(data.usage.avg_user_prompts_per_chat, 2, 25)
      : DEPTH_TURNS[data.usage.session_depth];
  const organicTurns = Math.max(1.4, baseTurns + hashSeed(seedKey, 17) * 0.42);
  const rawPrompts = Math.max(estChats, Math.round(estChats * organicTurns));
  const estPrompts = deRound(rawPrompts, estChats, rawPrompts + 6, seedKey, 23, 35);

  const minsPerTurn = DEPTH_MINS_PER_TURN[data.usage.session_depth] * (1 + hashSeed(seedKey, 29) * 0.08);
  const maxHoursCap = Math.max(1, Math.round(estActiveDays * (data.usage.session_depth === "marathon" ? 3.5 : 2.5)));
  const rawHours = clamp(Math.round((estPrompts * minsPerTurn) / 60), 1, maxHoursCap);
  const estHours = deRound(rawHours, 1, maxHoursCap, seedKey, 31, 15);

  let estSwears: number | null;
  if (!data.manners.swearing_detected || data.manners.swearing_level === "none") {
    estSwears = canClaimZeroSwears ? 0 : null;
  } else {
    const [lo, hi, mid] = SWEAR_RAILS[data.manners.swearing_level];
    const mult = COVERAGE_SWEAR_MULT[cov];
    const base = data.manners.observed_swear_hits > 0 ? Math.round(data.manners.observed_swear_hits * mult) : mid;
    estSwears = clamp(base, lo, hi);
  }

  let projectionNote = "";
  if (isMemoryOnly) {
    projectionNote = "projected from saved memory";
  } else if (isProjected) {
    if (earliest && latest && earliest !== latest) {
      projectionNote = `projected from ${MONTHS[earliest - 1]} to ${MONTHS[latest - 1]}`;
    } else if (earliest) {
      projectionNote = `projected from ${MONTHS[earliest - 1]}`;
    } else {
      projectionNote = "projected from recent chats";
    }
  }

  return {
    hasMetrics: true,
    estChats,
    estPrompts,
    estHours,
    estActiveDays,
    estSwears,
    canClaimZeroSwears,
    isRough: isRough || isProjected,
    isProjected,
    projectionNote,
    spanCalendarDays: isProjected ? daysElapsedInYear : observedSpanDays,
    effectiveCadence,
    monthlyBars,
    hasProjectedMonths,
    robotUprising: fallbackRobotUprising(data, estSwears),
  };
}

export function hoursKicker(data: WrappedPayload, stats: CalibratedStats): string {
  const topThing =
    data.topics.roman_empire?.topic ||
    data.topics.things_you_built_or_chased[0] ||
    data.topics.top_topics[0]?.name;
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
