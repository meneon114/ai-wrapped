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
        <div className="label" style={{ opacity: 0.7 }}>
          ABOUT &amp; PRIVACY · AI WRAPPED {CURRENT_YEAR}
        </div>
        <h1 className="display about-h1">How it works and how we keep it honest.</h1>

        <div className="about-blocks">
          <section className="about-card">
            <div className="label">01 · ONE UNIVERSAL PROMPT</div>
            <h2 className="display">Copy, paste, done.</h2>
            <p>
              You never log into your AI account here and never wait on email chat exports. Copy one prompt, paste it
              into ChatGPT, Claude, or Gemini, and paste the JSON reply back. The site detects your chatbot and builds
              a logo-inspired story automatically.
            </p>
          </section>

          <section className="about-card">
            <div className="label">02 · BELIEVABLE ESTIMATES</div>
            <h2 className="display">Anchored to real history.</h2>
            <p>
              Chatbots cannot run exact database counts across all 365 days, so we do not ask them to guess big totals.
              Instead, the prompt collects small observable facts (recent chat count, day span, user messages per chat,
              and earliest visible month) and our browser-side math calibrates realistic annual hours and prompt totals
              with clear ~ estimates.
            </p>
          </section>

          <section className="about-card accent-lime">
            <div className="label">03 · PRIVACY FIRST</div>
            <h2 className="display">Zero personal info.</h2>
            <p>
              The prompt instructs your AI to strip real names, emails, phone numbers, addresses, school or company
              names, and handles. Our parser runs a second local redaction pass before saving anything in your browser.
              Anonymous behavioral aggregates (chatbot choice, cadence, manners, and scrubbed highlights) may also
              contribute to the local Research Vault.
            </p>
          </section>
        </div>

        <div style={{ marginTop: 36, display: "flex", flexWrap: "wrap", gap: 12 }}>
          <a href="#/" className="btn big">
            Unwrap my {CURRENT_YEAR} <Arrow />
          </a>
        </div>
      </main>
    </div>
  );
}
