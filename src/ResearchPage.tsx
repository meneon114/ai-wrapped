import { useMemo, useState } from "react";
import { Logo } from "./Landing";
import {
  clearResearchVault,
  downloadTextFile,
  exportVaultCsv,
  exportVaultJsonl,
  loadResearchVault,
} from "./research";
import {
  COLLABORATION_LABEL,
  CURRENT_YEAR,
  DEPENDENCY_LABEL,
  RETRIEVAL_LABEL,
  chatbotLabel,
  languageLabel,
  titleize,
  type SubmissionRecord,
} from "./schema";
import { STUDY_META, isResearchCollectionLive } from "./telemetry";
import { Arrow } from "./ui";

function tally(list: string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const x of list) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export function ResearchPage() {
  const [records, setRecords] = useState<SubmissionRecord[]>(() => loadResearchVault());

  const stats = useMemo(() => {
    const n = records.length;
    if (!n) return null;
    const bots = tally(records.map((r) => chatbotLabel(r.detected_chatbot, r.data.meta.chatbot_name)));
    const plans = tally(records.map((r) => titleize(r.plan_tier)));
    const coverage = tally(records.map((r) => titleize(r.data.meta.coverage)));
    const retrieval = tally(records.map((r) => RETRIEVAL_LABEL[r.data.meta.retrieval_method] || "Unknown"));
    const swears = tally(records.map((r) => titleize(r.data.manners.swearing_level)));
    const collab = tally(
      records.map(
        (r) =>
          COLLABORATION_LABEL[r.data.research.collaboration_mode] ||
          DEPENDENCY_LABEL[r.data.research.dependency_style] ||
          "Unknown",
      ),
    );
    const langs = tally(records.map((r) => languageLabel(r.data.research.primary_language)));
    const prompts = records.flatMap((r) => {
      const bot = chatbotLabel(r.detected_chatbot, r.data.meta.chatbot_name);
      if (r.data.repeated_prompts.length > 0) {
        return r.data.repeated_prompts.map((p) => ({ bot, label: p.frequency, text: p.prompt }));
      }
      return r.data.receipts.map((p) => ({ bot, label: p.label, text: p.prompt }));
    });
    return { n, bots, plans, coverage, retrieval, swears, collab, langs, prompts };
  }, [records]);

  return (
    <div className="page about-page">
      <div className="wrap nav">
        <Logo />
        <a href="#/" className="navcta label">
          <Arrow dir="left" size={14} /> Home
        </a>
      </div>

      <main className="wrap about-main">
        <h1 className="display about-h1">Local Research Vault (Schema v3.0)</h1>
        <p style={{ fontSize: 17, maxWidth: "46em", lineHeight: 1.5, margin: "12px 0 24px" }}>
          This view summarizes unwrapped runs saved strictly inside your own browser. Exports omit display names,
          synthetic UI estimates, and uncalibrated UI scores, and escape CSV spreadsheet formulas automatically.{" "}
          {isResearchCollectionLive()
            ? `Opt-in Cloudflare D1 research ingestion is active (ERC: ${STUDY_META.ercProtocol}).`
            : `Running in local-only preview mode (ERC: ${STUDY_META.ercProtocol}). No data leaves this browser until prospective ERC approval is published and users opt in.`}
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 32 }}>
          <button
            type="button"
            className="btn lime"
            disabled={!records.length}
            onClick={() =>
              downloadTextFile(
                `ai-wrapped-${CURRENT_YEAR}-v3-empirical.csv`,
                exportVaultCsv(records),
                "text/csv;charset=utf-8",
              )
            }
          >
            Download Empirical CSV <Arrow dir="down" size={16} />
          </button>
          <button
            type="button"
            className="btn"
            disabled={!records.length}
            onClick={() =>
              downloadTextFile(
                `ai-wrapped-${CURRENT_YEAR}-v3-deidentified.jsonl`,
                exportVaultJsonl(records),
                "application/x-ndjson;charset=utf-8",
              )
            }
          >
            Download De-Identified JSONL <Arrow dir="down" size={16} />
          </button>
          <a href="#/audit" className="btn ghost">
            Offline Export Audit (#/audit)
          </a>
          <a href="#/withdraw" className="btn ghost">
            Withdraw / Receipts
          </a>
          {records.length > 0 && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                clearResearchVault();
                setRecords([]);
              }}
            >
              Clear local vault
            </button>
          )}
        </div>

        {!stats ? (
          <div className="about-card">
            <h2 className="display">No unwrapped runs in this browser yet.</h2>
            <p>
              Go to the homepage, paste an AI reply, and unwrap it. Your local empirical record will appear right here
              ready to inspect or export to Schema v3.0 CSV/JSONL.
            </p>
          </div>
        ) : (
          <div className="rv-grid">
            <div className="about-card accent-lime">
              <div className="label">LOCAL UNWRAPS IN BROWSER</div>
              <div className="display num" style={{ fontSize: 64, marginTop: 8 }}>
                {stats.n}
              </div>
              <div className="label" style={{ marginTop: 10 }}>
                Schema v3.0 · NBER + Clio aligned · Display names stripped on export
              </div>
            </div>

            <div className="about-card">
              <div className="label">CHATBOTS &amp; PLANS</div>
              <ul className="rv-list">
                {stats.bots.map(([k, v]) => (
                  <li key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </li>
                ))}
              </ul>
              <div className="label" style={{ marginTop: 14 }}>
                FREE VS. PAID
              </div>
              <ul className="rv-list">
                {stats.plans.map(([k, v]) => (
                  <li key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </li>
                ))}
              </ul>
            </div>

            <div className="about-card">
              <div className="label">COLLABORATION MODE (CLIO)</div>
              <ul className="rv-list">
                {stats.collab.map(([k, v]) => (
                  <li key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </li>
                ))}
              </ul>
              <div className="label" style={{ marginTop: 14 }}>
                PRIMARY LANGUAGES
              </div>
              <ul className="rv-list">
                {stats.langs.map(([k, v]) => (
                  <li key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </li>
                ))}
              </ul>
            </div>

            <div className="about-card">
              <div className="label">RETRIEVAL METHOD &amp; COVERAGE</div>
              <ul className="rv-list">
                {stats.retrieval.map(([k, v]) => (
                  <li key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </li>
                ))}
              </ul>
              <div className="label" style={{ marginTop: 14 }}>
                SWEARING LEVELS
              </div>
              <ul className="rv-list">
                {stats.swears.map(([k, v]) => (
                  <li key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </li>
                ))}
              </ul>
            </div>

            {stats.prompts.length > 0 && (
              <div className="about-card" style={{ gridColumn: "1 / -1" }}>
                <div className="label">LOCAL SCRUBBED REPEATED PROMPTS ({stats.prompts.length})</div>
                <div className="rv-prompts">
                  {stats.prompts.slice(0, 12).map((p, i) => (
                    <div key={i} className="rv-prompt">
                      <div className="label" style={{ opacity: 0.7 }}>
                        {p.bot} · {p.label}
                      </div>
                      <p>{p.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
