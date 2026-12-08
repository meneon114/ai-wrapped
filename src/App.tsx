import { useEffect, useState } from "react";
import { AboutPage } from "./AboutPage";
import { AuditPage } from "./AuditPage";
import { Landing } from "./Landing";
import { MePage } from "./MePage";
import { ResearchPage } from "./ResearchPage";
import { loadCurrentWrapped } from "./research";
import type { SubmissionRecord } from "./schema";
import { Story } from "./Story";
import { pruneExpiredEditTokens } from "./telemetry";
import { TermsPage } from "./TermsPage";
import { WithdrawPage } from "./WithdrawPage";

function useHash() {
  const [h, setH] = useState(() => (typeof window !== "undefined" ? location.hash : ""));
  useEffect(() => {
    const f = () => setH(location.hash);
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return h;
}

export default function App() {
  const [saved, setSaved] = useState<SubmissionRecord | null>(() => loadCurrentWrapped());
  const hash = useHash();

  useEffect(() => {
    pruneExpiredEditTokens();
  }, []);

  const onUnwrap = (record: SubmissionRecord) => {
    setSaved(record);
    location.hash = "#/story";
  };

  const storyMatch = hash.match(/^#\/story(?:\/([\w-]+))?$/);
  if (storyMatch) {
    if (!saved) {
      location.hash = "#/";
      return null;
    }
    return <Story key={saved.id} sub={saved} initialSlide={storyMatch[1] ?? null} onUpdateSub={setSaved} />;
  }

  if (hash === "#/me") {
    return <MePage sub={saved} onUpdateSub={setSaved} />;
  }
  if (hash === "#/about") {
    return <AboutPage />;
  }
  if (hash === "#/terms") {
    return <TermsPage sub={saved} />;
  }
  if (hash === "#/withdraw") {
    return <WithdrawPage />;
  }
  if (hash === "#/audit") {
    return <AuditPage sub={saved} />;
  }
  if (hash === "#/research") {
    return <ResearchPage />;
  }

  return <Landing saved={saved} onUnwrap={onUnwrap} />;
}
