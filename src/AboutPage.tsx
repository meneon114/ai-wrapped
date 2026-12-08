import { useEffect, useState } from "react";
import { Logo } from "./Landing";
import { CURRENT_YEAR } from "./schema";
import { RECEIPTS_CHANGED_EVENT, STUDY_META, loadReceipts } from "./telemetry";
import { Arrow } from "./ui";

export function AboutPage() {
  const [hasReceipts, setHasReceipts] = useState(() => loadReceipts().length > 0);

  useEffect(() => {
    const sync = () => setHasReceipts(loadReceipts().length > 0);
    window.addEventListener(RECEIPTS_CHANGED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(RECEIPTS_CHANGED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return (
    <div className="page about-page">
      <div className="wrap nav">
        <Logo />
        <a href="#/" className="navcta label">
          <Arrow dir="left" size={14} /> Back
        </a>
      </div>

      <main className="wrap about-main">
        <h1 className="display about-h1">How it works and how your data stays yours.</h1>

        <div className="about-blocks">
          <section className="about-card">
            <h2 className="display">100% local by default.</h2>
            <p>
              Copy the prompt from the homepage, paste it into ChatGPT, Claude, or Gemini, and drop the JSON reply back
              in to build your {CURRENT_YEAR} story and 1080px share cards. Generating and downloading your Wrapped never
              requires an account, login, or data upload.
            </p>
          </section>

          <section className="about-card">
            <h2 className="display">Honest about estimates vs. exact logs.</h2>
            <p>
              Chatbots cannot query an exact message counter across all of {CURRENT_YEAR}. Your interactive story uses
              local calibration to estimate annual hours and monthly pacing for fun visual storytelling. Those visual
              estimates stay strictly in your browser and are never mixed into empirical research statistics.
            </p>
          </section>

          <section className="about-card accent-lime">
            <h2 className="display">Voluntary, transparent independent research.</h2>
            <p>
              When you save your card, you can tap <b>Download &amp; help research*</b> to contribute strictly
              de-identified behavioral statistics to an independent research paper on how people use AI (
              <b>{STUDY_META.ethicsBasis}</b>), or tap <b>Download only</b> with zero upload. Your display name,
              roasts, chat quotes, and leak report are physically stripped before anything is sent. Our local sanitizer
              redacts emails, handles, API keys, query URLs, phone numbers, and ID digits, and if you also opt into
              sharing topic labels or repeated prompt patterns, you review and edit every line before sending.
            </p>
          </section>

          <section className="about-card">
            <h2 className="display">EU storage, zero AI training, instant deletion.</h2>
            <p>
              Consented research records are stored in European Union Cloudflare D1 strictly for non-commercial academic
              research (never for AI model training). Every donation gives you a downloadable receipt code so you can
              erase your record anytime before <b>{STUDY_META.withdrawalCutoff}</b> at{" "}
              <a href="#/withdraw">#/withdraw</a>.
            </p>
          </section>
        </div>

        <div style={{ marginTop: 36, display: "flex", flexWrap: "wrap", gap: 12 }}>
          <a href="#/" className="btn big">
            Unwrap {CURRENT_YEAR} <Arrow />
          </a>
          <a href="#/terms" className="btn ghost">
            Terms &amp; Privacy (EN / বাংলা)
          </a>
          {hasReceipts && (
            <a href="#/withdraw" className="btn ghost">
              Withdraw data
            </a>
          )}
        </div>
      </main>
    </div>
  );
}
