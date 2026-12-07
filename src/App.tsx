import { useEffect, useState } from "react";
import { AboutPage } from "./AboutPage";
import { Landing } from "./Landing";
import { MePage } from "./MePage";
import { ResearchPage } from "./ResearchPage";
import { loadCurrentWrapped } from "./research";
import { CHATBOTS, sampleForBot, type ChatbotId, type SubmissionRecord } from "./schema";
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

const isBot = (x: string | undefined): x is ChatbotId => CHATBOTS.some((b) => b.id === x);

export default function App() {
  const [saved, setSaved] = useState<SubmissionRecord | null>(() => loadCurrentWrapped());
  const hash = useHash();

  const onUnwrap = (record: SubmissionRecord) => {
    setSaved(record);
    location.hash = "#/story";
  };

  // #/sample, #/sample/claude, #/sample/claude/intro, or legacy #/sample/topics
  const sampleMatch = hash.match(/^#\/sample(?:\/([\w-]+))?(?:\/([\w-]+))?$/);
  if (sampleMatch) {
    const seg1 = sampleMatch[1];
    const seg2 = sampleMatch[2];
    const bot: ChatbotId = isBot(seg1) ? seg1 : "chatgpt";
    const slide = isBot(seg1) ? seg2 ?? null : seg1 ?? null;
    return <Story key={`sample-${bot}`} sub={sampleForBot(bot)} initialSlide={slide} />;
  }

  const sampleMeMatch = hash.match(/^#\/sample-me(?:\/([\w-]+))?$/);
  if (sampleMeMatch) {
    const bot: ChatbotId = isBot(sampleMeMatch[1]) ? sampleMeMatch[1] : "chatgpt";
    return <MePage sub={sampleForBot(bot)} />;
  }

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
