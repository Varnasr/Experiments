# Experiments

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![GitHub Last Commit](https://img.shields.io/github/last-commit/Varnasr/Experiments)](https://github.com/Varnasr/Experiments/commits/main)
[![Part of OpenStacks](https://img.shields.io/badge/Part%20of-OpenStacks-blue)](https://openstacks.dev)

**Experimental prototypes, proof-of-concepts, and sandbox projects.**

A scratchpad for building and testing ideas quickly before they graduate into dedicated repositories, or get retired.

---

## About

This repository houses small-scale experiments, early-stage prototypes, and one-off tools that don't yet warrant their own repository. Projects here range from functional tools shared with collaborators to quick explorations of an idea or technical approach.

Not everything here is polished. That's the point.

---

## Current Projects

### Causal Inference Workbench

Difference-in-differences, event studies and synthetic control, computed entirely in
the browser from a long-format panel. TWFE DiD with cluster-robust standard errors
(fixed effects removed by alternating demeaning); a dynamic event study, plain or
Sun–Abraham (2021) interaction-weighted for staggered adoption, with a pre-trend Wald
test; Abadie-style synthetic control by projected gradient on the simplex with
placebo-in-space inference. Data from a seeded simulator with a known true effect, a
CSV upload, or a live World Bank country panel.

**Directory:** `causal-workbench/`
**Stage:** Active

---

### Poverty & Inequality Explorer

Grouped-data poverty and inequality analysis after Datt (1998): General Quadratic and
Beta Lorenz curves fitted to decile shares, Gini/Theil/MLD/Atkinson/Palma from the
fitted quantile function, FGT poverty measures at any line with a sensitivity curve,
Datt–Ravallion growth–redistribution decomposition (plus the Shapley version) and a
growth incidence curve between two surveys. Deciles and means are pulled live from
the World Bank's Poverty and Inequality Platform (2021 PPP), and one click compares
the page's grouped-data answers with PIP's microdata figures.

**Directory:** `poverty-inequality/`
**Stage:** Active

---

### IYC District Explorer

Health, education, women's and children's figures for every district of Uttar
Pradesh and Punjab from the NFHS district fact sheets, each set against the state
and India, with a view of all districts for one indicator and CSV download. An
example made for the Indian Youth Congress.

**Directory:** `district-explorer/`
**Stage:** Active

---

### Survey Data Auditor

Field-data quality checks in one HTML file: exact and near-duplicate interviews,
Benford's law on amounts (Nigrini MAD and χ²), age heaping (Whipple and Myers),
straightlining, interview duration and timing, missingness, rounding, robust outliers,
and an enumerator profile that z-scores every metric and produces a call-back list.
Exports a Markdown report and a CSV of flagged interviews. Ships with a seeded,
clearly labelled simulated dataset with six planted problems.

**Directory:** `survey-audit/`
**Stage:** Active

---

### Off the Roll (was Old City SIR 2026): moved

The Old City SIR explorer now lives on Off the Roll, the SIR analyses hub, at
[offtheroll.in/hyderabad/](https://offtheroll.in/hyderabad/) (repository
[INDIA-DATA](https://github.com/Varnasr/INDIA-DATA)). The hub covers every
state and union territory in the revision. Old `/hyd-sir/` links redirect to
the explorer there.

---

### Women in the NFHS

Women's health, work, assets, agency and safety across India's states and the
five NFHS rounds, pulled live from the DHS Program API: national trend, a
state dumbbell chart against a comparison round, breakdowns by wealth, residence,
education and age, approximate confidence intervals from the unweighted n and a
chosen design effect, and CSV export. Twenty curated indicators plus any DHS ID.

**Directory:** `women-indicators/`
**Stage:** Active

---

### Heat and Outdoor Work

Hour-by-hour WBGT from live Open-Meteo forecasts for any place in India, the
ACGIH/ISO work–rest screening limits by workload and acclimatisation, safe working
hours per day, wages lost for a workforce, and a 35-year trend in dangerous-heat
days from the ERA5-based archive. Framed around the outdoor work that falls on
women.

**Directory:** `heat-exposure/`
**Stage:** Active

---

### Wage Gap Decomposition

Oaxaca–Blinder decomposition of a wage gap in the browser: two-fold (four
reference-coefficient choices) and three-fold forms, detailed contributions by
variable, bootstrap standard errors, HC1 regressions; upload microdata or use a
simulated sample with a known penalty. Reproduced exactly by an independent
Python implementation.

**Directory:** `wage-gap/`
**Stage:** Active

---

### Fiscal Incidence

Who pays a tax and who receives a transfer, from a table of income groups:
concentration coefficients, Kakwani indices, the Reynolds–Smolensky
redistributive effect split into vertical equity and reranking, and the
marginal contribution of each instrument to the fall in the Gini.

**Directory:** `fiscal-incidence/`
**Stage:** Active

---

### Multidimensional Poverty

The Alkire–Foster adjusted headcount ratio from an uploaded file of 0/1
deprivations: H, A and M₀, censored headcounts and indicator shares, a
breakdown by group, vulnerable and severe shares, and the index at other
cutoffs.

**Directory:** `mpi-calculator/`
**Stage:** Active

---

### Robustness Value

How strong an unobserved confounder would have to be to overturn a regression
estimate: the Cinelli–Hazlett robustness value, the partial R² of the
treatment, and the adjusted estimate for a confounder as strong as a named
covariate.

**Directory:** `robustness-value/`
**Stage:** Active

---

### Unpaid Care Valuation

Unpaid domestic and care work valued at market wages, by state and sex:
minutes from the Time Use Survey 2024 unit-level data and wages from the
Periodic Labour Force Survey 2024. A year switch gives 2019 as well, from the
survey report and the PLFS unit-level data, and the page sets the two years
side by side in 2024 prices and marks which changes in minutes are clear of
sampling error.

**Directory:** `care-valuation/`
**Stage:** Active

---

### Child Growth z-scores

Height-for-age, weight-for-height, weight-for-age and BMI-for-age for children
under five against the WHO 2006 Child Growth Standards, for one child or a
pasted list.

**Directory:** `anthro-zscores/`
**Stage:** Active

---

### Rupee Converter

Rupee amounts restated across months and years with the all-India Consumer
Price Index, and converted to and from 2021 PPP dollars.

**Directory:** `rupee-converter/`
**Stage:** Active

---

### RCT Planner

Power and minimum detectable effect for individual and cluster designs (ICC,
covariate R², attrition, take-up, multiple outcomes), required sample by
bisection, sensitivity curves; and a seeded, stratified, permuted-block
randomiser for an uploaded baseline with a balance table, joint F-test and a
randomisation record for the pre-analysis plan.

**Directory:** `rct-planner/`
**Stage:** Active

---

### Sampling Design

Sample size for a survey estimate or a change between two rounds (design
effect, finite population correction, non-response); proportional, Neyman and
equal allocation across strata with the standard error under each; and a
seeded systematic PPS draw of clusters from an uploaded frame, with weights and
a sampling record.

**Directory:** `sampling-design/`
**Stage:** Active

---

### Multiple Outcomes & Attrition Bounds

P-values for a family of outcomes adjusted by Bonferroni, Holm,
Benjamini–Hochberg and sharpened q-values; and Lee and Manski bounds on a
treatment effect under differential attrition, with bootstrap intervals.

**Directory:** `trial-checks/`
**Stage:** Active

---

### Cost–Benefit Calculator

NPV, BCR, IRR, payback and cost per outcome for cost, benefit and outcome
streams with ranges; Monte Carlo over every input with the probability the
programme pays off; a tornado chart of what drives the answer. Verified to the
cent against an independent calculation.

**Directory:** `cost-benefit/`
**Stage:** Active

---

### Land Acquisition Compensation Calculator

The RFCTLARR Act 2013 formula line by line: section 26 market value, First
Schedule factor, section 29 assets, 100% solatium, the 12% additional amount, and
every Second Schedule rehabilitation entitlement, each with its authority cited;
with a comparison to the 1894 Act.

**Directory:** `land-acquisition/`
**Stage:** Active

---

### Election Expenditure Ledger

A candidate's running account of election expenses against the Rule 90 ceiling:
the section 77 accounting period (nomination to declaration of result), entries by
head with voucher and mode of payment, totals by head, daily burn rate and a
projection to counting day, the section 78 lodging deadline, and flags for cash
payments above the Commission's threshold, spending outside the period and
expenditure by others attributable to the candidate. Stored in the browser only;
CSV in and out for the expenditure observer.

**Directory:** `expense-ledger/`
**Stage:** Active

---

### Manifesto Promise Costing

Each promise as beneficiaries × uptake × unit cost with low, likely and high
values, set against a state's revenue receipts, expenditure, GSDP and fiscal
deficit; a multi-year path against the 3% norm, a 4,000-draw Monte Carlo band on
the ranges, and a tornado ranking the assumptions. The example budget is
illustrative and says so; enter a real one from the state budget or the RBI's
State Finances study.

**Directory:** `promise-costing/`
**Stage:** Active

---

### Statutory Interest Calculator

Interest the way Indian statutes prescribe it, with the provision quoted on the
page: MSMED Act section 16 (three times the RBI bank rate, compounded with monthly
rests from the day after the agreed period, capped at 45 days), CPC section 34 on
decrees (pre-suit, pendente lite, post-decree with the 6% ceiling), Arbitration Act
section 31(7) on awards (post-award at current rate plus two, with the Hyder
Consulting reading and the alternative), the Negotiable Instruments Act limits on a
bounced cheque, and a plain simple-or-compound calculator with the schedule shown.

**Directory:** `statutory-interest/`
**Stage:** Active

---

### A Year of Air

A year of hourly PM2.5, PM10 and NO₂ for any Indian city or coordinate from
Open-Meteo's CAMS-based air quality archive, reduced to what the WHO 2021
guidelines and India's 2009 NAAQS actually ask: annual means, days over each
24-hour limit, the worst and cleanest days, month by month, and the Berkeley Earth
cigarette equivalent. Model estimates, not station readings, and the page says so.

**Directory:** `air-quality/`
**Stage:** Active

---

### Petition Builder

A representation, memorandum or petition drafted in the accepted form from its
parts (addressee, subject, facts, grounds, prayer, annexures, signatories), in
four variants: to a public authority, to the Lok Sabha or a State Assembly, to a
minister or legislator, and to a court registry or professional body. Print,
Word (.doc) and Markdown export; the draft can be shared as a link that carries
it in the URL. Nothing leaves the browser.

**Directory:** `petition-builder/`
**Stage:** Active

---

### Court Filing Formatter

Reformats a Word document to an Indian court's filing rules in the browser: A4,
the prescribed margins, typeface, size and line spacing, with quotations and
indented matter set at the smaller single-spaced size. Presets for the Supreme
Court (circular of 5 March 2020), the Delhi High Court and Delhi district courts
(Practice Directions No. 90/Rules/DHC of 10 October 2022), the Bombay High Court
and courts in Maharashtra (notifications of 6 July 2021, mirrored inner and outer
margins), and the district courts of Gujarat (Circular C.2002/2026, from 1 August
2026, with the Gujarati font), each with its text quoted, plus custom settings.
A value a rule does not state is left as the document has it. The file is read
and rewritten in the tab and never uploaded; the result table is read back from
the new file.

**Directory:** `court-format/`
**Stage:** Active

---

### Household Library Builder

A catalogue for the books in a house: add by ISBN or title with metadata and
covers from Open Library, by hand, from a pasted list or a Goodreads or
LibraryThing CSV; shelves, owners, reading status, lending with days out, a
subject and author chart, and a force-directed map of books joined by shared
subject. JSON backup and CSV export; the catalogue lives in the browser only.

**Directory:** `library-builder/`
**Stage:** Active

---

### Flipbook Maker

A PDF becomes a page-turning book in the browser: each page rendered to an
image with PDF.js, bound into a StPageFlip book with a hard cover, facing
spreads and single pages on narrow screens, and exported as one HTML file with
the pages and the page-turn engine inlined. The export works offline, on a
phone, and on any static host. The PDF is never uploaded.

**Directory:** `flipbook/`
**Stage:** Active

---

### Motor Accident Compensation Calculator

Fatal-accident compensation under section 166 of the Motor Vehicles Act, computed
step by step with the authority for each line: Sarla Verma multiplier, Pranay Sethi
future prospects and conventional heads with the 10% triennial enhancement, personal
expense deductions, consortium per dependant (Magma, Somwati, Sameem Begum), interest
under section 171. Where the case law is split it offers both readings and names the
contrary line.

**Directory:** `compensation-calculator/`
**Stage:** Active

---

### Court Petition Translator (Hindi → English)

An AI-powered tool for translating Hindi Supreme Court and High Court petitions into formal legal English.

**Directory:** `court-translator/`
**Serverless function:** `netlify/functions/court-translate.js`
**Stage:** Prototype

**How it works:**
1. Hindi text is split into chunks and translated via [Sarvam AI](https://www.sarvam.ai) (`sarvam-translate:v1`, formal mode)
2. The raw translation is refined by GPT-OSS 120B (via Groq) with a legal-terminology-aware prompt that corrects terms like याचिकाकर्ता → Petitioner, माननीय → Hon'ble, अनुच्छेद → Article, etc.

**Environment variables required:**
- `SARVAM_API_KEY`: from [Sarvam AI dashboard](https://dashboard.sarvam.ai)
- `GROQ_API_KEY`: from [Groq console](https://console.groq.com) (free tier)

**Usage:** Open `court-translator/index.html` in the browser (via Netlify deploy). Paste Hindi petition text and click Translate.

---

### Little K Learn & Play

A playful Class 1 CBSE worksheet generator for a young learner, with a structured course running alongside it.

**Free practice** covers English (phonics, reading, grammar), Hindi (वर्ण, शब्द, गिनती, विलोम), Maths (number sense, add/subtract, shapes & patterns), and EVS: 36 activity types in all. Every worksheet is freshly randomised, with three difficulty levels, 4–10 questions per sheet, on-screen answer checking (with confetti for perfect scores), a printable answer key, Word/Google Docs export, and a local practice-history tracker.

**The course** adds what a generator alone cannot: an order. 161 lessons across 39 modules and four paths, each lesson stating its rule in plain language, generating questions scoped to exactly that rule, and opening the next step at 80%.

| Path | Modules | Steps | Sequence |
| --- | --- | --- | --- |
| Phonics & reading | 12 | 58 | Phonemic awareness → `s a t p i n` → CVC word families → the remaining letters → all five short vowels → digraphs (sh ch th ng ck) → blends → magic e → vowel teams → tricky words → suffixes and syllables |
| Maths | 10 | 40 | Numbers 1–9 → zero and ten → adding to 10 → taking away → teen numbers → up to 100 → two-digit sums → shapes and patterns → measuring → money and time |
| हिंदी | 9 | 33 | स्वर → व्यंजन (क–ञ, ट–न, प–ह) → बिना मात्रा के शब्द → आ/इ/ई की मात्रा → उ/ऊ/ए/ऐ → ओ/औ/अनुस्वार → वाक्य, विलोम, गिनती |
| EVS · My world | 8 | 30 | Myself → family and home → food → clothes and seasons → plants → animals → the world around me → people who help us |

Following a synthetic-phonics scope and sequence, the reading path introduces sounds before letters and letters in the order that makes words fastest, and includes eight decodable readers across six stages, each using only the sounds taught by that point, with word-by-word read-along audio. Every lesson also carries a short note for the grown-up explaining the rule and how to teach it.

**Directory:** `littlek/`
**Stage:** Active

Installable PWA: add it to a phone or tablet home screen and it works fully offline after the first visit. Single dependency-free HTML file plus a small service worker; open `littlek/index.html` or visit it on the deployed site.

---

### A Lab

Year-round CBSE Class VIII revision across seven subjects, from the current NCERT
books: science (*Curiosity*), maths (*Ganita Prakash*), social science (*Exploring
Society: India and Beyond*), Hindi (*Malhar*), Sanskrit (*Ruchira 3*), English
grammar, and the CBSE computational thinking and AI handbook. Every chapter carries
a mind map, notes, and a question bank that marks instantly and explains why an
answer is wrong: 1,546 questions across multiple choice, true/false, fill-in,
numerical, assertion-reason, matching and written answers, every chapter of
every subject covered. Around them: printable worksheets, mock papers in the CBSE pattern,
a mistakes book on a spaced-repetition schedule, and a countdown that works backwards
from the next exam date.

It also carries a second layer, **Check the book**. The notes follow the textbook,
because the paper is set from the textbook. Where the textbook is wrong, thin, or
handing a reader one side of a live argument as settled fact, a panel under the notes
says what is actually the case, names the source, and then says what to write in the
exam anyway. Marks and accuracy are different problems and a thirteen-year-old should
not have to choose. Entries need a dated source, a named case, a statute or a
published figure, and three kinds only: wrong, thin, and taking a side it does
not admit is a side.

Twenty-seven so far, across five subjects. Social science has six: three in
civics 5 on what a VVPAT slip actually does, that there is no recount on demand,
and that "adult" meant twenty-one until 1989; one in history 3 on the Marathas
claim being a ranking rather than a fact; two in heritage 15 on the reach of
bhakti and on what it did and did not change. Science has nine, including that
most vaccines a Class VIII student has had contain no pathogen at all, that the
year is not 365 and a quarter days and why 1900 was not a leap year, and that a
mirror reverses front and back rather than left and right. Hindi has nine on the
Malhar lessons, written in Hindi: that Gayaprasad Shukla published nationalist
verse under a different pen name because he was a government servant, that the
Haridwar "letter" is a dispatch to the journal Bharatendu himself edited, that
Kabir left no manuscript and the three recensions disagree, and that Bose wrote
the Mandalay letters while held without trial under Regulation III of 1818.
Maths has two, on zero and on the Baudhayana-Pythagoras theorem, and the AI
handbook one, putting numbers to the face-recognition study it describes.

The Hindi entries carry Devanagari headings, because an English frame around
Hindi prose reads as a translation of something.

**Directory:** `alab/`
**Stage:** Active

Installable and offline-capable, with no framework or external dependency. Open
`alab/index.html` to use it locally, or visit [alab.cloud](https://alab.cloud).
Three checks live in `alab/tests/`, all needing `playwright-core` and a local
server. `mind-render.mjs` measures every text node in a real browser rather than
trusting the layout arithmetic. `bank-check.mjs` reads the assembled question
bank out of the running page and looks for answer indices past the end of their
options, chapters that offer practice with nothing behind them, and duplicate
question stems, which matter because a question's identity in the mistakes book
is a hash of its text. `smoke.mjs` drives practice, worksheet and mock paper in
every subject, since adding data is exactly the change that leaves the data
valid and a view broken.

---

### KMUT Report

A Right to Care: Kashmiri Muslim and Other Tribes report (PDF), kept here for direct linking from project pages.

**File:** `docs/a-right-to-care-kmut-report.pdf`

---

## How This Repo Works

Projects in this repo follow a simple lifecycle:

| Stage | Description |
|-------|-------------|
| **Prototype** | Quick build to test feasibility or demonstrate an idea |
| **Active** | In use or being shared with collaborators |
| **Graduated** | Moved to its own dedicated repository |
| **Archived** | No longer maintained; kept for reference |

---

## Repository Structure

```
Experiments/
├── index.html                          # Experiments index page
├── css/tool.css                        # the look the tool pages share, loaded after their own styles
├── js/tool.js                          # folds a tool page's opening text to two lines on a phone
├── causal-workbench/                   # DiD, event study, synthetic control
├── poverty-inequality/                 # Lorenz curves, FGT, Datt–Ravallion, live PIP
├── survey-audit/                       # field-data quality checks
├── compensation-calculator/            # MV Act fatal-claim awards, step by step
├── district-explorer/                  # IYC district figures for UP and Punjab, NFHS
├── women-indicators/                   # NFHS women's indicators, live DHS API
├── heat-exposure/                      # WBGT, safe hours, wages lost, 35-year trend
├── wage-gap/                           # Oaxaca–Blinder decomposition
├── fiscal-incidence/                   # Kakwani, Reynolds–Smolensky, reranking from grouped data
├── mpi-calculator/                     # Alkire–Foster index from 0/1 deprivations
├── robustness-value/                   # Cinelli–Hazlett sensitivity to an omitted variable
├── care-valuation/                     # unpaid care valued at PLFS wages, by state and sex
├── anthro-zscores/                     # WHO 2006 child growth z-scores
├── rupee-converter/                    # CPI across time and 2021 PPP dollars
├── rct-planner/                        # power/MDE and stratified randomiser
├── sampling-design/                    # sample size, allocation, PPS draw of clusters
├── trial-checks/                       # multiple-testing adjustments, Lee and Manski bounds
├── cost-benefit/                       # NPV/BCR/IRR with Monte Carlo
├── land-acquisition/                   # RFCTLARR 2013 compensation
├── expense-ledger/                     # election expenses against the Rule 90 ceiling
├── promise-costing/                    # manifesto promises against the state budget
├── statutory-interest/                 # MSMED, CPC s.34, Arbitration s.31(7), NI Act
├── air-quality/                        # a year of PM2.5 against WHO and NAAQS, live
├── petition-builder/                   # representations and petitions in the accepted form
├── court-format/                       # a .docx set to a court's A4 filing rules
├── library-builder/                    # household book catalogue, Open Library lookups
├── flipbook/                           # PDF to page-turning book, self-contained export
├── court-translator/
│   └── index.html                      # Court Petition Translator UI
├── littlek/
│   ├── index.html                      # worksheet generator + structured course
│   └── sw.js                           # offline service worker
├── netlify/
│   └── functions/
│       └── court-translate.js          # Hindi → English translation API
├── docs/
│   └── a-right-to-care-kmut-report.pdf # KMUT report
├── netlify.toml                        # Netlify build & functions config
├── .env.example                        # Required environment variables
├── LICENSE                             # MIT License
└── README.md                           # This file
```

---

## Tech Stack

All experiments default to the simplest possible stack unless a specific tool requires otherwise:

| Default Stack | Reason |
|---------------|--------|
| Vanilla HTML / CSS / JS | No build step, instant deploy, easy to share |
| Netlify | Zero-config static hosting |

---

## Local Development

```bash
git clone https://github.com/Varnasr/Experiments.git
cd Experiments
open index.html
```

---

## Part of OpenStacks for Change

This repository is part of the [OpenStacks for Change](https://github.com/Varnasr/OpenStacks-for-Change) ecosystem, an open-source toolkit for development research, evaluation, and program design.

---

## License

MIT License. See [LICENSE](LICENSE) for details. One directory is the exception: `regression-discontinuity/` ports part of rdrobust, which is GPL-3.0, so that directory is licensed GPL-3.0 under its own [LICENSE](regression-discontinuity/LICENSE).
