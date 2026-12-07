import { Logo } from "./Landing";
import { CURRENT_YEAR } from "./schema";
import { Arrow } from "./ui";

export function AboutPage() {
  return (
    <div className="page about-page">
      <div className="wrap nav">
        <Logo />
        <a href="#/" className="navcta label">
          <Arrow dir="left" size={14} /> Back
        </a>
      </div>

      <main className="wrap about-main">
        <h1 className="display about-h1">How it works and how your data stays private.</h1>

        <div className="about-blocks">
          <section className="about-card">
            <h2 className="display">No logins, no uploads.</h2>
            <p>
              Copy the prompt from the homepage, paste it into ChatGPT, Claude, or Gemini, and drop the JSON reply back
              in to build your {CURRENT_YEAR} story and share cards.
            </p>
          </section>

          <section className="about-card">
            <h2 className="display">Anchored to your real history.</h2>
            <p>
              Chatbots cannot query an exact message counter across all of {CURRENT_YEAR}. Instead, the prompt gathers
              real signals from your visible chats and estimates your annual totals locally in the browser.
            </p>
          </section>

          <section className="about-card accent-lime">
            <h2 className="display">Privacy first.</h2>
            <p>
              The prompt strips real names, emails, phone numbers, addresses, school or company names, and handles. A
              second local redaction pass runs in your browser before anything is saved.
            </p>
          </section>
        </div>

        <div style={{ marginTop: 36, display: "flex", flexWrap: "wrap", gap: 12 }}>
          <a href="#/" className="btn big">
            Unwrap {CURRENT_YEAR} <Arrow />
          </a>
        </div>
      </main>
    </div>
  );
}
