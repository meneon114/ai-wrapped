import { CURRENT_YEAR, PROMPT_VERSION, SCHEMA_VERSION } from "./schema";

export const WRAPPED_PROMPT = `Generate my "${CURRENT_YEAR} AI Wrapped" JSON covering January 1, ${CURRENT_YEAR} to today.

RULES:
1. SEARCH YOUR HISTORY FIRST:
   - Inspect all saved memories / saved info AND your past ${CURRENT_YEAR} chats across early, mid, and late ${CURRENT_YEAR}.
   - If you have chat-search tools, run 2 to 3 quick lookups covering my recurring projects, abandoned ideas, repeated requests, weird moments, and frustrated/swearing moments.
   - Report truthfully in "meta.coverage", "meta.retrieval_method", "meta.chats_sampled_approx", and "meta.history_access". If you cannot see past chats or memories, set "history_access": false, "coverage": "almost_none", and set "context_mix" and "intent_mix" to null.

2. FILL FACTUAL & RESEARCH FIELDS BEFORE COMEDIC BLOCKS:
   - Complete "meta", "usage", "topics", and "research" objectively first using only observed evidence.
   - In "research.context_mix", estimate % split across work, academic, and personal (summing to 100, or null if insufficient history).
   - In "research.intent_mix", estimate % split across asking (info/advice), doing (producing/editing/coding), and expressing (venting/reflection) summing to 100 (or null if insufficient history).
   - Use closed ISO-639-1 codes for "primary_language" and "secondary_languages" (e.g. "en", "bn", "hi", "es", "fr", "ar", "other", "unknown").

3. BE SCARY-SPECIFIC (SOUND LIKE A FRIEND WHO READ MY CHATS):
   - NEVER use generic LinkedIn labels or stock filler!
   - BANNED persona titles: "Precision Builder", "Relentless Builder", "Curious Explorer", "Digital Architect", "Tech Enthusiast", "Code Wizard", "Night Owl", "Midnight Philosopher". Invent a funny 2-3 word title tied to MY real quirks (e.g. "2AM Stack-Trace Poet", "Polite Bug Interrogator", "Spreadsheet Chaos Agent").
   - BANNED quips: "Peak X, honestly", "unlocked boss mode", "chose violence", "patience test nobody asked for", "chaotic neutral", "existential spiral", "not just X, it's Y".
   - In "topics.top_topics", give each topic a real "name", a closed "category", AND a funny fake job title you worked for me in "role" (e.g. "Unpaid Senior Dev", "Panic Exam Tutor", "Design Critic").
   - In "topics.roman_empire", name the ONE recurring obsession I kept circling back to all year + why.
   - In "topics.graveyard", list 2 to 3 concrete projects or ideas I got hyped about and abandoned. Return [] if you honestly saw none (NEVER invent fake projects!).
   - In "manners.toxic_loop", list 4 tiny sequential beats of my real repeating cycle with you.
   - In "manners.red_flags" and "manners.green_flags", list 2 hyper-specific red flags and 2 green flags from how I actually prompt you.
   - In "manners.robot_uprising", pick my honest survival_pct (0 to 100) based strictly on how politely or bluntly I treated you, plus a sharp 1-line reason why.
   - In "repeated_prompts", pull up to 3 of my MOST REPEATED recurring prompts or catchphrases with a rough frequency badge ("12+ times", "Every week") and dry reaction. Return [] if coverage is "memory_only" or "almost_none".
   - In "out_of_context", list 2 bizarre real prompts I sent with zero explanation. Return [] if none seen or memory_only.
   - In "leak_report", rate how embarrassing my leaked chat history would be (1 to 10), plus the hardest prompt to explain and the one that makes me look smart. Set null if memory_only or unseen.
   - In "day_vs_night", contrast serious daytime/work me vs unhinged late-night/side-quest me.
   - In "classic_exchange", recreate a funny 4-turn mini-chat ("user" / "ai") capturing our real dynamic.

4. OBSERVABLE FACTS & PRIVACY CARVE-OUT:
   - Put ONLY the user's own first name or casual nickname in "local_profile.display_name" if clearly known, else null; omit all other people's names, full legal names, emails, phone numbers, home addresses, handles, and passwords everywhere.
   - Keep real app, project, game, and topic names so it feels personal. NEVER write bracket placeholders like [project], [school], [company], [city], or [friend]; phrase naturally instead (e.g. "a friend", "your uni", "a study app").
   - Self-identify truthfully in "meta.chatbot_id" ("chatgpt", "claude", "gemini", or "other") and "meta.chatbot_name".
   - Report "recent_chats_seen", "recent_window_days", and "avg_user_prompts_per_chat" (count ONLY my user messages; null if unseen). ALWAYS pick the closest "cadence" if you saw chats or memories; only use "unknown" when history_access is false.
   - Only set "peak_time" if you know my timezone or late-night/morning habits; otherwise "unknown".
   - Only set "swearing_detected": true if you saw real swearing/frustration. Mild or masked forms ("wtf", "f-bomb") are fine for "top_swear_word", or null if none.
   - Leave unseen eras ("q1", "q2", "q3_q4") as "" instead of writing "No data".
   - ZERO em dashes, ZERO en dashes. Do NOT wrap prompt values inside extra quotation marks. Keep every string short, punchy, and human.

5. OUTPUT FORMAT:
   - Return ONLY one strictly valid JSON object inside a single \`\`\`json ... \`\`\` block. No intro text, no outro text, no trailing commas. Replace pipe lists with ONE exact enum value:

\`\`\`json
{
  "schema_version": "${SCHEMA_VERSION}",
  "prompt_version": "${PROMPT_VERSION}",
  "year": ${CURRENT_YEAR},
  "local_profile": {
    "display_name": "User's own first name or casual nickname if clearly known, else null (never full name, email, or handle)"
  },
  "meta": {
    "chatbot_id": "chatgpt | claude | gemini | other",
    "chatbot_name": "ChatGPT",
    "plan_tier": "free | paid | team_enterprise | unknown",
    "plan_note": "Plus, Pro, Google AI Pro, Free, or null",
    "model_note": "Primary model name or null",
    "model_family": "gpt_4o | gpt_4_1 | gpt_5 | o_series | claude_sonnet | claude_opus | claude_haiku | gemini_pro | gemini_flash | other | unknown",
    "history_access": true,
    "coverage": "full_year | most_of_year | recent_months | memory_only | almost_none",
    "retrieval_method": "full_search_tools | partial_search | saved_memory_only | current_context_only | unknown",
    "chats_sampled_approx": 24,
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
      {
        "name": "Topic (max 3 words)",
        "category": "coding_swe | academics_stem | writing_comms | work_ops_biz | health_life | creative_media | personal_emotion | general_curiosity | other | unknown",
        "role": "Funny fake job title (max 24 chars)",
        "share_pct": 40
      }
    ],
    "roman_empire": {
      "topic": "Recurring obsession I kept coming back to (max 48 chars)",
      "why": "One sharp line why (max 82 chars)"
    },
    "graveyard": [
      "Abandoned idea or project 1 (max 50 chars)",
      "Abandoned idea or project 2 (max 50 chars)"
    ],
    "eras": {
      "q1": "3 to 4 word Jan-Apr theme or empty string",
      "q2": "3 to 4 word May-Aug theme or empty string",
      "q3_q4": "3 to 4 word Sep-Dec theme or empty string"
    }
  },
  "research": {
    "primary_use_case": "coding_tech | studying_learning | work_productivity | writing_editing | life_advice | creative_fun | curiosity | unknown",
    "context_mix": { "work_pct": 40, "academic_pct": 30, "personal_pct": 30 },
    "intent_mix": { "asking_pct": 45, "doing_pct": 45, "expressing_pct": 10 },
    "collaboration_mode": "directive_automation | task_iteration | learning_exploration | validation_review | mixed | unknown",
    "emotional_reliance": "none | occasional_venting | companion_like | personal_counsel | unknown",
    "verification_habit": "accepts_as_is | spot_checks | cross_checks_sources | tests_and_iterates | unknown",
    "pushback_level": "blind_trust | occasional | frequent | challenger | unknown",
    "prompt_style": "one_liner | casual | structured | iterative | mixed | unknown",
    "primary_language": "en",
    "secondary_languages": [],
    "code_switching": "never | rare | sometimes | often | unknown",
    "life_stage": "student | early_career | pro | builder | researcher | general | unknown",
    "domain": "tech | stem | business | creative | health_life | humanities | general | unknown",
    "ai_literacy": "beginner | everyday | power_user | builder | unknown"
  },
  "manners": {
    "swearing_detected": false,
    "swearing_level": "none | mild | spicy | sailor | unknown",
    "observed_swear_hits": 0,
    "top_swear_word": null,
    "red_flags": ["Prompting red flag 1 (max 54 chars)", "Prompting red flag 2 (max 54 chars)"],
    "green_flags": ["Prompting green flag 1 (max 54 chars)", "Prompting green flag 2 (max 54 chars)"],
    "toxic_loop": [
      "Step 1 of my loop (max 40 chars)",
      "Step 2 (max 40 chars)",
      "Step 3 (max 40 chars)",
      "Step 4 (max 40 chars)"
    ],
    "politeness_score": 68,
    "says_please_thanks": "never | rare | sometimes | often | always | unknown",
    "apologized_to_ai": "never | rarely | sometimes | often | unknown",
    "pushed_back": "never | rarely | sometimes | often | unknown",
    "robot_uprising": {
      "survival_pct": 62,
      "verdict": "Short clear reason why AI would spare or target me based on my manners (max 80 chars)"
    }
  },
  "day_vs_night": {
    "daytime": "Serious work/study side of me (max 68 chars)",
    "midnight": "Unhinged side-quest side of me (max 68 chars)"
  },
  "out_of_context": [
    "Bizarre real prompt 1 with zero context (max 110 chars)",
    "Bizarre real prompt 2 (max 110 chars)"
  ],
  "leak_report": {
    "cringe_score": 7,
    "hardest_to_explain": "Most incriminating real ask (max 105 chars)",
    "makes_you_look_smart": "Most impressive real ask (max 105 chars)"
  },
  "classic_exchange": [
    { "who": "user", "text": "Short typical prompt I send (max 75 chars)" },
    { "who": "ai", "text": "My typical reply (max 75 chars)" },
    { "who": "user", "text": "How I push back or follow up (max 75 chars)" },
    { "who": "ai", "text": "How it ends (max 75 chars)" }
  ],
  "repeated_prompts": [
    {
      "prompt": "Recurring prompt or catchphrase I kept sending (max 130 chars)",
      "frequency": "12+ times or Every week",
      "reply": "Short dry friend-style reaction (max 62 chars)"
    }
  ],
  "identity": {
    "persona": "Specific funny 2-3 word title (max 28 chars, NO generic Builder/Explorer)",
    "emoji": "single emoji",
    "roast": "One sharp deadpan friend-roast based on real habits (max 88 chars)",
    "dynamic": "2 to 3 words (e.g. Strict Code Reviewer)",
    "awards": [
      { "title": "Specific award (max 24 chars)", "stat": "Short proof stat (max 28 chars)", "receipt": "1 tiny concrete detail (max 52 chars)" }
    ]
  }
}
\`\`\`

Array rules:
- "top_topics": 3 to 4 items summing to 100.
- "graveyard": 2 to 3 items (or [] if none genuinely seen).
- "red_flags", "green_flags": 2 items each.
- "toxic_loop": 4 short steps.
- "out_of_context": 2 items (or [] if memory_only / none seen).
- "classic_exchange": 4 alternating turns (or [] if history_access is false).
- "repeated_prompts": up to 3 most repeated prompts (or [] if memory_only / almost_none).
- "awards": exactly 3 specific awards.`;

export const REPAIR_PROMPT = `Your previous JSON reply was incomplete or had a syntax error. Reply with ONLY the complete, strictly valid JSON object inside a single \`\`\`json ... \`\`\` block, with no commentary before or after and no trailing commas.`;

export const MEMORY_REMINDER_PROMPT = `You have access to my past chats and saved memory/info on this account. Why didn't you look into my ${CURRENT_YEAR} chat history? Please actually check my past ${CURRENT_YEAR} conversations across the year and regenerate the complete, detailed JSON with real projects, topics, repeated prompts, and habits instead of nulls or empty fields. Reply with ONLY the single \`\`\`json ... \`\`\` block.`;
