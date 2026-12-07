import { useEffect, useState } from "react";
import { AboutPage } from "./AboutPage";
import { Landing } from "./Landing";
import { MePage } from "./MePage";
import { ResearchPage } from "./ResearchPage";
import { loadCurrentWrapped } from "./research";
import type { SubmissionRecord } from "./schema";
import { Story } from "./Story";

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
    return <Story key={saved.id} sub={saved} initialSlide={storyMatch[1] ?? null} />;
  }

  if (hash === "#/me") {
    return <MePage sub={saved} />;
  }
  if (hash === "#/about") {
    return <AboutPage />;
  }
  if (hash === "#/research") {
    return <ResearchPage />;
  }

  return <Landing saved={saved} onUnwrap={onUnwrap} />;
}
