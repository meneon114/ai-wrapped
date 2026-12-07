import { CURRENT_YEAR, SCHEMA_VERSION } from "./schema";

export const WRAPPED_PROMPT = `You are generating my "${CURRENT_YEAR} AI Wrapped" behavioral report covering 1 January ${CURRENT_YEAR} to today.

CRITICAL INSTRUCTIONS — READ EVERY RULE BEFORE RESPONDING:
1. SELF-IDENTIFY HONESTLY (CHATBOT, PLAN, PLATFORM):
   - Report WHICH chatbot you are ("chatbot_self_id" & "chatbot_name_raw"), what model you are ("model_note"), and what subscription/plan tier I appear to be using ("plan_tier" & "plan_note" like "Free", "Plus", "Pro", "Max", "Team").
   - ONLY choose "free", "paid", or "team_enterprise" for "plan_tier" if you can tell from your active model, available tools/features, or my context; if you cannot tell, set "plan_tier": "unknown" and "plan_note": null. NEVER guess.
   - Also note whether memory and custom instructions appear active ("memory_enabled", "custom_instructions_detected") and which platform I mostly seem to use ("primary_platform").

2. FULL-YEAR SCAN (JAN 1 – DEC ${CURRENT_YEAR}):
   - Actively inspect ALL saved memories AND search past conversation history across ALL four quarters of ${CURRENT_YEAR}: Q1 (Jan–Mar), Q2 (Apr–Jun), Q3 (Jul–Sep), and Q4 (Oct–Dec).
   - Do NOT rely only on recent chats from the last week. Check earliest visible ${CURRENT_YEAR} chats too.

3. ZERO HALLUCINATION & STRICT HONESTY:
   - NEVER invent, guess, or fabricate exact numbers you cannot actually verify.
   - If you CANNOT count an exact total (chats, active days, swear count), set "value": null and "confidence": "unknown", and pick the honest "tier" (or "unknown").
   - If you DO have solid evidence to estimate a count, provide your estimate AND honestly set "confidence" to "high" (directly verified), "medium" (solid multi-month pattern), or "low" (rough memory estimate).
   - In "meta.coverage", be brutally honest: if you have NO access to past chats or memory, set "history_access": false and "coverage": "almost_none" instead of making up a story.
   - For "monthly_intensity" (12 integers 0–10 for Jan..Dec), put 0 for months you cannot see and set "monthly_confidence" honestly.

4. ZERO PERSONAL INFORMATION (STRICT PRIVACY):
   - NEVER include real names of any person, email addresses, phone numbers, exact addresses/cities, specific university/school/company names, usernames/handles, passwords, or private medical/financial identifiers ANYWHERE in the JSON.
   - In "prompts_hall_of_fame", scrub any proper nouns into generic brackets like [project], [company], [university], [city], [friend] while preserving the humor and spirit of the real prompt.

5. VOICE & TONE:
   - User-facing Wrapped copy (archetype_tagline, etiquette_verdict, relationship_summary, ai_commentary, final_verdict_letter, busiest_era_note, shift_summary): witty, sharp, lightly roasting yet genuinely warm and reflective.
   - "research_deep_signals": objective, concise, clinical research classification.

6. OUTPUT FORMAT:
   - Return ONLY one valid JSON object inside a single \`\`\`json ... \`\`\` code block.
   - No intro text, no outro text, no comments, no trailing commas. Follow the EXACT keys and enum values below:

\`\`\`json
{
  "schema_version": "${SCHEMA_VERSION}",
  "year": ${CURRENT_YEAR},
  "meta": {
    "chatbot_self_id": "chatgpt | claude | gemini | deepseek | perplexity | copilot | grok | other",
    "chatbot_name_raw": "Exact chatbot brand name, e.g. ChatGPT or Claude",
    "plan_tier": "free | paid | team_enterprise | unknown",
    "plan_note": "Specific plan if visible (e.g. Plus, Pro, Max, Free) or null",
    "model_note": "Primary model name if known (e.g. GPT-5, Claude Sonnet 4.5) or null",
    "primary_platform": "web | mobile_app | desktop_app | api_ide | mixed | unknown",
    "memory_enabled": true,
    "custom_instructions_detected": false,
    "history_access": true,
    "coverage": "full_year | most_of_year | recent_months | memory_only | almost_none",
    "earliest_month_seen": 1,
    "latest_month_seen": 12,
    "honesty_note": "1 short honest sentence on how much of ${CURRENT_YEAR} you could actually inspect"
  },
  "volume": {
    "chats_tier": "under_20 | 20_to_50 | 50_to_150 | 150_to_400 | 400_to_1000 | 1000_plus | unknown",
    "chats_estimate": { "value": null, "confidence": "high | medium | low | unknown" },
    "active_days_tier": "under_15 | 15_to_50 | 50_to_120 | 120_to_240 | 240_plus | unknown",
    "active_days_estimate": { "value": null, "confidence": "high | medium | low | unknown" },
    "cadence": "multiple_daily | daily | few_times_week | weekly | occasional | unknown",
    "avg_session_depth": "quick_lookup | short_back_and_forth | deep_dive | marathon | unknown",
    "peak_time_of_day": "early_morning | morning | afternoon | evening | late_night | chaotic_2am | unknown",
    "late_night_frequency": "never | rare | sometimes | often | constant | unknown",
    "weekday_vs_weekend": "mostly_weekday | balanced | mostly_weekend | unknown",
    "monthly_intensity": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    "monthly_confidence": "high | medium | low | unknown",
    "busiest_month": 1,
    "busiest_era_note": "1 punchy sentence on why that month or era peaked (no personal info)"
  },
  "topics": {
    "use_case_mix": {
      "coding_tech": 0,
      "studying_learning": 0,
      "work_productivity": 0,
      "writing_editing": 0,
      "life_advice_venting": 0,
      "creative_fun": 0,
      "random_curiosity": 0
    },
    "top_topics": [
      { "name": "Topic name (max 4 words)", "share_pct": 35, "era_note": "short note" }
    ],
    "biggest_rabbit_hole": "1 fun anonymized sentence describing the wildest recurring obsession or deep dive",
    "year_evolution": {
      "early_2026": "3–6 word theme for Jan–Apr",
      "mid_2026": "3–6 word theme for May–Aug",
      "late_2026": "3–6 word theme for Sep–Dec",
      "shift_summary": "1 reflective & witty sentence on how usage evolved across ${CURRENT_YEAR}"
    }
  },
  "etiquette_and_conflict": {
    "swearing_tier": "never | rare_1_to_5 | occasional_6_to_20 | frequent_21_to_50 | sailor_50_plus | unknown",
    "swear_count_estimate": { "value": null, "confidence": "high | medium | low | unknown" },
    "politeness_score": 0,
    "please_thanks_frequency": "never | rare | sometimes | often | always | unknown",
    "apologized_to_ai": "never | once_or_twice | sometimes | often | constantly | unknown",
    "argued_or_corrected": "never | rare | sometimes | often | constantly | unknown",
    "frustration_triggers": ["trigger 1", "trigger 2", "trigger 3"],
    "etiquette_verdict": "1 sharp playful sentence summarizing how they treat the AI"
  },
  "emotional_and_relationship": {
    "relationship_role": "strict_tool | tutor_mentor | coding_partner | brainstorming_buddy | therapist_confidant | chaotic_friend | mixed",
    "emotional_venting_frequency": "never | rare | sometimes | often | constant | unknown",
    "life_decisions_delegated": "never | minor_choices | big_choices | frequent_gut_check | unknown",
    "anthropomorphism_score": 0,
    "validation_seeking": "low | moderate | high | unknown",
    "vibe_split": { "curious": 25, "chaotic": 25, "polite": 25, "existential": 25 },
    "relationship_summary": "1 warm-yet-witty sentence describing the human-AI dynamic"
  },
  "prompts_hall_of_fame": [
    {
      "category": "favorite | funniest | smartest | most_desperate | most_unhinged",
      "label": "Favorite prompt",
      "prompt_scrubbed": "Real representative prompt from ${CURRENT_YEAR}, strictly scrubbed of all personal info",
      "ai_commentary": "1 short witty or warm remark",
      "approx_month": "Month ${CURRENT_YEAR} or Unknown"
    }
  ],
  "wrapped_identity": {
    "archetype_title": "Short iconic title (2–5 words)",
    "archetype_emoji": "single emoji",
    "archetype_tagline": "1 punchy memorable tagline",
    "awards": [
      { "title": "Award name", "stat": "short proof", "reason": "1 cheeky sentence" }
    ],
    "final_verdict_letter": "2–3 witty, warm, reflective sentences summing up our ${CURRENT_YEAR} together (zero personal info)"
  },
  "research_deep_signals": {
    "dependency_vs_collaboration": "mostly_delegates_full_work | mixes_delegation_and_learning | mostly_collaborates_and_learns | pure_reference_lookup | unknown",
    "critical_pushback_level": "blind_trust | occasional_check | frequent_fact_check | skeptical_challenger | unknown",
    "abandonment_or_rage_quit_rate": "low | medium | high | unknown",
    "prompt_style": "ultra_short_lazy | conversational_casual | structured_detailed | iterative_engineer | mixed | unknown",
    "avg_prompt_length_tier": "one_liner | short_paragraph | detailed_brief | wall_of_text | unknown",
    "roleplay_or_persona_use": "never | rare | sometimes | often | unknown",
    "multilingual_use": {
      "primary_language": "English",
      "secondary_languages": [],
      "code_switching": "never | rare | sometimes | often | unknown"
    },
    "self_correction_loops": "low | medium | high | unknown",
    "broad_life_stage_inferred": "student | early_career | mid_senior_pro | founder_builder | creative_researcher | general_mixed | unknown",
    "broad_domain_inferred": "software_tech | stem_other | business_finance | arts_media_writing | health_life | humanities_law | everyday_general | unknown",
    "ai_literacy_tier": "beginner | everyday_user | power_user | builder_developer | unknown",
    "trust_calibration_note": "1 neutral analytical sentence on how critically or emotionally the user relies on AI"
  }
}
\`\`\`

Rules for arrays & scores:
- "use_case_mix" values must be integers summing to 100.
- "vibe_split" values must be integers summing to 100.
- "politeness_score" and "anthropomorphism_score" are integers 0–100 (or null if unknown).
- Include 3–5 entries in "top_topics", 3–5 entries in "prompts_hall_of_fame" (use distinct categories if observed), and 3 entries in "awards".
- Replace ALL pipe-separated enum lists with ONE exact string value from the list.`;

export const REPAIR_PROMPT = `Your previous JSON response was incomplete or had a formatting error. Please output ONLY the complete, strictly valid JSON object inside a single \`\`\`json ... \`\`\` code block with no commentary before or after, no trailing commas, and exact keys matching the schema.`;
