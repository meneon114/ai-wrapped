import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Arrow, CloseIcon } from "./ui";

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
  const closeRef = useRef<HTMLButtonElement>(null);

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (!info.isInApp || dismissed) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [info.isInApp, dismissed]);

  if (!info.isInApp || dismissed) return null;

  const copyLink = async () => {
    const ok = await copyTextSafe(window.location.href);
    setCopiedLink(ok ? "ok" : "fail");
    window.setTimeout(() => setCopiedLink(""), 2800);
  };

  const title =
    info.platform === "android"
      ? "Open in Chrome."
      : info.platform === "ios"
        ? "Open in Safari."
        : "Open in browser.";

  const body =
    info.platform === "android"
      ? `${info.appName}'s built-in browser blocks image downloads and can lose your place when switching to ChatGPT or Gemini.`
      : info.platform === "ios"
        ? `${info.appName}'s built-in browser blocks image downloads. Tap ··· in the corner and choose Open in Safari, or copy the link below.`
        : `${info.appName}'s built-in browser blocks image downloads. Open this page in your main browser for smooth saving.`;

  return createPortal(
    <div className="dcs-backdrop iab-modal-wrap" data-no-nav role="dialog" aria-modal="true" aria-label="Open in external browser">
      <div className="dcs-scrim" onClick={dismiss} />
      <div className="dcs-modal">
        <div className="dcs-head">
          <div>
            <div className="label dcs-eyebrow">{info.appName} in-app browser</div>
            <h3 className="display dcs-title">{title}</h3>
          </div>
          <button ref={closeRef} type="button" className="dcs-close" onClick={dismiss} aria-label="Close">
            <CloseIcon size={15} />
          </button>
        </div>

        <div className="dcs-body">
          <p className="iab-modal-copy">{body}</p>

          <div className="dcs-cta-stack">
            {info.chromeIntentUrl ? (
              <a className="btn lime dcs-primary" href={info.chromeIntentUrl}>
                Open in Chrome <Arrow dir="up" size={16} />
              </a>
            ) : (
              <button type="button" className="btn lime dcs-primary" onClick={copyLink}>
                {copiedLink === "ok"
                  ? "Link copied! Paste in Safari"
                  : copiedLink === "fail"
                    ? "Copy URL from top bar"
                    : "Copy link for Safari"}
              </button>
            )}

            <button type="button" className="btn ghost dcs-secondary" onClick={dismiss}>
              Continue here anyway
            </button>
          </div>

          <p className="dcs-footnote">
            Takes 1 second. You can still browse here, but saving PNG cards works best in{" "}
            {info.platform === "ios" ? "Safari" : "Chrome"}.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
