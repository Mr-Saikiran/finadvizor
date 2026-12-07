# FinAdvizor

Six personal-finance tools that run in the browser, with Claude when you want a personalised plan. Live at **https://techswitch.in/finadvizor/**, and as Android and iPhone apps on the [releases page](https://github.com/Mr-Saikiran/finadvizor/releases/latest).

| # | Tool | What it gives you |
|---|------|-------------------|
| 1 | **Income Stream Map** | How dependent you are on one income, 7 income streams ranked for your capital, time and skills (difficulty, initial cost, time to income, risk, scalability, order), a 12-month roadmap and a resilience checklist. |
| 2 | **Debt Elimination Engine** | Snowball, avalanche and hybrid payoff simulated month by month: repayment order, monthly payment, total interest, debt-free date, pros and cons, a recommendation, a balance chart and a tracking table you can tick off (CSV export). |
| 3 | **Spending Leak Detector** | Expenses (typed, pasted, or imported from a PDF or CSV statement or a link to one) sorted into categories and checked against benchmarks for your income and household. Each leak is rated by potential savings, difficulty, quality-of-life impact and priority, with a 30-day plan that keeps a guilt-free fun budget. |
| 4 | **Salary Negotiation Script Generator** | Anchor, target and walk-away numbers; three scripts (raise, counteroffer, “no budget”) with exact phrases; objections and answers; alternatives (bonus, remote work, learning budget, leave, 90-day review); market data to research; a 1-hour practice routine. |
| 5 | **Automated Savings System** | A savings hierarchy (starter fund → 3–6 month emergency fund → goal → retirement), recommended automatic transfer and frequency, the right account for each goal for your country, rules for not touching the money, a step-up plan, and small/moderate/aggressive simulations. |
| 6 | **Side Hustle Validator** | Up to five ideas (it suggests ideas from your skills when you have fewer) scored on ease, speed to first income, demand, competition, margin, scalability, skills fit and risk. You can change any score. The best idea gets a 30-day plan to the first customer. |

Every tool also builds the matching expert prompt with your numbers filled in. You can:

- **Run with Claude** in the page using your own Anthropic API key (streams the answer; Claude Opus 5.5 by default, with Sonnet 5.5 and Haiku 5.5 available in Settings);
- **Copy the prompt**, or **Open in Claude.ai** to use it in a normal chat, with no key needed.

## Statement import

The Spending Leak Detector reads bank, card and expense-app statements (PDF or CSV; Axio/Walnut reports included), attached or by link. Every transaction then opens in an editable review: description, amount, money in or out, category, and whether it counts as spending, once-a-year spending, income, or is left out. The import checks for:

- **duplicates** (same time, amount, place and account), which start out left out;
- **card bill payments and transfers** between your own accounts (a debit matched by an equal credit on another account within 3 days), which are not spending;
- **large one-offs**, which you can mark "Once a year" so they do not inflate the monthly figure;
- **zero amounts**, rows read without column headings, and uncategorised spending.

Counted spending becomes monthly rows (one per merchant, small ones grouped by category) next to your own expenses, and income found in the statement can fill in the income field. Statements shorter than a month are counted as one month, so a monthly EMI is not multiplied. Password-protected PDFs ask for the password, which stays on the device. Scanned PDFs without a text layer cannot be read.

## Privacy

There is no backend that stores anything. Inputs, imported transactions, answers and settings live in the browser’s `localStorage`. Attached statements are read on the device with pdf.js. A statement *link* is downloaded by the phone app itself, or by the browser when the host allows it; most report hosts do not, so the website then fetches it through `techswitch.in/finadvizor/api/fetch` (a small Cloudflare Worker in `techswitch-website/src/worker.js`: https only, PDF or CSV only, at most 20 MB, nothing logged or kept). The API key is stored only in this browser (or only for the session, if you untick “Remember”) and is sent only to `api.anthropic.com`, directly from the browser. Export, import and erase are in Settings.

FinAdvizor is for education and planning, not licensed financial, tax or legal advice.

## Run it locally

No build step: it is plain HTML, CSS and ES modules.

```bash
npm run dev
```

Then open http://localhost:8080.

```bash
npm test
```

The tests cover the calculation engines, the Markdown renderer and the prompts (Node’s built-in test runner, no dependencies).

## Layout

```
index.html            app shell
css/styles.css        styles: light, dark (follows the OS or techswitch.in's "mode" toggle) and dark cyan
js/app.js             routing, tool pages, Claude panel, settings
js/tools/*.js         one file per tool: form, results, example data
js/engines/*.js       the calculations, pure functions with no DOM access (unit-tested)
js/prompts.js         the six expert prompts, filled in with the user's data
js/engines/statement.js  statement parsing, duplicate/transfer/anomaly checks, monthly rows (unit-tested)
js/importer.js        reads PDFs (pdf.js) and CSVs, fetches statement links
js/tools/statement-ui.js  import panel and the transaction review dialog
js/ai.js              Claude call: streaming, adaptive thinking, refusal fallback, friendly errors
js/markdown.js        safe Markdown renderer for answers (escapes all HTML)
js/chart.js           SVG line chart with hover tooltip and table view
js/native.js          phone-app helpers: share sheet for downloads, external links, status bar
js/vendor/            the Anthropic TypeScript SDK bundled for the browser, and pdf.js
```

To update the bundled SDK or pdf.js, change the version in `package.json`, then:

```bash
npm install && npm run vendor
```

## Hosting on techswitch.in

techswitch.in is a Cloudflare Worker serving the static files of [`techswitch-website`](https://github.com/Mr-Saikiran/techswitch-website). FinAdvizor is copied into `public/finadvizor/` there, the same way Workout Splits is copied into `public/splits/`. All paths in the app are relative, so it works under any sub-path.

In a `techswitch-website` checkout next to this repo:

```bash
npm run sync:finadvizor
```

Then commit `public/finadvizor` and push to `master`. The Deploy workflow publishes it.

## Phone apps

The Android and iOS apps are the same web app wrapped with [Capacitor](https://capacitorjs.com/) (app id `in.techswitch.finadvizor`). The tools work offline. Downloads (backups, answers, CSV) open the share sheet, and links open in the system browser or the Claude app.

**Install.** Get the files from the [latest release](https://github.com/Mr-Saikiran/finadvizor/releases/latest):

- **Android:** open `finadvizor-<version>-android.apk` on the phone and allow installs from your browser or file manager. Android 7.0 or newer.
- **iPhone:** `finadvizor-<version>-ios-unsigned.ipa` has no Apple signature yet. Install it with AltStore or Sideloadly, which sign it with your own Apple ID (a free Apple ID needs a re-sign every 7 days).

**Build.** The `Mobile apps` workflow (`.github/workflows/mobile.yml`) builds the APK on Ubuntu and the unsigned IPA on macOS for every change to `master`. To publish a release, raise `version` in `package.json` and push to `master`: when no release `v<version>` exists yet, the workflow creates the tag and the release with both files. Pushing a matching `v*` tag does the same, and running the workflow by hand with **publish** ticked replaces the files of the current version's release. The APK is debug-signed unless these repository secrets exist, in which case it is release-signed: `FA_KEYSTORE_BASE64` (the `.jks` file, base64), `FA_KEYSTORE_PASSWORD`, `FA_KEY_ALIAS` and `FA_KEY_PASSWORD`. Keep the same keystore for every release, or Android refuses to install updates over the old app.

**Locally** (needs Android Studio or Xcode). The icon and splash sources in `assets/` come from `img/icon.svg`; rebuild them with `npm run icons` after changing the logo.

```bash
npm install
```

```bash
npx cap add android && npm run android
```

```bash
npx cap add ios && npm run ios
```
