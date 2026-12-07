# AI Wrapped 2026

A Spotify Wrapped-style year-in-review for how you used AI chatbots (ChatGPT, Claude, Gemini, DeepSeek, Perplexity, Copilot & more) from **1 January 2026** onward — built on the exact technology, flat-poster artstyle, and animation grammar of `sec-a-boys-wrapped`.

## How it works

1. **Copy the 2026 prompt** from the homepage and paste it into your chatbot.
   - Instructs the AI to scan all four quarters of 2026 (Q1–Q4), never invent fake exact counts, report its own visibility/coverage, and strip all personal information.
2. **Paste the JSON reply** back on the site, pick your chatbot + Free/Paid plan, and tap **Unwrap 2026**.
3. **Enjoy your 12-slide interactive story**, swipeable Prompt Hall of Fame deck, Guess-Yourself quiz, downloadable **1080px Poster & Bento share cards**, and the **"See more"** scrolling deep-dive page.

## Research data collection

- **Zero personal information**: Both the prompt and a built-in automatic sanitizer forbid/redact names, emails, phone numbers, handles, and private identifiers.
- **Behind-the-scenes research signals**: Every unwrapped JSON also captures consistent, structured behavioral signals (use-case mix, politeness vs. swearing, emotional reliance, dependency vs. collaboration, critical pushback, prompt style, multilingual code-switching, inferred broad domain/stage, and scrubbed prompt highlights).
- **Local Research Vault (`#/research`)**: View aggregate breakdowns and export **CSV (Excel / Google Sheets)** or **JSONL** in 1 click.
- **Free Live Google Sheets Collection**: Paste `collector/google-sheets-script.js` into a Google Sheet's Apps Script, deploy as a Web App, and set `PUBLIC_COLLECT_URL=<your-web-app-url>` when building.

## Commands

```bash
npm install
npm run dev       # http://127.0.0.1:8766
npm run typecheck
npm run build
```
