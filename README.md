# FinAdvizor

Six personal-finance tools that run in the browser, with Claude when you want a personalised plan. Live at **https://techswitch.in/finadvizor/**.

| # | Tool | What it gives you |
|---|------|-------------------|
| 1 | **Income Stream Map** | How dependent you are on one income, 7 income streams ranked for your capital, time and skills (difficulty, initial cost, time to income, risk, scalability, order), a 12-month roadmap and a resilience checklist. |
| 2 | **Debt Elimination Engine** | Snowball, avalanche and hybrid payoff simulated month by month: repayment order, monthly payment, total interest, debt-free date, pros and cons, a recommendation, a balance chart and a tracking table you can tick off (CSV export). |
| 3 | **Spending Leak Detector** | Expenses (typed or pasted) sorted into categories and checked against benchmarks for your income and household. Each leak is rated by potential savings, difficulty, quality-of-life impact and priority, with a 30-day plan that keeps a guilt-free fun budget. |
| 4 | **Salary Negotiation Script Generator** | Anchor, target and walk-away numbers; three scripts (raise, counteroffer, “no budget”) with exact phrases; objections and answers; alternatives (bonus, remote work, learning budget, leave, 90-day review); market data to research; a 1-hour practice routine. |
| 5 | **Automated Savings System** | A savings hierarchy (starter fund → 3–6 month emergency fund → goal → retirement), recommended automatic transfer and frequency, the right account for each goal for your country, rules for not touching the money, a step-up plan, and small/moderate/aggressive simulations. |
| 6 | **Side Hustle Validator** | Up to five ideas (it suggests ideas from your skills when you have fewer) scored on ease, speed to first income, demand, competition, margin, scalability, skills fit and risk. You can change any score. The best idea gets a 30-day plan to the first customer. |

Every tool also builds the matching expert prompt with your numbers filled in. You can:

- **Run with Claude** in the page using your own Anthropic API key (streams the answer; Claude Opus 5.5 by default, with Sonnet 5.5 and Haiku 5.5 available in Settings);
- **Copy the prompt**, or **Open in Claude.ai** to use it in a normal chat, with no key needed.

## Privacy

There is no backend. Inputs, answers and settings live in the browser’s `localStorage`. The API key is stored only in this browser (or only for the session, if you untick “Remember”) and is sent only to `api.anthropic.com`, directly from the browser. Export, import and erase are in Settings.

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
css/styles.css        styles, light and dark (follows the OS or techswitch.in's "mode" toggle)
js/app.js             routing, tool pages, Claude panel, settings
js/tools/*.js         one file per tool: form, results, example data
js/engines/*.js       the calculations, pure functions with no DOM access (unit-tested)
js/prompts.js         the six expert prompts, filled in with the user's data
js/ai.js              Claude call: streaming, adaptive thinking, refusal fallback, friendly errors
js/markdown.js        safe Markdown renderer for answers (escapes all HTML)
js/chart.js           SVG line chart with hover tooltip and table view
js/vendor/            the Anthropic TypeScript SDK bundled for the browser
```

To update the bundled SDK, change the version in `package.json`, then:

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
