-- AI Wrapped 2026: Production Cloudflare D1 Schema (Blueprint v3.1)
-- Provision ONCE with EU data residency (immutable at creation time):
--   npx wrangler d1 create ai-wrapped-research --jurisdiction=eu
-- Apply migration:
--   npx wrangler d1 execute ai-wrapped-research --remote --file=db/schema.sql
--
-- Note: Cloudflare D1 enforces foreign_keys = ON permanently by default.
-- Never run DROP TABLE on parent tables during live migrations without testing on --local first.

-- 1. Actionable Post-Landing Pre-Consent Milestones ONLY (landing_view lives in Zone Edge HTTP Analytics)
CREATE TABLE IF NOT EXISTS daily_funnel_counters (
  date_utc TEXT NOT NULL,                   -- YYYY-MM-DD
  event_name TEXT NOT NULL,                 -- prompt_copy | unwrap_local | unwrap_limited_history | story_complete | consent_t1 | consent_t2
  chatbot_id TEXT NOT NULL DEFAULT 'none',
  coverage TEXT NOT NULL DEFAULT 'none',
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (date_utc, event_name, chatbot_id, coverage)
);

-- 2. Consented Submissions Ledger (Provenance, auth hashes, coarse context, ZERO PII)
CREATE TABLE IF NOT EXISTS submissions (
  research_id TEXT PRIMARY KEY,             -- UUIDv7
  participant_group_id TEXT,                -- NULLABLE: populated ONLY if user opts into multi-AI linking
  submitted_date_utc TEXT NOT NULL,         -- Coarsened YYYY-MM-DD (generalized to study_month YYYY-MM on public release)
  local_time_bucket TEXT NOT NULL,          -- early_morning | morning | afternoon | evening | late_night | unknown
  country_code TEXT,                        -- ISO-2 from request.cf.country (raw IP discarded)
  tz_mismatch INTEGER NOT NULL DEFAULT 0,   -- 1 if |client_offset_min - cf_offset_min| > 60 (dropped on public release)
  device_class TEXT NOT NULL,               -- mobile | tablet | desktop | unknown (dropped on public release)
  os_family TEXT NOT NULL,                  -- ios | android | windows | macos | linux | other | unknown (dropped on public release)
  consent_version TEXT NOT NULL,            -- e.g. "erc-2026-v1"
  consent_tier INTEGER NOT NULL,            -- 1 = structured only, 2 = structured + reviewed scrubbed text
  age_18_confirmed INTEGER NOT NULL CHECK (age_18_confirmed = 1),
  withdrawal_token_hash TEXT NOT NULL UNIQUE, -- SHA-256(withdrawal_code)
  edit_token_hash TEXT NOT NULL UNIQUE,       -- SHA-256(edit_token) for deferred survey/tier2/audit auth
  edit_expires_at TEXT NOT NULL,              -- UTC ISO-8601 (+7 days; auto-pruned client-side after expiry)
  survey_submitted_at TEXT,                   -- YYYY-MM-DD; set atomically on POST /api/submit if survey included, else write-once PATCH
  payload_hash TEXT NOT NULL,                 -- Client SHA-256 of normalized pre-strip JSON (excl. local_profile & timestamps)
  schema_version TEXT NOT NULL,               -- "3.0"
  prompt_version TEXT NOT NULL,               -- "2026.3"
  chatbot_id TEXT NOT NULL,
  plan_tier TEXT NOT NULL,
  model_family TEXT NOT NULL,                 -- Closed allowlist enum only
  history_access INTEGER NOT NULL,
  coverage TEXT NOT NULL,
  retrieval_method TEXT NOT NULL,             -- full_search_tools | partial_search | saved_memory_only | current_context_only | unknown
  chats_sampled_approx INTEGER,
  has_display_name INTEGER NOT NULL DEFAULT 0,
  quality_flags TEXT NOT NULL DEFAULT '[]',   -- JSON array
  is_research_eligible INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_sub_group ON submissions(participant_group_id);
CREATE INDEX IF NOT EXISTS idx_sub_hash ON submissions(payload_hash);
CREATE INDEX IF NOT EXISTS idx_sub_date ON submissions(submitted_date_utc);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sub_group_dedup
  ON submissions(participant_group_id, chatbot_id, payload_hash)
  WHERE participant_group_id IS NOT NULL;

-- 3. Empirical Research Metrics (NO synthetic calibrate.ts numbers, NO free text, closed enums)
CREATE TABLE IF NOT EXISTS research_metrics (
  research_id TEXT PRIMARY KEY REFERENCES submissions(research_id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  earliest_month_seen INTEGER,
  latest_month_seen INTEGER,
  recent_chats_seen INTEGER,
  recent_window_days INTEGER,
  avg_user_prompts_per_chat INTEGER,
  cadence TEXT NOT NULL,
  session_depth TEXT NOT NULL,
  peak_time TEXT NOT NULL,
  busiest_month INTEGER,
  monthly_intensity_json TEXT NOT NULL,       -- Raw 12-int 0..10 pattern (collapsed to 3 scalars on public release)
  swearing_detected INTEGER NOT NULL,
  swearing_level TEXT NOT NULL,
  says_please_thanks TEXT NOT NULL,
  apologized_to_ai TEXT NOT NULL,
  pushed_back TEXT NOT NULL,
  context_work_pct INTEGER,                   -- NULL if almost_none or invalid mix
  context_academic_pct INTEGER,
  context_personal_pct INTEGER,
  intent_asking_pct INTEGER,
  intent_doing_pct INTEGER,
  intent_expressing_pct INTEGER,
  collaboration_mode TEXT NOT NULL,
  emotional_reliance TEXT NOT NULL,
  verification_habit TEXT NOT NULL,
  primary_use_case TEXT NOT NULL,
  prompt_style TEXT NOT NULL,
  pushback_level TEXT NOT NULL,
  primary_language TEXT NOT NULL,             -- Closed ISO-639-1 allowlist
  secondary_languages_json TEXT NOT NULL,     -- Array of closed ISO-639-1 codes (converted to is_multilingual on public release)
  code_switching TEXT NOT NULL,
  life_stage TEXT NOT NULL,
  domain TEXT NOT NULL,
  ai_literacy TEXT NOT NULL,
  top_topic_categories_json TEXT NOT NULL,    -- [{ category, share_pct }] closed enum only
  -- Optional Tier 1 Post-Download Micro-Survey (Human Ground-Truth Anchor)
  survey_fidelity_1_5 INTEGER,
  survey_off_dimension TEXT,
  survey_tools_used_json TEXT,
  survey_primary_tool TEXT,
  survey_self_cadence TEXT,
  survey_self_role TEXT,
  survey_age_band TEXT                        -- 18-24 | 25-34 | 35-44 | 45+ (generalized to 18-24|25-34|35+ on public release)
);

-- 4. Restricted Cold Qualitative Table (Tier 2 Opt-In Only; hard-deleted from D1 <= 30d post-study)
CREATE TABLE IF NOT EXISTS submission_qualitative (
  research_id TEXT PRIMARY KEY REFERENCES submissions(research_id) ON DELETE CASCADE,
  scrubbed_topics_json TEXT,                  -- User-reviewed & scrubbed topic names; NEVER published verbatim
  scrubbed_eras_json TEXT,
  scrubbed_repeated_prompts_json TEXT,        -- Max 3 patterns, crisis-filtered & user-reviewed; NEVER published verbatim
  scrub_hits_count INTEGER NOT NULL DEFAULT 0
);

-- 5. Tier 2 Validation Substudy: 3-Platform Offline Client-Side Ground-Truth Aggregates
CREATE TABLE IF NOT EXISTS ground_truth_audits (
  audit_id TEXT PRIMARY KEY,                  -- UUIDv7
  research_id TEXT REFERENCES submissions(research_id) ON DELETE CASCADE,
  withdrawal_token_hash TEXT UNIQUE,          -- Required if standalone (research_id IS NULL)
  consent_version TEXT NOT NULL,
  age_18_confirmed INTEGER NOT NULL CHECK (age_18_confirmed = 1),
  personal_export_confirmed INTEGER NOT NULL CHECK (personal_export_confirmed = 1),
  platform TEXT NOT NULL CHECK (platform IN ('chatgpt', 'claude', 'gemini')),
  sessionization_method TEXT NOT NULL CHECK (sessionization_method IN ('native_thread', '30min_gap_heuristic')),
  true_chats_2026 INTEGER,                    -- Native for ChatGPT/Claude; gap-estimated for Gemini
  true_user_prompts_2026 INTEGER NOT NULL,
  true_active_days_2026 INTEGER NOT NULL,     -- Distinct active calendar days in 2026 (validates cadence vs exam bursts)
  true_monthly_prompts_json TEXT NOT NULL,    -- Exact 12-int prompt histogram (collapsed to 3 scalars on public release)
  true_time_bucket_shares_json TEXT NOT NULL, -- 4 coarse shares (morning/afternoon/evening/late_night) for public release
  true_hour_hist_json TEXT NOT NULL,          -- 24-int histogram (working DB ONLY; stripped from public release)
  true_mean_turns_per_chat REAL,              -- Exact apples-to-apples MAE benchmark for avg_user_prompts_per_chat
  true_median_turns_per_chat REAL,
  true_median_prompt_chars INTEGER NOT NULL,
  true_politeness_rate REAL NOT NULL,
  true_swear_rate REAL NOT NULL,
  true_non_latin_script_rate REAL NOT NULL,
  created_date_utc TEXT NOT NULL,             -- YYYY-MM-DD (dropped on public release; generalized to audit_month YYYY-MM for standalone)
  CHECK (research_id IS NOT NULL OR withdrawal_token_hash IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_audit_research ON ground_truth_audits(research_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_audit_linked_dedup
  ON ground_truth_audits(research_id, platform)
  WHERE research_id IS NOT NULL;

-- 6. Zero-PII Withdrawal Audit Ledger
CREATE TABLE IF NOT EXISTS withdrawal_ledger (
  withdrawal_id TEXT PRIMARY KEY,
  withdrawn_date_utc TEXT NOT NULL,           -- YYYY-MM-DD
  rows_deleted INTEGER NOT NULL
);
