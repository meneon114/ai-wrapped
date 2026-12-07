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
        <h1 className="display about-h1">How it works and how we protect your privacy.</h1>

        <div className="about-blocks">
          <section className="about-card">
            <div className="label">01 · COPY, PASTE, UNWRAP</div>
            <h2 className="display">No logins, no uploads.</h2>
            <p>
              Copy the prompt from the homepage, paste it into ChatGPT, Claude, or Gemini, and drop the JSON reply back
              in to build your {CURRENT_YEAR} story and share cards.
            </p>
          </section>

          <section className="about-card">
            <div className="label">02 · BELIEVABLE ESTIMATES</div>
            <h2 className="display">Anchored to your real history.</h2>
            <p>
              Because chatbots cannot run exact database counts over every message in {CURRENT_YEAR}, the prompt gathers
              observable signals from your visible history and calculates realistic annual estimates in your browser.
            </p>
          </section>

          <section className="about-card accent-lime">
            <div className="label">03 · ZERO PERSONAL INFO</div>
            <h2 className="display">Privacy first.</h2>
            <p>
              The prompt strips real names, emails, phone numbers, addresses, school or company names, and handles, and
              the parser runs a second automatic redaction pass locally before saving anything in your browser.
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
