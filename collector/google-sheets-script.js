/**
 * Free Google Sheets Collector for AI Wrapped 2026 Research Data
 *
 * 1. Create a new Google Sheet.
 * 2. Open Extensions -> Apps Script, paste this entire file, and save.
 * 3. Click Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone -> Deploy.
 * 4. Copy the Web App URL and set it as PUBLIC_COLLECT_URL when building/deploying AI Wrapped.
 *
 * Every anonymous Wrapped submission will automatically append as a new row with zero personal info.
 */
function doPost(e) {
  try {
    var record = JSON.parse(e.postData.contents);
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var d = record.data || {};
    var m = d.meta || {};
    var v = d.volume || {};
    var t = d.topics || {};
    var mix = t.use_case_mix || {};
    var eq = d.etiquette_and_conflict || {};
    var em = d.emotional_and_relationship || {};
    var id = d.wrapped_identity || {};
    var r = d.research_deep_signals || {};

    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        "id",
        "submitted_at",
        "selected_chatbot",
        "chatbot_self_id",
        "plan_tier",
        "plan_note",
        "model_note",
        "primary_platform",
        "memory_enabled",
        "custom_instructions_detected",
        "coverage",
        "history_access",
        "chats_tier",
        "chats_estimate",
        "chats_confidence",
        "active_days_tier",
        "cadence",
        "peak_time_of_day",
        "busiest_month",
        "mix_coding",
        "mix_studying",
        "mix_work",
        "mix_writing",
        "mix_life_venting",
        "mix_creative",
        "mix_curiosity",
        "swearing_tier",
        "swear_estimate",
        "politeness_score",
        "apologized_to_ai",
        "relationship_role",
        "anthropomorphism_score",
        "dependency_vs_collaboration",
        "critical_pushback_level",
        "prompt_style",
        "primary_language",
        "code_switching",
        "broad_life_stage",
        "broad_domain",
        "ai_literacy",
        "archetype_title",
        "raw_anonymous_json"
      ]);
    }

    sheet.appendRow([
      record.id || "",
      record.submitted_at || new Date().toISOString(),
      record.selected_chatbot || "",
      m.chatbot_self_id || "",
      record.plan_tier || "",
      m.plan_note || "",
      m.model_note || "",
      m.primary_platform || "",
      m.memory_enabled,
      m.custom_instructions_detected,
      m.coverage || "",
      m.history_access,
      v.chats_tier || "",
      v.chats_estimate ? v.chats_estimate.value : "",
      v.chats_estimate ? v.chats_estimate.confidence : "",
      v.active_days_tier || "",
      v.cadence || "",
      v.peak_time_of_day || "",
      v.busiest_month || "",
      mix.coding_tech || 0,
      mix.studying_learning || 0,
      mix.work_productivity || 0,
      mix.writing_editing || 0,
      mix.life_advice_venting || 0,
      mix.creative_fun || 0,
      mix.random_curiosity || 0,
      eq.swearing_tier || "",
      eq.swear_count_estimate ? eq.swear_count_estimate.value : "",
      eq.politeness_score !== undefined ? eq.politeness_score : "",
      eq.apologized_to_ai || "",
      em.relationship_role || "",
      em.anthropomorphism_score !== undefined ? em.anthropomorphism_score : "",
      r.dependency_vs_collaboration || "",
      r.critical_pushback_level || "",
      r.prompt_style || "",
      r.multilingual_use ? r.multilingual_use.primary_language : "",
      r.multilingual_use ? r.multilingual_use.code_switching : "",
      r.broad_life_stage_inferred || "",
      r.broad_domain_inferred || "",
      r.ai_literacy_tier || "",
      id.archetype_title || "",
      JSON.stringify(record)
    ]);

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(
      ContentService.MimeType.JSON
    );
  }
}
