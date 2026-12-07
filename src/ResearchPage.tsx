import { useMemo, useState } from "react";
import { calibrateWrapped } from "./calibrate";
import { Logo } from "./Landing";
import {
  clearResearchVault,
  downloadTextFile,
  exportVaultCsv,
  exportVaultJsonl,
  isRemoteCollectorConfigured,
  loadResearchVault,
} from "./research";
import {
  CURRENT_YEAR,
  DEPENDENCY_LABEL,
  chatbotLabel,
  titleize,
  type SubmissionRecord,
} from "./schema";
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
    const calibrated = records.map((r) => calibrateWrapped(r.data, r.submitted_at));
    const bots = tally(records.map((r) => chatbotLabel(r.detected_chatbot, r.data.meta.chatbot_name)));
    const plans = tally(records.map((r) => titleize(r.plan_tier)));
    const coverage = tally(records.map((r) => titleize(r.data.meta.coverage)));
    const swears = tally(records.map((r) => titleize(r.data.manners.swearing_level)));
    const dep = tally(
      records.map((r) => DEPENDENCY_LABEL[r.data.research.dependency_style] || "Unknown"),
    );
    const politenessVals = records
      .map((r) => r.data.manners.politeness_score)
      .filter((v): v is number => v !== null);
    const avgPoliteness = politenessVals.length
      ? Math.round(politenessVals.reduce((a, b) => a + b, 0) / politenessVals.length)
      : null;
    const hoursVals = calibrated.map((c) => c.estHours).filter((v): v is number => v !== null);
    const avgHours = hoursVals.length
      ? Math.round(hoursVals.reduce((a, b) => a + b, 0) / hoursVals.length)
      : null;
    const prompts = records.flatMap((r) => {
      const bot = chatbotLabel(r.detected_chatbot, r.data.meta.chatbot_name);
      if (r.data.repeated_prompts.length > 0) {
        return r.data.repeated_prompts.map((p) => ({ bot, label: p.frequency, text: p.prompt }));
      }
      return r.data.receipts.map((p) => ({ bot, label: p.label, text: p.prompt }));
    });
    return { n, bots, plans, coverage, swears, dep, avgPoliteness, avgHours, prompts };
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
        <div className="label" style={{ opacity: 0.7 }}>
          RESEARCH VAULT · ANONYMOUS DATASET ({CURRENT_YEAR})
        </div>
        <h1 className="display about-h1">Collected Research Data</h1>
        <p style={{ fontSize: 17, maxWidth: "44em", lineHeight: 1.5, margin: "12px 0 24px" }}>
          Every unwrapped submission (excluding empty-history replies) is logged anonymously here with calibrated stats
          and behavioral signals.{" "}
          {isRemoteCollectorConfigured()
            ? "Live remote collector endpoint is active."
            : "Running in local vault mode. Connect collector/google-sheets-script.js when you publish online."}
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 32 }}>
          <button
            type="button"
            className="btn lime"
            disabled={!records.length}
            onClick={() =>
              downloadTextFile(`ai-wrapped-${CURRENT_YEAR}-research.csv`, exportVaultCsv(records), "text/csv;charset=utf-8")
            }
          >
            Download CSV (Excel / Sheets) <Arrow dir="down" size={16} />
          </button>
          <button
            type="button"
            className="btn"
            disabled={!records.length}
            onClick={() =>
              downloadTextFile(
                `ai-wrapped-${CURRENT_YEAR}-research.jsonl`,
                exportVaultJsonl(records),
                "application/x-ndjson;charset=utf-8",
              )
            }
          >
            Download JSONL (Full Schema) <Arrow dir="down" size={16} />
          </button>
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
            <div className="label">NO SUBMISSIONS IN THIS BROWSER YET</div>
            <h2 className="display">Ready to collect.</h2>
            <p>
              Go to the homepage, paste an AI reply, and unwrap it. It will appear right here ready to export to CSV or
              JSONL.
            </p>
          </div>
        ) : (
          <div className="rv-grid">
            <div className="about-card accent-lime">
              <div className="label">TOTAL SUBMISSIONS</div>
              <div className="display" style={{ fontSize: 64, marginTop: 8 }}>
                {stats.n}
              </div>
              <div className="label" style={{ marginTop: 10 }}>
                Avg est. hours: {stats.avgHours !== null ? `~${stats.avgHours}h` : "N/A"} · Avg politeness:{" "}
                {stats.avgPoliteness !== null ? `${stats.avgPoliteness}/100` : "N/A"}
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
              <div className="label">SWEARING LEVELS</div>
              <ul className="rv-list">
                {stats.swears.map(([k, v]) => (
                  <li key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </li>
                ))}
              </ul>
            </div>

            <div className="about-card">
              <div className="label">COLLABORATION STYLE</div>
              <ul className="rv-list">
                {stats.dep.map(([k, v]) => (
                  <li key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </li>
                ))}
              </ul>
              <div className="label" style={{ marginTop: 14 }}>
                DATA COVERAGE
              </div>
              <ul className="rv-list">
                {stats.coverage.map(([k, v]) => (
                  <li key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </li>
                ))}
              </ul>
            </div>

            {stats.prompts.length > 0 && (
              <div className="about-card" style={{ gridColumn: "1 / -1" }}>
                <div className="label">SCRUBBED PROMPT RECEIPTS ({stats.prompts.length})</div>
                <div className="rv-prompts">
                  {stats.prompts.slice(0, 12).map((p, i) => (
                    <div key={i} className="rv-prompt">
                      <div className="label" style={{ opacity: 0.7 }}>
                        {p.bot} · {p.label}
                      </div>
                      <p>"{p.text}"</p>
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
