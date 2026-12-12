# 5-Minute Real Estate Deal Analyzer

A phone-friendly screen for a rental deal. Enter the units and the rent, drag an offer price, and read DSCR, cap rate, cash-on-cash, IRR, and a pro forma. There is no account. Deals stay in this browser, and a share link carries the inputs plus the offer.

## Run

```bash
npm install
npm test
npm run dev
npm run build
```

`npm run build` typechecks and writes a static site to `dist/`. `render.yaml` publishes that folder as a Render static site and rewrites every path to `index.html`.

## How the numbers work

The 10-unit example is the reference case: $1,400,000 asking, 10 units, $1,340 in-place rent, 95% occupancy, $1,500 post-reno rent, 70% LTV, 6% interest, 30-year amortization, 2 years interest-only, expenses at 40% of effective gross income, $25 per unit of other income, and $50,000 of closing and rehab.

- Takeover NOI is gross potential rent, minus vacancy, plus other income, minus operating expenses. Expenses are 40% of effective gross income, not of total income. That NOI is **$94,656**.
- Going-in cap rate is takeover NOI divided by the **offer**, so the slider moves it.
- Going-in DSCR divides that same NOI by the **full amortizing** debt service, even during the interest-only years.
- The pro forma keeps in-place rent for Year 0 and Year 1, steps to post-reno market rent in Year 2, and compounds the rent-growth rate from Year 3 on. Cash flow uses interest-only debt service for the IO years and the amortizing payment after that.
- The loan balance at exit ignores the interest-only months, then amortizes the original balance on the 30-year payment for the remaining years of the hold.
- Exit value is exit-year NOI divided by the exit cap. Net sale proceeds subtract selling costs and the remaining balance. IRR is a Newton-Raphson solve on the equity cash flows, with the sale in the last year.

At a $1,400,000 offer the going-in cap rate is 6.76% and DSCR is 1.34x. At $1,200,000 those are 7.89% and 1.57x, and the 1% rule is 1.12% in-place and 1.25% post-reno.
