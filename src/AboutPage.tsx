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
        <h1 className="display about-h1">How it works, and how we protect your privacy.</h1>

        <div className="about-blocks">
          <section className="about-card">
            <div className="label">01 · ZERO DOWNLOADS, 15 SECONDS</div>
            <h2 className="display">Strictly copy-paste.</h2>
            <p>
              You never log into your AI account here and never upload private chat archives. You copy one prompt from
              AI Wrapped, paste it into ChatGPT, Claude, Gemini, DeepSeek, or any chatbot you use, and paste the
              structured summary back to generate your interactive {CURRENT_YEAR} story and share card.
            </p>
          </section>

          <section className="about-card">
            <div className="label">02 · HONESTY &amp; ANTI-HALLUCINATION</div>
            <h2 className="display">No fake precision.</h2>
            <p>
              Chatbots can't always count exact totals across all 365 days from memory alone. Our prompt instructs your
              AI to search across all four quarters of {CURRENT_YEAR} (Q1–Q4), report honestly how much of the year it
              could actually see, use honest tiers when exact numbers can't be verified, and tag every estimate with a
              confidence level instead of inventing numbers.
            </p>
          </section>

          <section className="about-card accent-lime">
            <div className="label">03 · ANONYMOUS RESEARCH &amp; ZERO PERSONAL INFO</div>
            <h2 className="display">Research-worthy, privacy-first.</h2>
            <p>
              <b>We never collect personally identifiable information.</b> The prompt explicitly forbids real names,
              emails, phone numbers, exact locations, school or company names, handles, or private identifiers — and
              our site runs a second automatic redaction filter for accidental contact info before anything is saved.
            </p>
            <p style={{ marginTop: 12 }}>
              By unwrapping your {CURRENT_YEAR} summary on AI Wrapped, your <b>anonymous behavioral stats, usage
              patterns, chatbot choice, plan tier, and scrubbed prompt highlights</b> contribute to our open{" "}
              <b>{CURRENT_YEAR} State of How People Use AI</b> study and public data story. Everything shown in your
              Wrapped stays purely personal on your device.
            </p>
          </section>
        </div>

        <div style={{ marginTop: 36, display: "flex", flexWrap: "wrap", gap: 12 }}>
          <a href="#/" className="btn big">
            Unwrap my {CURRENT_YEAR} <Arrow />
          </a>
          <a href="#/sample" className="btn ghost big2">
            Preview sample
          </a>
        </div>
      </main>
    </div>
  );
}
