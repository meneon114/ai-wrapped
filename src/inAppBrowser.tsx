import { useState } from "react";
import { CloseIcon } from "./ui";

export type InAppBrowserInfo = {
  isInApp: boolean;
  appName: string;
  platform: "android" | "ios" | "other";
  chromeIntentUrl: string | null;
};

const DISMISS_KEY = "ai_wrapped_iab_banner_dismissed_v1";

export function detectInAppBrowser(
  uaInput?: string,
  hrefInput?: string,
): InAppBrowserInfo {
  const ua =
    uaInput ?? (typeof navigator !== "undefined" ? navigator.userAgent : "");
  const href =
    hrefInput ?? (typeof window !== "undefined" ? window.location.href : "");

  const isAndroid = /Android/i.test(ua);
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const platform: InAppBrowserInfo["platform"] = isAndroid
    ? "android"
    : isIos
      ? "ios"
      : "other";

  let appName = "";
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBMD/i.test(ua)) {
    appName = /Messenger|Orca/i.test(ua) ? "Messenger" : "Facebook";
  } else if (/Instagram/i.test(ua)) {
    appName = "Instagram";
  } else if (/Messenger|Orca/i.test(ua)) {
    appName = "Messenger";
  } else if (/TikTok|musical_ly|BytedanceWebview|ByteLocale/i.test(ua)) {
    appName = "TikTok";
  } else if (/WhatsApp/i.test(ua)) {
    appName = "WhatsApp";
  } else if (/LinkedInApp/i.test(ua)) {
    appName = "LinkedIn";
  } else if (/Snapchat/i.test(ua)) {
    appName = "Snapchat";
  } else if (/Line\//i.test(ua)) {
    appName = "LINE";
  } else if (/MicroMessenger/i.test(ua)) {
    appName = "WeChat";
  } else if (isAndroid && /; wv\)/i.test(ua)) {
    appName = "this app";
  }

  const isInApp = appName.length > 0;
  let chromeIntentUrl: string | null = null;

  if (isInApp && isAndroid && href) {
    try {
      const url = new URL(href);
      if (url.protocol === "https:" || url.protocol === "http:") {
        const scheme = url.protocol.replace(":", "");
        const stripped = `${url.host}${url.pathname}${url.search}${url.hash}`;
        const fallback = encodeURIComponent(href);
        chromeIntentUrl = `intent://${stripped}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${fallback};end`;
      }
    } catch {
      chromeIntentUrl = null;
    }
  }

  return {
    isInApp,
    appName: appName || "in-app",
    platform,
    chromeIntentUrl,
  };
}

/** Clipboard helper with safe zero-jump execCommand fallback for Android/iOS in-app WebViews. */
export async function copyTextSafe(text: string): Promise<boolean> {
  const legacyCopy = (): boolean => {
    if (typeof document === "undefined") return false;
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "0";
      ta.style.left = "0";
      ta.style.width = "1px";
      ta.style.height = "1px";
      ta.style.fontSize = "16px";
      ta.style.opacity = "0.01";
      ta.style.pointerEvents = "none";
      document.body.appendChild(ta);
      ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  };

  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
    return legacyCopy();
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return legacyCopy();
  }
}

/** Converts a PNG Blob into a base64 data URL so long-press Save works in WebViews that block blob: URLs. */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not encode PNG."));
    };
    reader.onerror = () => reject(new Error("Could not encode PNG."));
    reader.readAsDataURL(blob);
  });
}

export function InAppBrowserBanner() {
  const [info] = useState<InAppBrowserInfo>(() => detectInAppBrowser());
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [copiedLink, setCopiedLink] = useState<"" | "ok" | "fail">("");

  if (!info.isInApp || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const copyLink = async () => {
    const ok = await copyTextSafe(window.location.href);
    setCopiedLink(ok ? "ok" : "fail");
    window.setTimeout(() => setCopiedLink(""), 2800);
  };

  return (
    <aside className="iab-bar" role="region" aria-label="Browser compatibility notice">
      <div className="iab-inner">
        <div className="iab-copy">
          <span className="iab-tag label">{info.appName} browser</span>
          <span className="iab-text">
            {info.platform === "android"
              ? "Open in Chrome so switching to ChatGPT and PNG saves stay smooth."
              : info.platform === "ios"
                ? "Tap ··· and choose Open in Safari so switching apps and saves stay smooth."
                : "Open in your default browser for smoother app switching and downloads."}
          </span>
        </div>
        <div className="iab-acts">
          {info.chromeIntentUrl ? (
            <a className="iab-cta label" href={info.chromeIntentUrl}>
              Open in Chrome ↗
            </a>
          ) : (
            <button type="button" className="iab-cta label" onClick={copyLink}>
              {copiedLink === "ok" ? "Link copied!" : copiedLink === "fail" ? "Copy URL above" : "Copy link"}
            </button>
          )}
          <button type="button" className="iab-close" onClick={dismiss} aria-label="Dismiss browser notice">
            <CloseIcon size={13} />
          </button>
        </div>
      </div>
    </aside>
  );
}
