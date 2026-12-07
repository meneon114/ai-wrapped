import { CURRENT_YEAR, SCHEMA_VERSION } from "./schema";

export const WRAPPED_PROMPT = `Generate my "${CURRENT_YEAR} AI Wrapped" JSON covering January 1, ${CURRENT_YEAR} to today.

RULES:
1. SEARCH YOUR HISTORY FIRST:
   - Inspect all saved memories / saved info AND your past ${CURRENT_YEAR} chat history across early, mid, and late ${CURRENT_YEAR}.
   - If you have past-chat or recent-chat search tools, run 2 to 3 quick lookups covering early and recent ${CURRENT_YEAR}, my recurring projects, weird moments, and frustrated/swearing moments.
   - Be honest in "meta.coverage" and "meta.history_access". If you cannot see past chats or memories, set "history_access": false and "coverage": "almost_none".

2. BE SCARY-SPECIFIC (SOUND LIKE YOU ACTUALLY KNOW ME):
   - NEVER use generic LinkedIn labels or textbook filler!
   - BANNED persona titles: "Precision Builder", "Relentless Builder", "Curious Explorer", "Digital Architect", "Tech Enthusiast", "Code Wizard", "Night Owl", "Midnight Philosopher". Invent a hyper-specific, funny 2-3 word title tied directly to MY real quirks (e.g. "2AM Stack-Trace Poet", "Polite Bug Interrogator", "Spreadsheet Chaos Agent").
   - In "things_you_built_or_chased", name 4 CONCRETE projects, weird edits, arguments, or experiments from my actual chats (NOT broad categories like "App Building" or "Studying").
   - In "talking_habits", write 3 hyper-specific callouts about HOW I actually prompt you (language switching, rules I force on you, whether I say please, how I argue when you mess up). Only someone who read my chats should know these.
   - In "classic_exchange", recreate a funny 4-turn mini-chat ("user" / "ai") showing a real recurring dynamic between us (keep each message short like a real text).
   - In "receipts", pull 4 to 6 real scrubbed prompts (or close paraphrases from inspected threads; return [] if coverage is "memory_only" or "almost_none"). For each "reply", write a dry, deadpan friend reaction. BANNED quips: "Peak X, honestly", "unlocked boss mode", "chose violence", "patience test nobody asked for".

3. OBSERVABLE FACTS ONLY:
   - Self-identify truthfully in "meta.chatbot_id" ("chatgpt", "claude", "gemini", or "other") and "meta.chatbot_name".
   - In "usage": report "recent_chats_seen", "recent_window_days", and "avg_user_prompts_per_chat" (count ONLY my user messages, NOT your replies; set null if unseen). ALWAYS pick the closest "cadence" if you saw chats across weeks or months; only use "unknown" when history_access is false.
   - For "peak_time", only pick a time of day if you know my timezone or I mentioned late-night/morning habits; otherwise "unknown".
   - For "manners.swearing_detected", only set true if you saw real swearing/frustration. Mild or masked forms ("wtf", "f-bomb") are fine for "top_swear_word", or null if none.
   - Leave unseen eras ("q1", "q2", "q3_q4") as "" instead of writing "No data".

4. ZERO PERSONAL INFO & ZERO AI SLOP:
   - Strip real names, emails, phone numbers, exact addresses/cities, school/company names, and handles. Use [project], [school], [company], [city], [friend].
   - ZERO em dashes, ZERO en dashes, ZERO clichés ("chaotic neutral", "existential spiral", "zero filter", "unforgettable", "delve", "testament", "not just X, it's Y"). Keep every string tight and human.

5. OUTPUT FORMAT:
   - Return ONLY one valid JSON object inside a single \`\`\`json ... \`\`\` block. No intro text, no outro text, no trailing commas. Replace every pipe list with ONE exact enum value:

\`\`\`json
{
  "schema_version": "${SCHEMA_VERSION}",
  "year": ${CURRENT_YEAR},
  "meta": {
    "chatbot_id": "chatgpt | claude | gemini | other",
    "chatbot_name": "ChatGPT",
    "plan_tier": "free | paid | team_enterprise | unknown",
    "plan_note": "Plus, Pro, Google AI Pro, Free, or null",
    "model_note": "Primary model name or null",
    "history_access": true,
    "coverage": "full_year | most_of_year | recent_months | memory_only | almost_none",
    "earliest_month_seen": 1,
    "latest_month_seen": 12
  },
  "usage": {
    "recent_chats_seen": 16,
    "recent_window_days": 14,
    "avg_user_prompts_per_chat": 7,
    "cadence": "multiple_daily | daily | few_times_week | weekly | occasional | unknown",
    "session_depth": "quick_lookup | back_and_forth | deep_dive | marathon | unknown",
    "peak_time": "early_morning | morning | afternoon | evening | late_night | chaotic_2am | unknown",
    "monthly_intensity": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    "busiest_month": 10,
    "busiest_reason": "Short concrete reason (max 52 chars)"
  },
  "topics": {
    "top_topics": [
      { "name": "Topic (max 3 words)", "share_pct": 40 }
    ],
    "things_you_built_or_chased": [
      "Specific project, question, or obsession 1 (max 44 chars)",
      "Specific project, question, or obsession 2 (max 44 chars)",
      "Specific project, question, or obsession 3 (max 44 chars)",
      "Specific project, question, or obsession 4 (max 44 chars)"
    ],
    "weirdest_rabbit_hole": "One hyper-specific weird side quest (max 85 chars)",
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
    "pet_peeves": ["Specific thing that annoys me 1 (max 40 chars)", "Specific thing that annoys me 2 (max 40 chars)"],
    "talking_habits": [
      "Hyper-specific quirk about how I prompt you 1 (max 56 chars)",
      "Hyper-specific quirk about how I prompt you 2 (max 56 chars)",
      "Hyper-specific quirk about how I prompt you 3 (max 56 chars)"
    ],
    "politeness_score": 68,
    "says_please_thanks": "never | rare | sometimes | often | always | unknown",
    "apologized_to_ai": "never | rarely | sometimes | often | unknown",
    "pushed_back": "never | rarely | sometimes | often | unknown"
  },
  "classic_exchange": [
    { "who": "user", "text": "Short typical prompt I send (max 75 chars)" },
    { "who": "ai", "text": "My typical reply (max 75 chars)" },
    { "who": "user", "text": "How I push back or follow up (max 75 chars)" },
    { "who": "ai", "text": "How it ends (max 75 chars)" }
  ],
  "receipts": [
    {
      "tag": "favorite | funniest | smartest | desperate | late_night",
      "prompt": "Real scrubbed prompt from ${CURRENT_YEAR} (max 145 chars)",
      "reply": "Short dry friend-style reaction (max 60 chars)",
      "month": "Oct ${CURRENT_YEAR}"
    }
  ],
  "identity": {
    "persona": "Specific funny 2-3 word title (max 28 chars, NO generic Builder/Explorer)",
    "emoji": "single emoji",
    "roast": "One sharp deadpan friend-roast based on real habits (max 88 chars)",
    "dynamic": "2 to 3 words (e.g. Strict Code Reviewer)",
    "contrast": {
      "smartest": "Smartest thing I asked (max 40 chars)",
      "wildest": "Wildest thing I asked (max 40 chars)"
    },
    "awards": [
      { "title": "Specific award (max 24 chars)", "stat": "Short proof stat (max 28 chars)", "receipt": "1 tiny concrete detail (max 52 chars)" }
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
- "things_you_built_or_chased": 3 to 4 concrete items.
- "talking_habits": 3 specific habits.
- "classic_exchange": 4 short alternating turns (or [] if history_access is false).
- "receipts": 4 to 6 items with varied tags (or [] if memory_only / almost_none).
- "awards": exactly 3 specific awards.
- "pet_peeves": 2 items.`;

export const REPAIR_PROMPT = `Your previous JSON reply was incomplete or had a syntax error. Reply with ONLY the complete, strictly valid JSON object inside a single \`\`\`json ... \`\`\` block, with no commentary before or after and no trailing commas.`;
