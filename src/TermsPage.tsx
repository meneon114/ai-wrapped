import { useEffect, useState } from "react";
import { Logo } from "./Landing";
import { CURRENT_YEAR, type SubmissionRecord } from "./schema";
import { RECEIPTS_CHANGED_EVENT, STUDY_META, buildDonationPayload, loadReceipts } from "./telemetry";
import { Arrow } from "./ui";

export function TermsPage({ sub }: { sub?: SubmissionRecord | null }) {
  const [lang, setLang] = useState<"en" | "bn">("en");
  const [showJson, setShowJson] = useState(false);
  const [previewJson, setPreviewJson] = useState("");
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

  useEffect(() => {
    if (!showJson || !sub) return;
    let cancelled = false;
    void buildDonationPayload({
      data: sub.data,
      consentTier: 1,
      linkMultiAi: false,
      withdrawalTokenHash: "<sha256-of-your-local-delete-code>",
      editTokenHash: "<sha256-of-7-day-edit-token>",
    }).then((payload) => {
      if (!cancelled) setPreviewJson(JSON.stringify(payload, null, 2));
    });
    return () => {
      cancelled = true;
    };
  }, [showJson, sub]);

  return (
    <div className="page about-page">
      <div className="wrap nav">
        <Logo />
        <a href="#/" className="navcta label">
          <Arrow dir="left" size={14} /> Home
        </a>
      </div>

      <main className="wrap about-main">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 14 }}>
          <h1 className="display about-h1" style={{ marginBottom: 8 }}>
            {lang === "en" ? "Terms, Privacy & Research Consent" : "শর্তাবলী, গোপনীয়তা ও গবেষণা সম্মতি"}
          </h1>
          <div className="seg" role="tablist" aria-label="Language" style={{ marginBottom: 12 }}>
            <button type="button" role="tab" aria-selected={lang === "en"} className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>
              English
            </button>
            <button type="button" role="tab" aria-selected={lang === "bn"} className={lang === "bn" ? "on" : ""} onClick={() => setLang("bn")}>
              বাংলা
            </button>
          </div>
        </div>

        {lang === "en" ? (
          <div className="about-blocks" style={{ marginTop: 20 }}>
            <section className="about-card accent-lime">
              <h2 className="display">1. Using AI Wrapped {CURRENT_YEAR} is 100% Free &amp; Local</h2>
              <p>
                You do NOT need to accept research data collection to generate, view, customize, or download your AI
                Wrapped {CURRENT_YEAR} story or PNG cards. Your optional display name (<code>local_profile.display_name</code>)
                and personal roasts, leak reports, and chat quotes stay strictly inside your browser.
              </p>
            </section>

            <section className="about-card">
              <h2 className="display">2. Data Controller &amp; Independent Ethics Standards</h2>
              <p>
                <b>Researcher (Data Controller):</b> {STUDY_META.piName}
                <br />
                <b>Contact &amp; Privacy Requests:</b> {STUDY_META.contactEmail}
                <br />
                <b>Ethics Framework:</b> {STUDY_META.ethicsBasis}
                <br />
                This is an independent, minimal-risk computing research project conducted without institutional IRB
                affiliation, adhering strictly to the <b>Belmont Report</b>, <b>Menlo Report</b>, ACM's Policy on
                Research Involving Human Participants, GDPR, and Bangladesh PDPA 2026.
              </p>
            </section>

            <section className="about-card">
              <h2 className="display">3. Voluntary Research Donation (Adult Participants Only)</h2>
              <p>
                If you explicitly tap <b>Download &amp; help research</b> when saving your card,
                you confirm you are at least <b>18 years old</b>. We collect ONLY:
                <br />• <b>Tier 1 Structured Stats:</b> Chatbot platform, plan tier, model family, usage cadence, NBER
                context/intent splits, Clio collaboration mode, ISO language codes, coarse device class (mobile/tablet/desktop),
                country code (derived ephemerally from Cloudflare edge headers; raw IP is never stored), and coarse local time
                bucket.
                <br />• <b>Zero Personal Content:</b> Your display name, roasts, prompt quotes, leak report, and chat archive
                stay strictly in your browser and are never transmitted.
              </p>
            </section>

            <section className="about-card">
              <h2 className="display">4. Cross-Border Hosting, Retention &amp; No AI Training</h2>
              <p>
                In compliance with <b>GDPR Chapter V</b> and the <b>Bangladesh Personal Data Protection Act 2026 (Act No. 63)</b>,
                consented records are hosted in <b>European Union Cloudflare D1</b> under Cloudflare's Data Processing
                Addendum solely for non-commercial academic research. <b>Your data will NEVER be sold or used to train AI/LLM models.</b>
                <br />• <b>Tier 2 Text Purge:</b> Hard-deleted from D1 within <b>30 days</b> of study close; raw un-aggregated
                strings destroyed within <b>12 months</b> after paper publication.
                <br />• <b>Working DB Purge &amp; Open Science:</b> Working D1 tables are purged within <b>12 months</b> after
                publication. Only a strictly anonymized <code>k &gt;= 5</code> Parquet dataset (with exact dates, device
                info, and rare combinations coarsened/removed) is shared on OSF for academic reproducibility.
              </p>
            </section>

            <section className="about-card">
              <h2 className="display">5. Zero-Tracking Analytics &amp; Rate Limiting (GDPR Art. 6(1)(f))</h2>
              <p>
                We do NOT use Google Analytics, third-party ad trackers, exact device model fingerprinting, or browser GPS.
                Pre-consent interactive milestone counters use strictly in-memory JavaScript deduplication (zero cookies,
                zero <code>sessionStorage</code>, zero <code>localStorage</code>). For abuse prevention (Legitimate
                Interest under GDPR Art. 6(1)(f)), incoming API requests temporarily hash the caller IP in Worker RAM with
                a daily rotating salt and immediately discard the raw IP (Worker IP logging disabled).
              </p>
            </section>

            <section className="about-card">
              <h2 className="display">6. Your Right to Withdraw Anytime (GDPR Art. 7(3) &amp; Art. 11(2))</h2>
              <p>
                Every donation issues a private random withdrawal receipt code. You can delete your record immediately with
                the instant Undo button or anytime before the dataset freeze cutoff (<b>{STUDY_META.withdrawalCutoff}</b>)
                at <a href="#/withdraw">#/withdraw</a>. Because we store zero email addresses or names, lost withdrawal
                codes cannot be recovered (GDPR Art. 11(2)).
              </p>
            </section>
          </div>
        ) : (
          <div className="about-blocks" style={{ marginTop: 20 }}>
            <section className="about-card accent-lime">
              <h2 className="display">১. AI Wrapped {CURRENT_YEAR} সম্পূর্ণ ফ্রি এবং লোকাল</h2>
              <p>
                আপনার AI Wrapped তৈরি, দেখা বা PNG কার্ড ডাউনলোড করতে কোনো গবেষণা ডেটা দেওয়া বাধ্যতামূলক নয়। আপনার নাম
                (<code>display_name</code>), রোস্ট, লিক রিপোর্ট এবং ব্যক্তিগত চ্যাট কোট শুধুমাত্র আপনার ব্রাউজারেই থাকে।
              </p>
            </section>

            <section className="about-card">
              <h2 className="display">২. ডেটা কন্ট্রোলার ও স্বাধীন নৈতিক মানদণ্ড</h2>
              <p>
                <b>গবেষক (ডেটা কন্ট্রোলার):</b> {STUDY_META.piName}
                <br />
                <b>যোগাযোগ ও গোপনীয়তা অনুরোধ:</b> {STUDY_META.contactEmail}
                <br />
                <b>নৈতিক মানদণ্ড:</b> স্বাধীন ন্যূনতম-ঝুঁকি গবেষণা (<b>Belmont Report</b> ও <b>Menlo Report</b> অনুসরণ
                করে; কোনো বিশ্ববিদ্যালয়ের IRB অনুমোদনের অধীনে নয়, বরং সম্পূর্ণ স্বেচ্ছায় প্রাপ্তবয়স্ক সম্মতি ও জিরো-PII নীতিতে
                পরিচালিত)।
              </p>
            </section>

            <section className="about-card">
              <h2 className="display">৩. স্বেচ্ছায় গবেষণা দান (প্রাপ্তবয়স্ক অংশগ্রহণকারীদের জন্য)</h2>
              <p>
                কার্ড ডাউনলোডের সময় আপনি নিজ ইচ্ছায় গবেষণা অপশনটি বেছে নিলে নিশ্চিত করছেন যে আপনার
                বয়স <b>১৮ বছর বা তার বেশি</b>। শুধুমাত্র নামবিহীন ও পরিসংখ্যানগত ব্যবহারের তথ্য (চ্যাটবট, ফ্রি/পেইড প্ল্যান,
                কাজের ধরন, ভাষা, সাধারণ ডিভাইস ক্যাটাগরি এবং দেশের কোড) সংরক্ষিত হবে। আপনার নাম, ইমেইল, ফোন নম্বর বা
                ব্যক্তিগত চ্যাট কোট পাঠানো হয় না।
              </p>
            </section>

            <section className="about-card">
              <h2 className="display">৪. EU ডেটা হোস্টিং, সংরক্ষণ সময়কাল ও AI ট্রেনিং নিষেধাজ্ঞা</h2>
              <p>
                <b>বাংলাদেশ ব্যক্তিগত উপাত্ত সুরক্ষা আইন ২০২৬ (Act No. 63)</b> এবং <b>GDPR Chapter V</b> অনুযায়ী স্বেচ্ছায়
                প্রদত্ত ডেটা শুধুমাত্র অবাণিজ্যিক একাডেমিক গবেষণার জন্য <b>ইউরোপীয় ইউনিয়ন (EU) Cloudflare D1</b>-এ রাখা
                হবে। <b>আপনার ডেটা কখনোই বিক্রি করা হবে না বা কোনো AI মডেল ট্রেনিংয়ে ব্যবহার করা হবে না।</b> গবেষণা শেষ
                হওয়ার ৩০ দিনের মধ্যে Tier 2 টেক্সট D1 থেকে স্থায়ীভাবে মুছে ফেলা হবে এবং পেপার প্রকাশের ১২ মাসের মধ্যে কাঁচা
                ডেটা ধ্বংস করা হবে। শুধুমাত্র <code>k &gt;= 5</code> অ্যানোনিমাইজড পরিসংখ্যান OSF-এ প্রকাশ করা হবে।
              </p>
            </section>

            <section className="about-card">
              <h2 className="display">৫. যেকোনো সময় ডেটা মুছে ফেলার অধিকার</h2>
              <p>
                ডেটা দান করার সাথে সাথে আপনি একটি গোপন উইথড্রয়াল রিসিট কোড পাবেন। <b>{STUDY_META.withdrawalCutoff}</b>-এর
                আগে যেকোনো সময় <a href="#/withdraw">#/withdraw</a> পেজে গিয়ে নিজের ডেটা সম্পূর্ণ মুছে ফেলতে পারবেন। আমরা কোনো
                ইমেইল বা নাম রাখি না বলে রিসিট কোড হারিয়ে গেলে তা পুনরুদ্ধার করা সম্ভব নয়।
              </p>
            </section>
          </div>
        )}

        {sub && (
          <section className="about-card" style={{ marginTop: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <h2 className="display" style={{ margin: 0 }}>
                  Inspect exact JSON payload
                </h2>
                <p style={{ marginTop: 6, opacity: 0.78 }}>
                  Verify for yourself that your display name, roasts, leak report, and chat quotes are stripped before
                  anything is ever sent.
                </p>
              </div>
              <button type="button" className="btn ghost small-btn" onClick={() => setShowJson((v) => !v)}>
                {showJson ? "Hide JSON" : "View exact JSON"}
              </button>
            </div>
            {showJson && <pre className="dcs-json-pre" style={{ marginTop: 14, maxHeight: 320 }}>{previewJson || "Loading..."}</pre>}
          </section>
        )}

        <div style={{ marginTop: 32, display: "flex", flexWrap: "wrap", gap: 12 }}>
          <a href="#/" className="btn big">
            Back to Home <Arrow />
          </a>
          {hasReceipts && (
            <a href="#/withdraw" className="btn ghost">
              Withdraw My Data
            </a>
          )}
        </div>
      </main>
    </div>
  );
}
