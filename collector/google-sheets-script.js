/**
 * Free Google Sheets Collector for AI Wrapped 2026 Research Data
 *
 * 1. Create a new Google Sheet.
 * 2. Open Extensions -> Apps Script, paste this entire file, and save.
 * 3. Click Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone -> Deploy.
 * 4. Copy the Web App URL and set it as PUBLIC_COLLECT_URL when building/deploying AI Wrapped.
 *
 * Supports v2.2, v2.1, v2.0, and legacy v1.2 fallback fields.
 */
function doPost(e) {
  try {
    var record = JSON.parse(e.postData.contents);
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var d = record.data || {};
    var cal = record.calibrated || {};
    var m = d.meta || {};
    var u = d.usage || d.volume || {};
    var t = d.topics || {};
    var mn = d.manners || d.etiquette_and_conflict || {};
    var id = d.identity || d.wrapped_identity || {};
    var r = d.research || d.research_deep_signals || {};

    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        "id",
        "submitted_at",
        "detected_chatbot",
        "chatbot_name",
        "plan_tier",
        "plan_note",
        "model_note",
        "coverage",
        "history_access",
        "cadence",
        "session_depth",
        "peak_time",
        "busiest_month",
        "est_hours",
        "est_prompts",
        "est_chats",
        "est_active_days",
        "est_swears",
        "top_topic_1",
        "swearing_level",
        "politeness_score",
        "apologized_to_ai",
        "pushed_back",
        "persona",
        "dynamic",
        "primary_use_case",
        "dependency_style",
        "pushback_level",
        "prompt_style",
        "primary_language",
        "code_switching",
        "life_stage",
        "domain",
        "ai_literacy",
        "raw_anonymous_json"
      ]);
    }

    var topTopic = t.top_topics && t.top_topics.length ? t.top_topics[0].name : "";

    sheet.appendRow([
      record.id || "",
      record.submitted_at || new Date().toISOString(),
      record.detected_chatbot || record.selected_chatbot || m.chatbot_id || m.chatbot_self_id || "",
      m.chatbot_name || m.chatbot_name_raw || "",
      record.plan_tier || m.plan_tier || "",
      m.plan_note || "",
      m.model_note || "",
      m.coverage || "",
      m.history_access,
      cal.effectiveCadence || u.cadence || "",
      u.session_depth || u.avg_session_depth || "",
      u.peak_time || u.peak_time_of_day || "",
      u.busiest_month || "",
      cal.estHours !== undefined && cal.estHours !== null ? cal.estHours : "",
      cal.estPrompts !== undefined && cal.estPrompts !== null ? cal.estPrompts : "",
      cal.estChats !== undefined && cal.estChats !== null ? cal.estChats : "",
      cal.estActiveDays !== undefined && cal.estActiveDays !== null ? cal.estActiveDays : "",
      cal.estSwears !== undefined && cal.estSwears !== null ? cal.estSwears : "",
      topTopic,
      mn.swearing_level || mn.swearing_tier || "",
      mn.politeness_score !== undefined && mn.politeness_score !== null ? mn.politeness_score : "",
      mn.apologized_to_ai || "",
      mn.pushed_back || mn.argued_or_corrected || "",
      id.persona || id.archetype_title || "",
      id.dynamic || "",
      r.primary_use_case || "",
      r.dependency_style || r.dependency_vs_collaboration || "",
      r.pushback_level || r.critical_pushback_level || "",
      r.prompt_style || "",
      r.primary_language || (r.multilingual_use ? r.multilingual_use.primary_language : ""),
      r.code_switching || (r.multilingual_use ? r.multilingual_use.code_switching : ""),
      r.life_stage || r.broad_life_stage_inferred || "",
      r.domain || r.broad_domain_inferred || "",
      r.ai_literacy || r.ai_literacy_tier || "",
      JSON.stringify(record)
    ]);

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(
      ContentService.MimeType.JSON
    );
  }
}
