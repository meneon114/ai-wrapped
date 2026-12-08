#!/usr/bin/env python3
"""
AI Wrapped 2026: Mandatory k >= 5 Hierarchical Disclosure-Control & Anti-Join Release Gate
(Blueprint v3.1, Section 5.3)

Reads raw exported D1 JSONL working files (submissions + metrics, and optional ground_truth_audits)
and generates two strictly disclosure-controlled OSF release artifacts:
  1. ai_wrapped_2026_v3_public.parquet (or .jsonl/.csv if pyarrow is absent)
     - Strips direct & high-risk columns (research_id, participant_group_id, device_class,
       os_family, tz_mismatch, true_hour_hist_json, created_date_utc, token/payload hashes).
     - Generalizes submitted_date_utc -> study_month (YYYY-MM), survey_age_band -> 18-24|25-34|35+,
       life_stage -> life_stage_coarse, domain -> domain_coarse, secondary_languages -> is_multilingual,
       survey_tools_used -> num_tools_used + uses_coding_ide.
     - Collapses monthly_intensity_json & true_monthly_prompts_json -> 3 coarse scalars.
     - Rounds context_mix & intent_mix to 5% buckets; bins exact counts & 2-decimal audit rates.
     - Runs deterministic 6-step hierarchical local generalization ladder across ALL 10 retained QIs
       before suppressing residual < 5 cells, formally asserting min(group_size) >= 5.
  2. ai_wrapped_2026_panel.parquet
     - Filtered strictly to is_research_eligible = 1 AND attempt_seq_for_bot = 1 (>= 2 distinct chatbots).
     - Coarsens context_mix / intent_mix to 10% buckets, plan_tier_binary, coverage, retrieval_method_coarse.
     - Runs full iterative cross-table anti-join audit against public.parquet projected onto 10% buckets
       (retrieval_method_coarse -> "any", plan_tier_binary -> "any", coverage -> "any", suppress residual 1..4),
       formally asserting strictly 0 or >= 5 indistinguishable matches per panel row.

Usage:
  python scripts/build_public_release.py --input working_export.jsonl --out-dir release/
  python scripts/build_public_release.py --self-test
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import os
import random
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

QI_COLUMNS = (
    "study_month",
    "country_bucket",
    "chatbot_id",
    "plan_tier",
    "model_family",
    "primary_language",
    "survey_age_band",
    "survey_self_role",
    "life_stage_coarse",
    "domain_coarse",
)

SOUTH_ASIA = {"BD", "IN", "PK", "LK", "NP", "BT", "MV", "AF"}
EUROPE = {
    "GB", "DE", "FR", "NL", "ES", "IT", "SE", "NO", "DK", "FI", "PL", "PT", "IE",
    "BE", "AT", "CH", "CZ", "RO", "HU", "GR", "UA",
}
AMERICAS = {"US", "CA", "BR", "MX", "AR", "CO", "CL", "PE"}


def macro_region(cc: str | None) -> str:
    if not cc or cc == "UNKNOWN":
        return "OTHER_GLOBAL"
    c = cc.upper()
    if c in SOUTH_ASIA:
        return "SOUTH_ASIA"
    if c in EUROPE:
        return "EUROPE"
    if c in AMERICAS:
        return "AMERICAS"
    return "OTHER_GLOBAL"


def other_region(cc: str | None) -> str:
    r = macro_region(cc)
    return r if r.startswith("OTHER_") else f"OTHER_{r}"


def parse_json_safe(val: Any, default: Any) -> Any:
    if isinstance(val, (list, dict)):
        return val
    if isinstance(val, str) and val.strip():
        try:
            return json.loads(val)
        except json.JSONDecodeError:
            return default
    return default


def round_mix(vals: tuple[int | None, int | None, int | None], step: int) -> tuple[int | None, int | None, int | None]:
    if any(v is None for v in vals):
        return (None, None, None)
    nums = [int(v) for v in vals]  # type: ignore[arg-type]
    rounded = [int(round(x / step) * step) for x in nums]
    diff = 100 - sum(rounded)
    if diff != 0:
        idx = max(range(3), key=lambda i: rounded[i])
        rounded[idx] = max(0, min(100, rounded[idx] + diff))
    return (rounded[0], rounded[1], rounded[2])


def collapse_monthly_vector(vec: list[int]) -> tuple[int, str, float]:
    vals = [int(v) for v in (vec[:12] + [0] * 12)[:12]]
    active = sum(1 for v in vals if v > 0)
    quarters = [sum(vals[0:3]), sum(vals[3:6]), sum(vals[6:9]), sum(vals[9:12])]
    peak_q = f"Q{quarters.index(max(quarters)) + 1}" if max(quarters) > 0 else "none"
    sd = round(statistics.pstdev(vals), 1) if active > 0 else 0.0
    return active, peak_q, sd


def bin_count(n: int | None, edges: tuple[int, ...]) -> str:
    if n is None:
        return "unknown"
    prev = 0
    for edge in edges:
        if n <= edge:
            return f"{prev}-{edge}"
        prev = edge + 1
    return f"{edges[-1] + 1}+"


def coarsen_age(band: str | None) -> str:
    if band in ("18-24", "25-34"):
        return band
    if band in ("35-44", "45+", "35+"):
        return "35+"
    return "unknown"


def coarsen_life_stage(v: str | None) -> str:
    if v == "student":
        return "student"
    if v in ("early_career", "pro", "builder", "researcher"):
        return "working"
    return "other_unknown"


def coarsen_domain(v: str | None) -> str:
    if v in ("tech", "stem"):
        return "tech_stem"
    if v in ("business", "creative", "health_life", "humanities", "general"):
        return "non_tech"
    return "other_unknown"


def coarsen_retrieval(v: str | None) -> str:
    if v in ("full_search_tools", "partial_search"):
        return "search_tools"
    if v == "saved_memory_only":
        return "memory_only"
    return "other_unknown"


def coarsen_plan_binary(v: str | None) -> str:
    if v == "free":
        return "free"
    if v in ("paid", "team_enterprise", "paid_any"):
        return "paid"
    return "unknown"


def qi_key(row: dict[str, Any]) -> tuple[Any, ...]:
    return tuple(row[c] for c in QI_COLUMNS)


def build_public_and_panel(
    raw_rows: list[dict[str, Any]],
    k_min: int = 5,
    rare_threshold: int = 20,
    seed: int = 2026,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, Any]]:
    rng = random.Random(seed)

    # Deduplicate same-group same-bot re-rolls (attempt_seq_for_bot = 1)
    eligible_rows = [r for r in raw_rows if int(r.get("is_research_eligible", 1)) == 1]
    eligible_rows.sort(key=lambda r: str(r.get("research_id", "")))

    seen_group_bot: set[tuple[str, str]] = set()
    primary_rows: list[dict[str, Any]] = []
    for r in eligible_rows:
        gid = r.get("participant_group_id")
        bot = str(r.get("chatbot_id", "other"))
        if gid:
            pair = (str(gid), bot)
            if pair in seen_group_bot:
                continue
            seen_group_bot.add(pair)
        primary_rows.append(r)

    # Global rare category counts (before local generalization)
    cc_counts = Counter(str(r.get("country_code") or "UNKNOWN").upper() for r in primary_rows)
    model_counts = Counter(str(r.get("model_family") or "unknown") for r in primary_rows)
    lang_counts = Counter(str(r.get("primary_language") or "unknown") for r in primary_rows)

    public_rows: list[dict[str, Any]] = []
    # Also retain raw-to-public index for panel extraction
    panel_candidates: list[dict[str, Any]] = []

    for r in primary_rows:
        cc = str(r.get("country_code") or "UNKNOWN").upper()
        country_bucket = cc if cc != "UNKNOWN" and cc_counts[cc] >= rare_threshold else other_region(cc)

        mf = str(r.get("model_family") or "unknown")
        model_family = mf if model_counts[mf] >= rare_threshold else "other"

        lang = str(r.get("primary_language") or "unknown")
        primary_language = lang if lang_counts[lang] >= rare_threshold else "other"

        sec_langs = parse_json_safe(r.get("secondary_languages_json"), [])
        is_multilingual = 1 if (isinstance(sec_langs, list) and len(sec_langs) > 0) else 0

        tools = parse_json_safe(r.get("survey_tools_used_json"), [])
        if isinstance(tools, list) and len(tools) > 0:
            num_tools = "5+" if len(tools) >= 5 else str(len(tools))
            uses_coding_ide = 1 if "copilot_cursor" in tools else 0
        else:
            num_tools = "unknown"
            uses_coding_ide = 0

        monthly = parse_json_safe(r.get("monthly_intensity_json"), [0] * 12)
        active_months, peak_quarter, intensity_sd = collapse_monthly_vector(monthly)

        ctx5 = round_mix((r.get("context_work_pct"), r.get("context_academic_pct"), r.get("context_personal_pct")), 5)
        int5 = round_mix((r.get("intent_asking_pct"), r.get("intent_doing_pct"), r.get("intent_expressing_pct")), 5)

        topics_raw = parse_json_safe(r.get("top_topic_categories_json"), [])
        topics_5pct = [
            {
                "category": str(t.get("category", "unknown")),
                "share_pct": int(round(int(t.get("share_pct", 0)) / 5) * 5),
            }
            for t in (topics_raw if isinstance(topics_raw, list) else [])[:4]
            if isinstance(t, dict)
        ]

        sub_date = str(r.get("submitted_date_utc") or "2026-01-01")
        study_month = sub_date[:7] if len(sub_date) >= 7 else "2026-01"

        pub: dict[str, Any] = {
            # 10 retained quasi-identifiers
            "study_month": study_month,
            "country_bucket": country_bucket,
            "chatbot_id": str(r.get("chatbot_id") or "other"),
            "plan_tier": str(r.get("plan_tier") or "unknown"),
            "model_family": model_family,
            "primary_language": primary_language,
            "survey_age_band": coarsen_age(r.get("survey_age_band")),
            "survey_self_role": str(r.get("survey_self_role") or "unknown"),
            "life_stage_coarse": coarsen_life_stage(r.get("life_stage")),
            "domain_coarse": coarsen_domain(r.get("domain")),
            # Empirical behavioral outcomes (no PII, no exact dates, no device/OS/tz_mismatch, no hashes)
            "schema_version": str(r.get("schema_version") or "3.0"),
            "coverage": str(r.get("coverage") or "unknown"),
            "retrieval_method": str(r.get("retrieval_method") or "unknown"),
            "cadence": str(r.get("cadence") or "unknown"),
            "session_depth": str(r.get("session_depth") or "unknown"),
            "peak_time": str(r.get("peak_time") or "unknown"),
            "recent_chats_bin": bin_count(r.get("recent_chats_seen"), (5, 15, 30, 60, 120)),
            "active_months_count": active_months,
            "peak_quarter": peak_quarter,
            "intensity_sd": intensity_sd,
            "swearing_detected": int(r.get("swearing_detected") or 0),
            "swearing_level": str(r.get("swearing_level") or "unknown"),
            "says_please_thanks": str(r.get("says_please_thanks") or "unknown"),
            "apologized_to_ai": str(r.get("apologized_to_ai") or "unknown"),
            "pushed_back": str(r.get("pushed_back") or "unknown"),
            "context_work_pct_5": ctx5[0],
            "context_academic_pct_5": ctx5[1],
            "context_personal_pct_5": ctx5[2],
            "intent_asking_pct_5": int5[0],
            "intent_doing_pct_5": int5[1],
            "intent_expressing_pct_5": int5[2],
            "collaboration_mode": str(r.get("collaboration_mode") or "unknown"),
            "emotional_reliance": str(r.get("emotional_reliance") or "unknown"),
            "verification_habit": str(r.get("verification_habit") or "unknown"),
            "primary_use_case": str(r.get("primary_use_case") or "unknown"),
            "prompt_style": str(r.get("prompt_style") or "unknown"),
            "pushback_level": str(r.get("pushback_level") or "unknown"),
            "is_multilingual": is_multilingual,
            "code_switching": str(r.get("code_switching") or "unknown"),
            "ai_literacy": str(r.get("ai_literacy") or "unknown"),
            "top_topic_categories_5pct_json": json.dumps(topics_5pct),
            "survey_fidelity_1_5": r.get("survey_fidelity_1_5"),
            "survey_off_dimension": r.get("survey_off_dimension"),
            "num_tools_used": num_tools,
            "uses_coding_ide": uses_coding_ide,
            "survey_self_cadence": r.get("survey_self_cadence"),
        }

        # Optional joined ground-truth audit fields (coarsened; true_hour_hist_json & created_date_utc dropped!)
        if r.get("true_user_prompts_2026") is not None:
            audit_monthly = parse_json_safe(r.get("true_monthly_prompts_json"), [0] * 12)
            a_active, a_peak_q, a_sd = collapse_monthly_vector(audit_monthly)
            pub["audit_sessionization_method"] = r.get("sessionization_method")
            pub["audit_chats_bin"] = bin_count(r.get("true_chats_2026"), (25, 75, 150, 300, 600))
            pub["audit_prompts_bin"] = bin_count(r.get("true_user_prompts_2026"), (100, 300, 750, 1500, 3000))
            pub["audit_active_days_bin"] = bin_count(r.get("true_active_days_2026"), (30, 90, 180, 270))
            pub["audit_active_months_count"] = a_active
            pub["audit_peak_quarter"] = a_peak_q
            pub["audit_intensity_sd"] = a_sd
            pub["audit_politeness_rate_2dp"] = round(float(r.get("true_politeness_rate", 0.0)), 2)
            pub["audit_swear_rate_2dp"] = round(float(r.get("true_swear_rate", 0.0)), 2)
            pub["audit_non_latin_rate_2dp"] = round(float(r.get("true_non_latin_script_rate", 0.0)), 2)
            if r.get("true_mean_turns_per_chat") is not None:
                pub["audit_mean_turns_1dp"] = round(float(r["true_mean_turns_per_chat"]), 1)
            if r.get("true_median_turns_per_chat") is not None:
                pub["audit_median_turns_1dp"] = round(float(r["true_median_turns_per_chat"]), 1)

        public_rows.append(pub)

        if r.get("participant_group_id"):
            panel_candidates.append(r)

    # Deterministic hierarchical local generalization ladder over ALL 10 retained QIs
    # Preserves full granularity for large cohorts while progressively coalescing rare <5 cells
    def generalize_step(row: dict[str, Any], step: int) -> None:
        if step == 1:
            row["study_month"] = "2026_wave"
        elif step == 2:
            row["model_family"] = "any_model"
        elif step == 3:
            row["domain_coarse"] = "any_domain"
            if row["survey_self_role"] in ("undergrad", "grad"):
                row["survey_self_role"] = "student"
            elif row["survey_self_role"] != "unknown":
                row["survey_self_role"] = "working_other"
        elif step == 4:
            if row["plan_tier"] in ("paid", "team_enterprise"):
                row["plan_tier"] = "paid_any"
        elif step == 5:
            if row["primary_language"] != "en":
                row["primary_language"] = "non_en"
        elif step == 6:
            row["country_bucket"] = macro_region(row["country_bucket"].replace("OTHER_", ""))
        elif step == 7:
            row["life_stage_coarse"] = "any_stage"
            row["survey_self_role"] = "any_role"
        elif step == 8:
            row["survey_age_band"] = "any_age"
            row["primary_language"] = "any_lang"
        elif step == 9:
            row["country_bucket"] = "GLOBAL"
            row["plan_tier"] = "any_plan"

    generalized_count = 0
    for step in range(1, 10):
        counts = Counter(qi_key(row) for row in public_rows)
        changed = False
        for row in public_rows:
            if counts[qi_key(row)] < k_min:
                generalize_step(row, step)
                generalized_count += 1
                changed = True
        if not changed:
            break

    final_counts = Counter(qi_key(row) for row in public_rows)
    retained_public = [row for row in public_rows if final_counts[qi_key(row)] >= k_min]

    # Shuffle & assign fresh non-linkable integer IDs
    rng.shuffle(retained_public)
    for idx, row in enumerate(retained_public, start=1):
        row["public_row_id"] = idx

    # Hard k >= 5 mathematical invariant assertion across all 10 QIs
    if retained_public:
        post_counts = Counter(qi_key(row) for row in retained_public)
        min_cell = min(post_counts.values())
        assert min_cell >= k_min, f"k-anonymity violation: min cell size {min_cell} < {k_min}"
    else:
        min_cell = 0

    # Build anti-join-isolated within-subject panel.parquet (>= 2 distinct chatbots per participant_group_id)
    by_group: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in panel_candidates:
        by_group[str(r["participant_group_id"])].append(r)

    multi_bot_groups = [
        (gid, rows)
        for gid, rows in by_group.items()
        if len({str(x.get("chatbot_id")) for x in rows}) >= 2
    ]
    rng.shuffle(multi_bot_groups)

    panel_raw: list[dict[str, Any]] = []
    for p_idx, (_, g_rows) in enumerate(multi_bot_groups, start=1):
        for r in g_rows:
            ctx10 = round_mix((r.get("context_work_pct"), r.get("context_academic_pct"), r.get("context_personal_pct")), 10)
            int10 = round_mix((r.get("intent_asking_pct"), r.get("intent_doing_pct"), r.get("intent_expressing_pct")), 10)
            panel_raw.append(
                {
                    "panel_id": p_idx,
                    "chatbot_id": str(r.get("chatbot_id") or "other"),
                    "plan_tier_binary": coarsen_plan_binary(r.get("plan_tier")),
                    "coverage": str(r.get("coverage") or "unknown"),
                    "retrieval_method_coarse": coarsen_retrieval(r.get("retrieval_method")),
                    "context_work_pct_10": ctx10[0],
                    "context_academic_pct_10": ctx10[1],
                    "context_personal_pct_10": ctx10[2],
                    "intent_asking_pct_10": int10[0],
                    "intent_doing_pct_10": int10[1],
                    "intent_expressing_pct_10": int10[2],
                    "collaboration_mode": str(r.get("collaboration_mode") or "unknown"),
                    "verification_habit": str(r.get("verification_habit") or "unknown"),
                    "emotional_reliance": str(r.get("emotional_reliance") or "unknown"),
                }
            )

    # Project public_rows onto shared 10%-bucket space for formal cross-table anti-join audit
    def public_proj_tuple(row: dict[str, Any], mask_ret: bool, mask_plan: bool, mask_cov: bool) -> tuple[Any, ...]:
        ctx10 = round_mix((row["context_work_pct_5"], row["context_academic_pct_5"], row["context_personal_pct_5"]), 10)
        int10 = round_mix((row["intent_asking_pct_5"], row["intent_doing_pct_5"], row["intent_expressing_pct_5"]), 10)
        return (
            row["chatbot_id"],
            "any" if mask_plan else coarsen_plan_binary(row["plan_tier"]),
            "any" if mask_cov else row["coverage"],
            "any" if mask_ret else coarsen_retrieval(row["retrieval_method"]),
            ctx10,
            int10,
            row["collaboration_mode"],
            row["verification_habit"],
            row["emotional_reliance"],
        )

    def panel_proj_tuple(row: dict[str, Any]) -> tuple[Any, ...]:
        return (
            row["chatbot_id"],
            row["plan_tier_binary"],
            row["coverage"],
            row["retrieval_method_coarse"],
            (row["context_work_pct_10"], row["context_academic_pct_10"], row["context_personal_pct_10"]),
            (row["intent_asking_pct_10"], row["intent_doing_pct_10"], row["intent_expressing_pct_10"]),
            row["collaboration_mode"],
            row["verification_habit"],
            row["emotional_reliance"],
        )

    proj_indices = {
        (False, False, False): Counter(public_proj_tuple(r, False, False, False) for r in retained_public),
        (True, False, False): Counter(public_proj_tuple(r, True, False, False) for r in retained_public),
        (True, True, False): Counter(public_proj_tuple(r, True, True, False) for r in retained_public),
        (True, True, True): Counter(public_proj_tuple(r, True, True, True) for r in retained_public),
    }

    retained_panel: list[dict[str, Any]] = []
    panel_suppressed = 0
    for prow in panel_raw:
        # Iterative anti-join fallback: retrieval -> plan -> coverage -> suppress residual 1..4
        masks = [
            (False, False, False),
            (True, False, False),
            (True, True, False),
            (True, True, True),
        ]
        safe = False
        for m_ret, m_plan, m_cov in masks:
            if m_ret:
                prow["retrieval_method_coarse"] = "any"
            if m_plan:
                prow["plan_tier_binary"] = "any"
            if m_cov:
                prow["coverage"] = "any"
            matches = proj_indices[(m_ret, m_plan, m_cov)][panel_proj_tuple(prow)]
            if matches == 0 or matches >= k_min:
                safe = True
                break
        if safe:
            retained_panel.append(prow)
        else:
            panel_suppressed += 1

    # Drop any panel_id that fell below 2 chatbots after suppression
    panel_bot_counts = defaultdict(set)
    for prow in retained_panel:
        panel_bot_counts[prow["panel_id"]].add(prow["chatbot_id"])
    retained_panel = [p for p in retained_panel if len(panel_bot_counts[p["panel_id"]]) >= 2]

    # Formal mathematical assertion on final panel.parquet
    for prow in retained_panel:
        m_ret = prow["retrieval_method_coarse"] == "any"
        m_plan = prow["plan_tier_binary"] == "any"
        m_cov = prow["coverage"] == "any"
        matches = proj_indices[(m_ret, m_plan, m_cov)][panel_proj_tuple(prow)]
        assert matches == 0 or matches >= k_min, f"Cross-table join leak detected: {matches} matches"

    report = {
        "input_rows": len(raw_rows),
        "eligible_primary_rows": len(primary_rows),
        "public_retained_rows": len(retained_public),
        "public_retention_pct": round((len(retained_public) / max(1, len(primary_rows))) * 100, 2),
        "public_min_qi_cell_size": min_cell,
        "generalized_cell_steps": generalized_count,
        "panel_retained_rows": len(retained_panel),
        "panel_suppressed_rows": panel_suppressed,
        "k_min": k_min,
    }
    return retained_public, retained_panel, report


def write_dataset(rows: list[dict[str, Any]], out_base: Path) -> str:
    out_base.parent.mkdir(parents=True, exist_ok=True)
    try:
        import pyarrow as pa  # type: ignore
        import pyarrow.parquet as pq  # type: ignore

        table = pa.Table.from_pylist(rows)
        target = out_base.with_suffix(".parquet")
        pq.write_table(table, target)
        return str(target)
    except ImportError:
        target = out_base.with_suffix(".csv")
        if rows:
            cols = list(rows[0].keys())
            with target.open("w", newline="", encoding="utf-8") as f:
                w = csv.DictWriter(f, fieldnames=cols)
                w.writeheader()
                w.writerows(rows)
        return str(target)


def run_self_test() -> None:
    rng = random.Random(42)
    synthetic: list[dict[str, Any]] = []
    countries = ["BD"] * 60 + ["US"] * 25 + ["IN"] * 10 + ["DE"] * 3 + ["BR"] * 2
    bots = ["chatgpt", "claude", "gemini"]
    plans = ["free", "free", "paid"]
    models = ["gpt_4o", "claude_sonnet", "gemini_flash", "gpt_5"]
    langs = ["en", "en", "bn", "hi"]
    roles = ["undergrad", "dev_eng", "grad"]
    ages = ["18-24", "25-34", "35-44"]

    # Create 400 synthetic primary rows + 40 multi-AI panel participants + 10 audit rows
    for i in range(400):
        gid = f"00000000-0000-4000-8000-{i % 40:012d}" if i < 80 else None
        bot = bots[i % 3] if i >= 80 else bots[i // 40]
        row: dict[str, Any] = {
            "research_id": f"0195a3f0-0000-7000-8000-{i:012d}",
            "participant_group_id": gid,
            "submitted_date_utc": f"2026-0{rng.choice([4, 5])}-{rng.randint(1, 28):02d}",
            "country_code": rng.choice(countries),
            "device_class": rng.choice(["mobile", "desktop"]),
            "os_family": rng.choice(["android", "windows", "ios"]),
            "tz_mismatch": rng.choice([0, 0, 1]),
            "chatbot_id": bot,
            "plan_tier": rng.choice(plans),
            "model_family": rng.choice(models),
            "coverage": rng.choice(["full_year", "most_of_year", "memory_only"]),
            "retrieval_method": rng.choice(["full_search_tools", "saved_memory_only"]),
            "cadence": rng.choice(["daily", "multiple_daily", "few_times_week"]),
            "session_depth": "deep_dive",
            "peak_time": "late_night",
            "recent_chats_seen": rng.randint(5, 80),
            "monthly_intensity_json": json.dumps([rng.randint(0, 10) for _ in range(12)]),
            "swearing_detected": rng.choice([0, 1]),
            "swearing_level": rng.choice(["none", "mild", "spicy"]),
            "says_please_thanks": "sometimes",
            "apologized_to_ai": "rarely",
            "pushed_back": "sometimes",
            "context_work_pct": 30,
            "context_academic_pct": 40,
            "context_personal_pct": 30,
            "intent_asking_pct": 50,
            "intent_doing_pct": 40,
            "intent_expressing_pct": 10,
            "collaboration_mode": rng.choice(["task_iteration", "learning_exploration", "directive_automation"]),
            "emotional_reliance": "none",
            "verification_habit": "tests_and_iterates",
            "primary_use_case": "coding_tech",
            "prompt_style": "iterative",
            "pushback_level": "frequent",
            "primary_language": rng.choice(langs),
            "secondary_languages_json": json.dumps(["bn"] if i % 2 == 0 else []),
            "code_switching": "sometimes",
            "life_stage": "student" if i % 2 == 0 else "early_career",
            "domain": "tech" if i % 3 != 0 else "business",
            "ai_literacy": "power_user",
            "top_topic_categories_json": json.dumps([{"category": "coding_swe", "share_pct": 60}, {"category": "academics_stem", "share_pct": 40}]),
            "survey_fidelity_1_5": 4,
            "survey_off_dimension": "spot_on",
            "survey_tools_used_json": json.dumps(["chatgpt", "claude", "copilot_cursor"]),
            "survey_self_cadence": "daily",
            "survey_self_role": rng.choice(roles),
            "survey_age_band": rng.choice(ages),
            "is_research_eligible": 1,
        }
        if i < 20:
            row["true_user_prompts_2026"] = rng.randint(200, 2000)
            row["true_chats_2026"] = rng.randint(40, 300)
            row["true_active_days_2026"] = rng.randint(50, 280)
            row["true_monthly_prompts_json"] = json.dumps([rng.randint(10, 150) for _ in range(12)])
            row["true_hour_hist_json"] = json.dumps([5] * 24)
            row["true_politeness_rate"] = 0.2345
            row["true_swear_rate"] = 0.0123
            row["true_non_latin_script_rate"] = 0.1456
            row["true_mean_turns_per_chat"] = 6.42
            row["true_median_turns_per_chat"] = 5.0
            row["sessionization_method"] = "native_thread"
            row["created_date_utc"] = "2026-05-12"
        synthetic.append(row)

    pub, panel, rep = build_public_and_panel(synthetic)
    forbidden = {
        "research_id",
        "participant_group_id",
        "device_class",
        "os_family",
        "tz_mismatch",
        "true_hour_hist_json",
        "created_date_utc",
        "submitted_date_utc",
        "withdrawal_token_hash",
        "edit_token_hash",
        "payload_hash",
    }
    for row in pub:
        leaked = forbidden.intersection(row.keys())
        assert not leaked, f"Forbidden columns leaked into public export: {leaked}"
    assert rep["public_retention_pct"] >= 85.0, f"Retention too low: {rep['public_retention_pct']}%"
    assert rep["public_min_qi_cell_size"] >= 5
    print("SELF-TEST PASSED:", json.dumps(rep, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description="Build k>=5 anonymized OSF public + panel release.")
    parser.add_argument("--input", type=Path, help="Exported JSONL from GET /api/admin/export")
    parser.add_argument("--out-dir", type=Path, default=Path("release"), help="Output directory")
    parser.add_argument("--k-min", type=int, default=5)
    parser.add_argument("--self-test", action="store_true", help="Run synthetic k>=5 + anti-join self-test")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        return

    if not args.input or not args.input.exists():
        print("Error: --input <export.jsonl> is required (or pass --self-test).", file=sys.stderr)
        sys.exit(1)

    raw_rows: list[dict[str, Any]] = []
    with args.input.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                raw_rows.append(json.loads(line))

    pub, panel, report = build_public_and_panel(raw_rows, k_min=args.k_min)
    pub_path = write_dataset(pub, args.out_dir / "ai_wrapped_2026_v3_public")
    panel_path = write_dataset(panel, args.out_dir / "ai_wrapped_2026_panel")
    meta_path = args.out_dir / "release_report.json"
    meta_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(f"Wrote {pub_path} ({len(pub)} rows)")
    print(f"Wrote {panel_path} ({len(panel)} rows)")
    print(f"Report: {json.dumps(report, indent=2)}")


if __name__ == "__main__":
    main()
