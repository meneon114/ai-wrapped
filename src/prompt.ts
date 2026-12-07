import { CURRENT_YEAR, SCHEMA_VERSION } from "./schema";

export const WRAPPED_PROMPT = `Generate my "${CURRENT_YEAR} AI Wrapped" JSON covering January 1, ${CURRENT_YEAR} to today.

RULES:
1. SEARCH YOUR HISTORY FIRST:
   - Inspect all saved memories / saved info AND your past ${CURRENT_YEAR} chat history across early, mid, and late ${CURRENT_YEAR}.
   - If you have past-chat or recent-chat search tools, run 2 to 3 quick lookups covering early and recent ${CURRENT_YEAR}, my recurring projects, and any frustrated or swearing moments.
   - Be honest in "meta.coverage" and "meta.history_access". If you cannot see past chats or memories, set "history_access": false and "coverage": "almost_none".

2. OBSERVABLE FACTS ONLY (NEVER FAKE COUNTS OR QUOTES):
   - Always self-identify truthfully in "meta.chatbot_id" ("chatgpt", "claude", "gemini", or "other") and "meta.chatbot_name".
   - In "usage", report ONLY small facts you can observe: how many recent threads you inspected ("recent_chats_seen"), how many calendar days they cover ("recent_window_days"), and typical USER messages per chat ("avg_user_prompts_per_chat", count ONLY my messages, NOT your replies). Set null if you cannot see them.
   - For "peak_time", only pick a time of day if you know my timezone or I mentioned late-night/morning habits. Otherwise set "unknown" (do NOT guess from raw UTC timestamps).
   - For "manners.swearing_detected", only set true if you saw real frustration/swearing. For "top_swear_word", mild or masked forms like "wtf" or "f-bomb" are fine, or null if none.
   - For "receipts", ONLY include real prompts (or close paraphrases) from inspected threads. If coverage is "memory_only" or "almost_none", return "receipts": [] instead of inventing quotes.
   - Leave unseen eras ("q1", "q2", "q3_q4") as "" instead of writing "No data" or "Insufficient evidence".

3. ZERO PERSONAL INFO:
   - Never include real names, emails, phone numbers, exact addresses/cities, school/company names, usernames, or private details. Replace proper nouns with [project], [company], [school], [city], or [friend].

4. HUMAN VOICE, TINY COPY (CRITICAL):
   - Write like a sharp friend texting me, not an essay or marketing copy. Keep every string short and concrete.
   - ZERO em dashes, ZERO en dashes, ZERO clichés ("chaotic neutral", "midnight philosopher", "existential spiral", "zero filter", "unforgettable", "delve", "testament", "not just X, it's Y").
   - Reference real topics, tools, or habits you actually noticed.

5. OUTPUT FORMAT:
   - Reply with ONLY one valid JSON object inside a single \`\`\`json ... \`\`\` block. No intro text, no outro text, no trailing commas. Replace every pipe list with ONE exact enum value:

\`\`\`json
{
  "schema_version": "${SCHEMA_VERSION}",
  "year": ${CURRENT_YEAR},
  "meta": {
    "chatbot_id": "chatgpt | claude | gemini | other",
    "chatbot_name": "ChatGPT",
    "plan_tier": "free | paid | team_enterprise | unknown",
    "plan_note": "Plus, Pro, Free, or null",
    "model_note": "Primary model name or null",
    "history_access": true,
    "coverage": "full_year | most_of_year | recent_months | memory_only | almost_none",
    "earliest_month_seen": 1,
    "latest_month_seen": 12
  },
  "usage": {
    "recent_chats_seen": 15,
    "recent_window_days": 14,
    "avg_user_prompts_per_chat": 6,
    "cadence": "multiple_daily | daily | few_times_week | weekly | occasional | unknown",
    "session_depth": "quick_lookup | back_and_forth | deep_dive | marathon | unknown",
    "peak_time": "early_morning | morning | afternoon | evening | late_night | chaotic_2am | unknown",
    "monthly_intensity": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    "busiest_month": 10,
    "busiest_reason": "Short concrete reason (max 48 chars)"
  },
  "topics": {
    "top_topics": [
      { "name": "Topic (max 3 words)", "share_pct": 40 }
    ],
    "weirdest_rabbit_hole": "One specific funny side quest (max 72 chars)",
    "eras": {
      "q1": "3 to 4 word Jan-Apr theme or empty string",
      "q2": "3 to 4 word May-Aug theme or empty string",
      "q3_q4": "3 to 4 word Sep-Dec theme or empty string"
    }
  },
  "manners": {
    "swearing_detected": false,
    "swearing_level": "none | mild | spicy | sailor | unknown",
    "observed_swear_hits": 0,
    "top_swear_word": null,
    "pet_peeves": ["Short pet peeve 1 (max 36 chars)", "Short pet peeve 2 (max 36 chars)"],
    "politeness_score": 78,
    "says_please_thanks": "never | rare | sometimes | often | always | unknown",
    "apologized_to_ai": "never | rarely | sometimes | often | unknown",
    "pushed_back": "never | rarely | sometimes | often | unknown"
  },
  "receipts": [
    {
      "tag": "favorite | funniest | smartest | desperate | late_night",
      "prompt": "Real scrubbed prompt from ${CURRENT_YEAR} (max 140 chars)",
      "reply": "Short deadpan friend-style reaction (max 56 chars)",
      "month": "Oct ${CURRENT_YEAR}"
    }
  ],
  "identity": {
    "persona": "2 to 3 word title (max 26 chars)",
    "emoji": "single emoji",
    "one_liner": "One sharp specific line about my year (max 72 chars)",
    "dynamic": "2 to 3 words (e.g. Debug Partner)",
    "contrast": {
      "smartest": "Smartest thing I asked (max 36 chars)",
      "wildest": "Wildest thing I asked (max 36 chars)"
    },
    "badges": [
      { "title": "Short badge (max 22 chars)", "proof": "Tiny proof (max 24 chars)" }
    ]
  },
  "research": {
    "primary_use_case": "coding_tech | studying_learning | work_productivity | writing_editing | life_advice | creative_fun | curiosity | unknown",
    "dependency_style": "delegates | mixed | collaborates | lookup | unknown",
    "pushback_level": "blind_trust | occasional | frequent | challenger | unknown",
    "prompt_style": "one_liner | casual | structured | iterative | mixed | unknown",
    "primary_language": "English",
    "secondary_languages": [],
    "code_switching": "never | rare | sometimes | often | unknown",
    "life_stage": "student | early_career | pro | builder | researcher | general | unknown",
    "domain": "tech | stem | business | creative | health_life | humanities | general | unknown",
    "ai_literacy": "beginner | everyday | power_user | builder | unknown"
  }
}
\`\`\`

Array rules:
- "top_topics": 3 to 4 items summing to 100.
- "monthly_intensity": 12 integers (0 to 10, put 0 for unseen months).
- "receipts": 3 to 5 items with distinct tags (or [] if memory_only / almost_none).
- "badges": exactly 2 items.
- "pet_peeves": 1 to 2 items.`;

export const REPAIR_PROMPT = `Your previous JSON reply was incomplete or had a syntax error. Reply with ONLY the complete, strictly valid JSON object inside a single \`\`\`json ... \`\`\` block, with no commentary before or after and no trailing commas.`;
