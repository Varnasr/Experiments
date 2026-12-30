# Experiments

Shared engineering standard: @.claude/engineering-standards.md. It applies to all work in this repository. This file adds what is specific to the project, and wins where the two disagree.

Thirty-one browser tools for development economics, law and data work, each a
self-contained page: causal workbench, regression discontinuity, RCT planner, sampling design, trial checks, poverty and inequality,
wage gap, fiscal incidence, multidimensional poverty, women's indicators, heat exposure, air quality, court translator,
court filing formatter, petition builder, statutory interest, land acquisition,
library builder and the rest. No build step. Deployed to GitHub Pages and to
Netlify.

## Commands

```bash
python3 scripts/check.py           # static checks, run by CI
node scripts/check-inline-js.mjs   # every inline <script> parses, run by CI
node scripts/axe.mjs               # accessibility over every page, run by CI
node scripts/axe.mjs --all         # also list the moderate and minor findings
node scripts/axe.mjs --page wage-gap/index.html
python3 scripts/bind-labels.py     # report labels bound to nothing; --write to fix
python3 scripts/seo.py             # head tags, share row, contact line; --check in CI
python3 scripts/card-dates.py      # months on the landing cards, from git; --check in CI
node district-explorer/tests/core.mjs  # the district data against its CSVs and the gap rules, run by CI
node sampling-design/tests/core.mjs  # the sampling arithmetic against outside values, run by CI
node fiscal-incidence/tests/core.mjs # the incidence arithmetic against outside values, run by CI
node trial-checks/tests/core.mjs     # multiple-testing and bounds arithmetic, run by CI
node mpi-calculator/tests/core.mjs   # the Alkire-Foster arithmetic, run by CI
node causal-workbench/tests/core.mjs # TWFE, wild cluster bootstrap and Bacon decomposition, run by CI
node robustness-value/tests/core.mjs # robustness value against the Darfur numbers and scipy, run by CI
node care-valuation/tests/core.mjs   # the valuation, and the data file against MoSPI's figures, run by CI
node anthro-zscores/tests/core.mjs   # z-scores against 360 values WHO prints, run by CI
node rupee-converter/tests/core.mjs  # CPI and PPP conversions, and the data file against its CSVs, run by CI
node poverty-inequality/tests/core.mjs # Lorenz fits and measures against Pareto closed forms and PIP, run by CI
node wage-gap/tests/core.mjs          # regressions and decompositions against statsmodels, run by CI
node regression-discontinuity/tests/core.mjs # the rdrobust port against rdrobust 2.1.1, run by CI
node rct-planner/tests/core.mjs      # MDE and power against statsmodels, run by CI
node cost-benefit/tests/core.mjs     # NPV, IRR and payback against numpy-financial, run by CI
node statutory-interest/tests/core.mjs # compounding against Python, three time zones, run by CI
node compensation-calculator/tests/core.mjs # Sarla Verma and Pranay Sethi, run by CI
node land-acquisition/tests/core.mjs  # the 2013 Act's schedules against Python, run by CI
python3 -m http.server 8000        # then open http://localhost:8000
```

`scripts/axe.mjs` needs `npm ci` first, and a Chromium. In the agent sandbox one
is already installed and `scripts/chromium-path.mjs` finds it under
`PLAYWRIGHT_BROWSERS_PATH` (it did not, for a long time: see below);
in CI it comes from `node node_modules/playwright-core/cli.js install chromium`,
so the browser matches the lockfile rather than whatever `npx` resolves.

A local server does not send the `netlify.toml` headers, so the
Content-Security-Policy you see locally is no policy at all.

## Two deploy targets, and only one of them can run the functions

`.github/workflows/deploy-pages.yml` publishes the repository to GitHub Pages;
`netlify.toml` configures Netlify. Most tools are fully client side and work on
either. **`court-translator` calls a Netlify function**, and it calls it by its
absolute address, `https://varnasr-experiments.netlify.app/.netlify/functions/court-translate`,
so the Pages copy translates too. The function calls Sarvam AI for translation
and Groq for refinement. `littlek` calls `/.netlify/functions/tts`
(Sarvam's Bulbul voice) by a relative path, so read-aloud works only on Netlify
and on littlek.in.

The API keys live in Netlify's environment and never reach a browser.
`api.sarvam.ai` and `api.groq.com` are therefore absent from `connect-src`
**correctly**, because a CSP governs the page and not the server. Do not add
them. Until 19 October 2026 the translate function answered every origin with
`Access-Control-Allow-Origin: *`, so any website could spend the keys from a
reader's browser; it now echoes only the site's own origins. CORS binds
browsers only, so a server can still call it directly.

**Both third-party APIs change under us, and nothing errors when they do.**
Groq shut down `llama-3.3-70b-versatile` on 16 August 2026; from then until 19
October every refinement failed and the page showed Sarvam's raw output with a
small note. It is `openai/gpt-oss-120b` now, Groq's named replacement, with
`reasoning_effort: "low"` and `include_reasoning: false`. Sarvam renamed the
text-to-speech field `target_language_code` to `language_code` and answers the
old name with a 400, which left every read-aloud button in the Class 1 app silent.
Check both models against console.groq.com/docs/deprecations and
docs.sarvam.ai when touching either function.

## The CSP is the thing to get right, and every way it is wrong is silent

Too tight and the script does not load, the chart does not draw, and only the
browser console says why. Too loose and the policy is decoration.

`scripts/check.py` pairs the policy against what the pages actually load, in
both directions. On 2026-09-22 the second direction found **19 allowed origins
the site references nowhere**: unpkg, the four Iconify hosts, Google Tag Manager
and three Google Analytics hosts, Carto basemaps, licensebuttons.net, and
`api.climatetrace.org`, left behind when the climate tool was split out into its
own repository. The policy went from 1,255 characters to 739. Each removal was
verified against the source rather than inferred from the tidiness of the list.

Two traps found while doing it, both worth not rediscovering:

- **`window.open` is a navigation, not a fetch.** `connect-src` does not govern
  it. A check matching a bare `.open(` reports
  `https://docs.new` in `littlek` as a violation, and it is not one.
- **`tessdata.projectnaptha.com` appears in no file and is load-bearing.**
  `court-translator` calls `Tesseract.createWorker('hin', 1, {...})` with no
  explicit `langPath`, so tesseract.js builds the traineddata URL inside the
  library. Remove the origin and OCR on scanned PDFs stops, with nothing on the
  page to show it. It is exempted in `ALLOWED_UNREFERENCED` with that reason,
  and a stale exemption fails too.

## flipbook was dead for as long as it existed, and the page rendered perfectly

An HTML parser ends a `<script>` element at the first literal `</script` in the
source, whatever the JavaScript around it thinks it is doing. `flipbook` builds
a standalone HTML file inside a template literal, and that template contains
script tags. One was escaped and the next was not:

```
<script>${lib}<\/script><script src="../js/dyslexia-font.js" …></script>
             ^^ escaped                                        ^^ not
```

So the browser ended the page's own inline script 10,417 characters in, leaving
an unterminated template literal inside an unterminated function. The block
threw `SyntaxError: Unexpected end of input` and **not one line of the tool
ran**: no controls, no book, no export. The markup rendered exactly as designed
and the only evidence anywhere was a single console line.

`scripts/check-inline-js.mjs` cuts every inline script where the browser would
cut it and asks node to parse the remainder. It needs no browser and no
network. Fault-injected against the real defect.

**Write `<\/script` whenever JavaScript emits a script tag.** The backslash
means nothing to JavaScript and everything to the HTML parser.

## Accessibility: 573 violations, and every one of them silent

`scripts/axe.mjs` walks the tree rather than a list, so a tool added tomorrow is
covered by existing. It audits at 1280x900 and 390x844 and fails on serious or
critical; moderate and minor print under `--all` and are deliberately not a
gate, because a repository that has never run axe goes red on its first run for
more than anyone can triage in a sitting, and a gate nobody can get green gets
deleted.

The first run, on 2026-09-23, found 573 serious or critical nodes and three
pages scrolling sideways on a phone. What they were:

- **274 form controls with no accessible name.** These pages were written as
  `<label>Text</label><input id="x">`, which looks right, reads right and
  associates nothing: a label binds to a control only by wrapping it or by a
  matching `for`. A screen reader announced every one of them as an unnamed
  edit field. `scripts/bind-labels.py` fixed 218 mechanically and named the
  rest by hand, including the rows `promise-costing` and `cost-benefit`
  generate, where ids cannot be unique and the name goes on the control.
- **295 nodes failing contrast, and one token behind almost all of them.**
  `--muted:#9ca3af` is defined identically in seventeen pages and measures
  **2.43:1** on `#fafafa`, a little over half the AA threshold. It is
  `#6b7280` now: 4.63:1 on `#fafafa`, 4.83:1 on white. The rest were white on
  the brand orange (2.14:1; the orange stays, the ink is what moved), white
  on the hyd-sir amber, and a subtitle at 85% opacity on the darkest alab
  subject fill, which came to 4.47:1.
- **Three pages wider than the phone**, every one a wide table. The fix is a
  scroll wrapper **plus** `min-width:0` on the grid items, and it does not work
  without both: a grid item's default `min-width:auto` lets its min-content
  size the shared track, so the wrapper is simply as wide as its table.
  Deliberately not `display:block` on the table, which fixes the layout and
  drops the table's semantics from the accessibility tree.

Two things about a local run that are not true of production. The local server
sends no headers, so `netlify.toml`'s CSP is absent and nothing is blocked by
it; `scripts/check.py` is what covers that and the two are not substitutes.

And **a run with no network is a failure, not a warning.** In a sandbox the
browser cannot reach a CDN, so a page is audited without the script that draws
half of it. That used to print as a warning above the score, and the warning was
not enough: this script reported sixteen incomplete loads, said OK, and CI then
found a contrast failure on `hyd-sir` that only exists once Chart.js has drawn
the list it sits in. `--red` was 4.67:1 on white and 4.27:1 on `--soft`, and
only a *selected* row puts `--soft` behind it, so it failed in a state the
degraded page never reached. CI has a network and sees no incomplete loads; an
offline run passes `--allow-degraded` and is told in as many words what that
result is worth.

To audit the CDN-dependent pages offline, stub the scripts by route rather than
trusting the degraded run: `chromium` with `ctx.route('**://cdnjs.cloudflare.com/**')`
returning a stub `Chart` is enough to make `hyd-sir` render its 199-row list,
and that is how the fix above was verified before pushing.

## The tool pages share one stylesheet, loaded after their own

Until 2026-11-12 each tool page carried its whole look in its own `<style>`
block, in a green and grey that matched nothing on the landing page, and on a
phone every one of them had the same four faults: a header that spent 140
pixels on a title and a subtitle wrapped mid-phrase, eight to twelve lines of
explanation before the first field, fields under 16px and about 30px high
(iOS zooms the page when a field under 16px takes focus), and the font button
floating over labels at the bottom left. The owner found it, not a check:
nothing scrolled sideways and axe was green.

`css/tool.css` now carries the look for the 26 pages on the common template
(`<header><div class="wrap"><h1>… <small>…</small></h1><nav>…`, `.lede`,
`.panel`). It is linked last in each page's `<head>`, so a rule in it wins
over the same selector in the page. It sets the landing page's palette and
type, 16px and 46px-high fields, and a first table column that stays in view
on a phone. `js/tool.js` folds `.lede` to two lines below 700px behind a
"Read more" button; without the script the text shows in full. The nav carries
`data-dyslexia-slot`, which is how `js/dyslexia-font.js` puts its button in
the band. `alab`, `littlek` and `court-translator` have their own
layouts and do not load either file.

A new tool page needs the four `<link>` lines before `</head>`, the attribute
on its nav, and `<script src="../js/tool.js" defer></script>`. Three things
went wrong in the sweep and are worth not repeating:

- **`flipbook` again.** Its only `dyslexia-font.js` tag is inside the template
  literal that builds the exported book, so a script tag inserted "before the
  dyslexia script" landed in the template with an unescaped `</script>` and
  cut the page's own script in two. `scripts/check-inline-js.mjs` caught it.
  The fold script goes before the page's real `</body>`.
- **A page's own button variants sit on the new fill.** `button.danger` is red
  text, which on the purple fill is 2.4:1; the stylesheet puts it back on
  white. axe caught it on three pages.
- **The custom properties are overridden, not replaced.** Each page still
  declares its own `--accent`; `tool.css` declares it again later. A colour a
  page writes as a literal, not through a token, keeps its old value.

## Link previews, search tags and the share row come from one file

`scripts/seo/tools.json` holds each tool's name and a one-line tagline.
`python3 scripts/seo.py` writes, from it, a block in every page's `<head>`
(canonical, Open Graph, Twitter card, JSON-LD) between `<!-- seo:start -->`
and `<!-- seo:end -->`, a share row just above the page's `<footer>` (WhatsApp with the text
prefilled, LinkedIn, X, Copy link; `"share_at": "end"` puts it before
`</body>` instead, which `littlek` needs because its footer sits
inside the control panel) between `<!-- share:start -->` and
`<!-- share:end -->`, and `sitemap.xml` and `robots.txt`. CI runs it with
`--check`, so do not edit inside those markers by hand.
`node scripts/seo/og-cards.mjs` renders the 1200x630 preview images into
`og/`, using each tool's doodle from its card in `index.html` and the fonts
vendored in `scripts/seo/fonts` (OFL). It fails if a name and tagline run into
the footer of the card. **Adding a tool means a row in `tools.json`, then both
scripts.**

Before 2026-10-12 none of the 21 tools had a preview image or a canonical
address, and only the home page had Open Graph tags, so a tool pasted into
WhatsApp showed a bare URL.

The canonical is `idealogworks.foo` for everything except the two apps that
own a domain: `littlek` names `littlek.in` and `alab` names
`alab.cloud`, which `netlify.toml` rewrites to them, and neither is in the
sitemap. The same files are also served at varnasr.github.io/Experiments, and
the canonical tag is what stops that copy competing with the Netlify one.

The JSON-LD blocks are `<script type="application/ld+json">`.
`scripts/check-inline-js.mjs` parses those as JSON rather than JavaScript;
before it knew the difference it reported all 22 as syntax errors.

## How it's built

`how-its-built.html` is the page that sets out how the tools are specified and
tested, for a reader judging the engineering. It sits at the root, not in a
folder, because a folder holding `index.html` counts as a tool. Its tags and
share row come from `scripts/seo.py` through the `pages` list in
`scripts/seo/tools.json`; it uses the home card for its preview. The landing
page links it from the nav, the Method section and the footer.

It says plainly that the owner writes the specification and chooses each
reference, and that much of the code is written with Claude. Keep that
sentence. `scripts/check.py` fails if the number of tested tools it states
differs from the `*/tests/core.mjs` files on disk, or if a suite is not
linked. When a tool gains a test suite, add it to the page. Its other figures
(171 faults injected, 573 accessibility failures) are dated history taken
from this file; change them only from a record here. The owner asked for it
to read plainly: no slogan title, no stat tiles, no sentence that ends on a
moral. Keep it that way when adding to it.

## The landing page is a notebook index, and what it says is checked

The landing page is the index of a working notebook. The portfolio, the bio and
the consulting practice are at idealog.works, which the page links, so the
landing page carries no Pinpoint Ventures contact line: `scripts/seo.py` writes
that line and the share row on the tool pages only.

The two children's apps, `alab` and `littlek`, carry no Pinpoint Ventures line
either, by the owner's decision of 25 December 2026. Their rows in
`scripts/seo/tools.json` say `"contact": false`; they keep the share row.

**Three sites, one job each, decided on 2026-11-12.** The owner has three
indexes and they had come to list each other's contents. This page lists the
working tools and nothing that has moved out. idealog.works lists the
ventures, the writing and the bio. openstacks.dev lists the open-source
repositories with their status labels. A thing is listed in full in exactly
one of them and the others carry a link. So the "Graduated" section that named
four moved-out projects is gone, and the opening paragraph says where such
work lives. Do not add a list of other projects back to this page.

Until 2026-11-10 the page said "Nothing you type in leaves your browser" and
"Four public APIs, and only four". Neither was true. `library-builder` sends the
ISBN or title to Open Library, `court-translator` sends the text of the
petition to Sarvam AI and Groq through the function, and the read-aloud in
`littlek` sends the sentence to Sarvam AI. The page now names each
of those and counts five public data APIs. Since 2026-11-12 that paragraph sits in
the Method section at the foot of the page: the owner found it unneeded in the
opening, and it stays on the page because the checks below hold it there and
because a reader pasting a petition should be able to find out where it goes. `scripts/check.py` holds it there:
a page that calls a function or Open Library must be named in the paragraph
that says what leaves the browser, every `connect-src` origin must be a named
data API or a listed exception, and the count in the tile and in the method
must equal the number the tools call. Ten faults were injected and each one
fails.

The tool count and the footer year are written into the HTML as well as by the
script, because a crawler or a reader without JavaScript saw "0 tools" and
"2025". The count is compared with the cards and the directories; the year is
the latest year on any card.

Each card has three panels: what it does, how it is built, and known limits.
The limits were drafted on 2026-11-10 from each tool's README, its own page and
this file, and **the owner has not yet read them against the tools**. Treat a
limit as a claim to verify when touching that tool, and change the card in the
same commit as the tool.

Each card also says the month the tool was first committed and the month it
last changed. `scripts/card-dates.py` reads both from git and CI runs it with
`--check`, so **after changing a tool, run it and commit `index.html`**. A
commit that touches more than four tool directories is a sweep (the share row,
the contrast token) and does not count as a change to any of them. The first
commit is exempt from that rule, because several tools have arrived
together in one commit. The check needs the full history, so the `checks`
job fetches it.

## The newer tools keep their arithmetic where a test can run it

`sampling-design/index.html` has two inline scripts. The first, `<script
id="core">`, is the arithmetic and touches nothing on the page; the second
reads the inputs and writes the output. `sampling-design/tests/core.mjs` cuts
the first block out and runs it under node, with no browser, against values
computed separately in Python and against a second PPS implementation written
in the test. Keep new arithmetic in the core block and add its reference value
to the test in the same commit. Thirteen faults were injected into the core
one at a time (the design effect, the finite population correction, the
response rate, a one-sided quantile, the stratum cap, certainty selections,
the second-stage probability, the seed) and the test fails on each.

Since 30 November 2026 its first example frame is real: rural households in
the 92 districts of Bihar, Jharkhand and Odisha, Census 2011, in
`sampling-design/data/census2011-rural-districts.csv`, written by
`tools/build_frame.py` from a GitHub scrape of the Primary Census Abstract
(pigshell/india-census-2011 at 68d0624). The script pins the file and stops
unless its district totals add to the published 24,95,01,663 households. The
page carries the CSV in its core block and the test checks the two are the
same. The invented 60-village frame stays as the second example.

`fiscal-incidence` is built the same way, with `fiscal-incidence/tests/core.mjs`
and eleven injected faults. One of them passed at first: with ten groups of
equal size, forgetting to divide group totals by population changes nothing,
so the test now carries groups of unequal size entered both ways. Its sign
conventions are the Commitment to Equity handbook's: a positive Kakwani index
means progressive for a tax and for a transfer.

Since 30 November 2026 `fiscal-incidence` opens on MoSPI's HCES 2023-24,
rural, by State/UT: MPCE without imputation as income and the imputed free
items (with minus without) as a transfer, weighted by the factsheet's
estimated rural households. The source is `fiscal-incidence/data/hces-2023-24-rural.json`
and the test checks every line of the example against it. Two limits are
MoSPI's, not ours: the with-imputation series is not tabulated by fractile
class (Final Report, para 3.1.4), so this is between-state incidence only;
and the factsheet gives households, not persons, by state, which puts the
weighted national means about 2% above MoSPI's person-weighted ones. Both
are said on the page. The invented ten-decile example stays as the second.

`trial-checks` follows the pattern too (`trial-checks/tests/core.mjs`, twelve
injected faults; Holm and Benjamini-Hochberg are compared with statsmodels).
Its first browser run passed every assertion with no stylesheet at all: the
page had been assembled by copying the first `<style>` block of
`sampling-design`, which after `scripts/seo.py` is the share row's style and
not the page's. Nothing failed except a 20-pixel overflow at phone width.
**Look at the screenshot, and when copying a stylesheet take the block that
contains `:root`.**

`mpi-calculator` is the fourth (`mpi-calculator/tests/core.mjs`, ten injected
faults, reference values in exact fractions). Removing its rounding tolerance
passed at first, because 1/6 + 1/6 is exactly 1/3 in floating point and the
example never falls short of a cutoff. **A tolerance needs a test built to
need it**: 0.7 + 0.1 + 0.1 + 0.1 is 0.9999999999999999, and that is what the
test now uses. Since 30 November 2026 its simulated example uses NITI Aayog's
twelve indicators and weights (14, 7, 7, 14, 14 and seven 4s, on a scale of
84) and three states, Bihar, Odisha and Kerala, each with a multiplier set so
that 100,000 simulated people have the headcount in NITI Aayog's "A Progress
Review 2023" (33.76%, 15.68%, 0.55%). The report's per-indicator state charts
were not used: their text comes out as two unlabelled bars per state and could
not be read reliably. The exact-fraction reference values were recomputed in
Python from the rows the new demo draws.

`causal-workbench` was split the same way on 2026-11-11: its linear algebra,
`olsCluster`, `demeanTwoWay`, the wild cluster bootstrap and the Goodman-Bacon
decomposition sit in `<script id="core">`, and the rest of the page uses them
as globals. `causal-workbench/tests/core.mjs` compares them with Python on
the two panels in `causal-workbench/tests/`. The bootstrap counts the sign
patterns that reproduce the original t, so its p-value is never zero; the
`wildboottest` package leaves them out, and the two differ by exactly 2/2^G.
A browser check of the staggered case first toggled the wrong control and
reported an empty decomposition table as a pass. **Assert that the thing
under test is on the page before reading anything else from it.**

Four more arrived on 2026-11-11 with the same split: `robustness-value`,
`care-valuation`, `anthro-zscores` and `rupee-converter`. Forty-seven faults
were injected across the four and each one fails. One passed at first: the
standard error of the care minutes was read from the wrong column and no
check looked at it.

`poverty-inequality` and `wage-gap` were split the same way on 30 November
2026. The poverty suite checks the measures against Pareto closed forms, the
two Lorenz fits by recovering known parameters, and the decile-based results
against PIP rows saved in `poverty-inequality/tests/pip-reference.json`
(retrieved 30 November 2026). That comparison found the one range ten decile
shares cannot see: a line in the poorest tenth. The United States in 2022 at
$3.00 gives 0% on the page and 1.4% in PIP, so the page now warns whenever the
headcount is under 10%. The warning quotes Bangladesh in 2022 at $3.00, where
the headcounts agree (6.1% and 5.9%) and the poverty gap does not (0.56% and
0.97%), because a South Asian case fits the site better and shows that a close
headcount does not make the other measures close. The wage-gap suite compares both regressions, HC1
errors and every decomposition with statsmodels 0.15.0 on
`wage-gap/tests/simulated-1500.csv`. statsmodels' `neumark` option returns the
same numbers as its pooled-with-dummy option, so Neumark (1988) without the
dummy is compared with numpy least squares. Fourteen faults were injected into
the poverty core and eleven into the wage-gap core, and each fails. One more
in wage-gap, scaling the intercept of the reference coefficients, passed, and
should: that intercept cancels out of every term. The bootstrap standard
errors in wage-gap have no outside reference. Since 30 November 2026 the wage-gap simulator draws
Indian regular wage earners: `SIM_FEMALE_SHARE` is the PLFS 2024 sample share
(12,362 of 46,760, unweighted) and `SIM_INTERCEPT` puts mean monthly earnings
at the defaults near the published Rs 22,891 and Rs 17,126. The test reads
those figures from `care-valuation/data/care-data.js`. Changing either constant
or the default penalty means regenerating `simulated-1500.csv` and the
statsmodels reference.

`regression-discontinuity` arrived on 30 November 2026 and is the one tool
here that is not MIT. Its `<script id="core">` is a JavaScript port of the
default path of rdrobust 2.1.1 (Python), which is GPL-3.0, so the directory
carries its own `LICENSE` (the GPL text) and says so in its footer, README and
landing card. The owner chose this over a clean-room rewrite. Do not copy code
out of that directory into an MIT tool. Only the sharp design with rdrobust's
defaults is ported: p = 1, q = 2, triangular kernel, `mserd`, `vce = "nn"` with
three matches, `masspoints = "adjust"`, `stdvars = True`. The suite compares
every number with `tests/rdrobust-reference.json` on seven data sets to 1e-8,
including two built so that the ten-distinct-values rule and the cap on the
bias pilot bind. Twenty-one injected faults fail it. Two clamps are untested
because nothing realistic reaches them: the range cap on the first pilot
bandwidth (it binds only below about eight observations) and the
ten-values floor on the bias pilot d (d always comes out wider). The page opens on `lok-sabha-2019-2024.csv`, built by
`tools/build_lok_sabha.py` from ECI report 33 for 2019 (the owner downloaded
it; ECI refuses automated requests, and its SHA-256 is in the script) and
for 2024 (via in-rolls/eci_results at c4d63a03). Match seats within a state:
three seat names (Aurangabad, Maharajganj, Hamirpur) exist in two states, and
a first draft that matched on the name alone paired the wrong seats. `senate.csv`
is rdrobust's own example data, cut to four columns, and stays as the second
example. To regenerate the
reference, install rdrobust in a scratch environment and rerun the cases the
test names; numpy draws the simulated fixtures, which are committed.

**Three of the four carry data, and the data is a snapshot.** None of them
calls an API from the browser, so `connect-src` did not change and the count
of public data APIs on the landing page is still five. Each loads a
`data/*.js` file that sets one property on `window`, and each test compares
that file with the source files beside it, so a hand edit to one and not the
other fails. To refresh: PLFS and CPI through the MoSPI connector, the PPP
factors from `api.worldbank.org`, then rebuild the `.js` file.

**The MoSPI connector returns TUS indicator 8 for All India only.** Every
state code comes back empty, for 2024 and 2019. The state minutes in
`care-valuation` were therefore computed from the unit-level file with
`care-valuation/tools/tus_minutes.py`. MoSPI distributes that file in Nesstar
format, which has no published specification; the script's docstring records
the layout it relies on. The script refuses to write anything unless its
all-India results equal the eight figures the connector returns, and its
output is byte for byte the `min` entries in `care-data.js`. The unit-level
file is not in the repository and must not be added: it is 899 MB and it is
row-level survey data.

**The wages are published figures, and the unit-level file says how few
workers some rest on.** `care-valuation/tools/plfs_cells.py` reads the PLFS
2024 person-level file and writes `plfs_cells.csv`: workers in the sample and
their hours, for each state and sex. The page divides a wage by those hours
and refuses a wage from fewer than 30 workers. Chandigarh's ₹200 and
Mizoram's ₹500 for women in casual work each come from one woman. The script
reproduces every regular wage to 0.02%; its casual wages are within 0.5%
except in one cell of 21 workers, where it is 5% from MoSPI's, so the page
keeps the published wages and takes only counts and hours from the file.

**Two choices in that script are the owner's to confirm.** Weights are MULT
as released. Dividing by NSC gives the same all-India figures and moves a
state's domestic minutes by at most 6. And the CPI join in `rupee-converter`
is the ratio of the two series' 2025 averages, 1.8985; whether MoSPI has
published a linking factor of its own was not checked.

**The 2019 side of `care-valuation` was added on 2026-11-12 and rests on
different files.** MoSPI's Nesstar file for the 2019 Time Use Survey has the
"time from" and "time to" columns empty on all 9,436,777 diary rows, and the
catalogue offers no other format, so no minutes can be computed from it. The
minutes come from the report instead: `tools/tus2019_report.py` runs
`pdftotext` over "Time Use in India-2019" and reads Statement 7.1 and Table
(3RSE)_State for 36 States/UTs, and stops unless the all-India figures equal
the four the connector returns. `tools/plfs_2019.py` computes calendar-2019
wages, hours and counts from the first-visit and revisit person files of the
2018-19 and 2019-20 rounds (Q7, Q8, Q1, Q2), with urban records at a quarter
of their weight, and stops unless its all-India quarterly figures are within
0.2% of MoSPI's regular wages and 2% of the casual ones; it reached 0.15% and
1.75%. Published PLFS wages for those years need `year_type_code=1` in the
connector call and come by quarter. `tools/build_2019.py` writes
`data/care-2019.js` from the two CSVs and the CPI file in `rupee-converter`.
Fourteen faults were injected into `change()` and the data file and each
fails. None of the source files is in the repository.

**What the comparison cannot carry.** The 2019 standard errors are the survey
office's and the 2024 ones are computed here ignoring stratification, and they
differ by a factor of about three at all-India level, so "clear of sampling
error" on the page is a guide. The 2019 wage cells count four urban visits and
the 2024 cells one, and state regular wages move with that: Delhi's for women
falls 45% in real terms and Himachal Pradesh's rises 48%. The owner was told
not to quote state regular wages. The 1.75% casual gap is largest for women in
July to September 2019 and its cause was not found.

`robustness-value` was chosen over Oster's delta because delta's reference
implementation is Stata's `psacalc`, which could not be run. Since 30
November 2026 the page opens on an Indian example: stunting on women's
schooling and drinking water across 34 states, from NFHS-6 (2023-24), in
`robustness-value/data/nfhs6-states.csv` (copied from how-india-lives at
618c11c; `data/README.md` gives the sources). The test refits it and holds it
to statsmodels and PySensemakr (`tests/nfhs6-reference.json`), and checks that
the bias formula, given rural consumption's two partial R² values, reproduces
the regression that includes consumption. That identity is exact for one
omitted variable, which is why it is a test and not a tolerance. PySensemakr
refuses alpha = 1 and needs plain floats and an array t; the point robustness
value is checked against the closed form. Darfur is the second example. Its
covariate t-statistics are derived from the bounds the paper reports, and the
README says so.

On 30 November 2026 the examples in the other simulated tools were given an
Indian setting, each labelled on the page as invented: Trial Checks (a made-up
scholarship for girls in rural schools), RCT Planner (three real Bihar
district names, invented households), Survey Audit (south Bihar place names
and GPS area, invented answers), Cost-Benefit (a made-up rural livelihoods
programme in Rs lakh) and Causal Workbench (simulated units are made-up
districts). No published figure was attached to any of them, because none
would have been true of the invented numbers. The Cost-Benefit label had never
shown: `compute()` set the status to "Done." after the example set its
warning, so the example now sets the warning after computing.

## The district explorer carries data for two states

`district-explorer` is labelled for the Indian Youth Congress, with its logo
and colours, at the owner's request (30 December 2026), and so it does not load
`css/tool.css` and carries no Pinpoint Ventures line (`"contact": false`). Its
link preview, `og/district-explorer.jpg`, was drawn without Chromium and shows
the logo; `og-cards.mjs` would replace it with the usual card.

`data/*.csv` are the record and `tools/build.py` writes `data.js` from them.
`tools/assemble.py` writes the CSVs from fact sheet text read by
`tools/parse_factsheet.py` and from three public compilations. What each
figure rests on:

- **Uttar Pradesh, both surveys.** The official IIPS compendiums, read from a
  public copy (github.com/Harshmalik017/NFHS); its India fact sheet is byte for
  byte the official file. The NFHS-6 values agree with a second, separate
  parser on all 13,950.
- **Punjab, NFHS-6.** github.com/nabinpatra007/nfhs6-district-data-india only.
  nfhsiips.in gives the district compendiums to a guest who leaves a name and
  phone number, which was not done. Checked against a second compilation on
  three indicators for all 22 districts and a third on 21 values for Barnala.
  **Compare it with the official Punjab compendium when somebody has it.** The
  compilation drops the brackets that mark a small sample and keeps one flag
  for both rounds, hence the dagger on the page.
- **Measures only in NFHS-5.** A compiled all-district table; its Uttar Pradesh
  values match the official compendium on 26 measures, and its women's literacy
  column does not, so literacy is left out.

## The calculators whose answers go into documents

From 24 December 2026 the tools whose results someone may put in a proposal or
a filing carry test suites too, in the same split. `rct-planner` came first,
because the power formula in the sibling deveconomics-toolkit repository had
dropped a factor of two for as long as it existed and reading the code did not
show it. Here the formula was right: an effect of 0.5 SD at 80% power needs 128
people in all, and the test pins that number. `tests/core.mjs` compares the MDE
with statsmodels' `TTestIndPower` to 3e-4 and the power to 0.006, the gap
between the page's central-t closed form and statsmodels' noncentral t;
clustered and binary designs are compared with `tests/make_reference.py`, the
same formula written separately with scipy. Ten faults were injected and each
fails, among them the per-arm factor of two, n for n-2 degrees of freedom,
attrition and take-up ignored in the sample search.

`cost-benefit` followed, checked against `numpy-financial` on its example
programme. Ten faults were injected and nine fail. The tenth, counting a
cumulative of exactly zero as paid back, passes because which way that goes is
a convention, and the test does not pin it. The triangular-draw fault passed at
first because the example range is symmetric about its mode; a skewed range now
catches it. A cash flow with two IRRs gets no IRR on the page, by design.

`statutory-interest` was third, and its test found a real defect on its first
run. **`new Date('2025-10-01')` is midnight UTC**, and the page then did its
arithmetic with local getters (`getDate`, `setDate`). East of UTC, India
included, the two agree. West of it the date lands on the evening before, so a
reader in the Americas saw the start of MSMED interest, every monthly rest and
every date in the other four tabs one day early. The totals in the default
case happened to match, which is why nothing showed. `toDay()` in the core
block reads a 'YYYY-MM-DD' string as local midnight, and the test runs the same
cases under TZ=UTC, Asia/Kolkata and America/New_York and requires identical
output. Any other tool here that mixes `new Date(string)` with local getters
has the same trap. Eleven faults were injected and each fails.

`compensation-calculator` (the motor accident calculator) was fourth. Its test
holds the page to Sarla Verma (2009) 6 SCC 121 and Pranay Sethi (2017) 16 SCC
680, both read in full on Indian Kanoon: the multiplier for every age from 15 to
70, the deductions, the prospects brackets, and the conventional heads on both
sides of each third anniversary of 31 October 2017. It also checks Sarla Verma's
own award, ₹8,64,870 in the judgment and ₹8,64,864 on the page, because the
judgment rounds the multiplicand first. That judgment's family was eight
including the deceased, so seven dependants; the README had said eight. The
Indian Kanoon copy of Pranay Sethi numbers its conclusions para 61, where SCC
has 59; the page cites SCC. Twelve of thirteen injected faults fail. Reading the
dates as UTC again passes, because the base date and the award date move
together; that was checked in a browser and is not a defect here.

`land-acquisition` was fifth. Its test compares the First Schedule award and
the section 30(3) additional amount with a separate Python version on four cases,
values the item 4(c) annuity in closed form, and checks each Second Schedule
amount and the conditions on it. The Act was read in full on Indian Kanoon. The
page had cited the Second Schedule one item short from item 3 on, because it
skips item 3 (developed land for urbanisation); the numbers now follow the Act.
Fourteen of fifteen faults fail. Reading dates as UTC passes for the reason it
did in the motor accident calculator, and a daylight-saving case holds the day
count to whole days.

A new tool's card gets its dates only after the tool has a commit, because
`scripts/card-dates.py` reads them from git: commit the tool, run the script,
commit `index.html`.

## The year page

`year-2026.html` is a dated record of what was added in 2026, written from the
commit history, linked from the footers of the landing page and How it's built.
Its tags come from `scripts/seo.py` through the `pages` list. It is fixed
history: do not add to it after the year ends, and do not restate its counts
elsewhere.

The menu link "2026 in review" on the landing page and How it's built is
temporary (the owner's request, 25 December 2026). A line of script beside each
menu removes it from 1 February 2027; delete the links and the scripts after
that. The footer links stay.

## Watch out for

- **`hyd-sir` moved out on 2026-09-29** to the SIR analyses hub, now Off the
  Roll at offtheroll.in/hyderabad/ (repository `INDIA-DATA`;
  forindia.netlify.app redirects there). `netlify.toml` 301s `/hyd-sir/*` to
  its explorer at offtheroll.in. The card on the home page links the hub. The mentions of `hyd-sir` further down this file are history.

- **A file code inferred from the old textbook cannot find the one that
  replaced it.** `alab` was confidently wrong twice, in opposite directions,
  about which book NCERT publishes for Class 8 Sanskrit. Both answers came
  from fetching `ncert.nic.in/textbook/pdf/<code>NN.pdf` with the code of the
  book already known about: `hhsk1` is Ruchira, `hsde1` is Deepakam; `hehd1`
  is Honeydew, `hepr1` is Poorvi. The old code returns a real PDF either way,
  so the check reads as confirmation and the new book stays invisible. The
  index of what exists is CBSE's own circular, Acad-48/2025 of 28 July 2025,
  not a URL pattern. The CBSE tab in `alab` now carries that circular, the
  per-subject comparison and `alab/tests/board.mjs`, which pins the two
  subjects where the app and the board disagree.

- **`web-push` 4.0.0 breaks both push functions, and no import style works on
  both majors.** `netlify/functions/push-cron.mjs` and `push-subscribe.mjs`
  do `import webpush from "web-push"`. Version 4.0.0 migrated the package to
  ESM and dropped the default export, so that line throws
  `SyntaxError: The requested module 'web-push' does not provide an export
  named 'default'` at module load, before any handler runs. Switching to
  named imports does not make it portable: on 3.6.7, which is CommonJS, node
  detects neither `setVapidDetails` nor `sendNotification` as a named export
  and the import throws the matching error. Both were tested, on node 22,
  against each version. `package.json` pins `^3.6.7`, so nothing pulls 4.x
  today; the hazard is a dependency sweep or a `web-push@latest`. Nothing in
  this repository exercises the push path, so it would fail silently and only
  a missing notification would show it. Bump the major and the two import
  lines in the same commit, and send one notification from the deployed
  function afterwards.

- **Inline event handlers work here only because `script-src` carries
  `'unsafe-inline'`.** Two of them, both in `library-builder`.
  Tighten that to a nonce or a hash and both stop firing with nothing on
  the page to show it. A check pairs the two, so the dependency cannot be
  forgotten.
- **Google Fonts spans two directives.** The stylesheet comes from
  `fonts.googleapis.com` under `style-src`, the font files from
  `fonts.gstatic.com` under `font-src`. Putting both in one is a common way to
  end up in a fallback typeface.
- **Do not add a `<meta http-equiv="Content-Security-Policy">` to a page here.**
  A browser enforces the intersection of the meta policy and the header, so the
  meta tag would quietly govern instead of `netlify.toml`, and the header would
  become invisible. No page carries one today and a check keeps it that way.
  The four sites split out of this repository each carry a meta tag *and* a
  header, and each of their CLAUDE.md files explains the hazard.
- **Sibling repositories inherited this CSP verbatim** when they were split out,
  which is how they each came to allow ten origins they never touch. If you
  change a shared origin here, check whether `india-development-indicators`,
  `climate-trace-india`, `sdg-progress-tracker` and
  `industry-conglomerates-database` need the same change.

- **The tool count is pinned now.** This file opened with "Twenty-three browser
  tools" while 21 directories held an `index.html` and `index.html` linked 21 of
  them. The 23 was the count of HTML files, which includes the landing page and
  `404.html`. `scripts/check.py` compares the two, because a number written in
  prose that nothing compares is how every repository here has drifted.

- **`court-format` presets carry only what each circular says.** A value a
  rule does not state is `null` and the document's own value is kept: Bombay
  prescribes font, size and inner and outer margins, and nothing else. Do not
  fill those in by analogy with the Supreme Court. Every preset quotes its
  source text on the page; add a court only with its notification in hand.
  The Supreme Court text is taken from two reproductions of the 5 March 2020
  circular, not from the Court's own copy. The quotation checklist is the only
  thing that makes a paragraph smaller: quotation *styles* are sized like body
  text, so unticking a paragraph leaves it at the text size.

  On 19 October 2026 the presets were read against their primary sources.
  Delhi and Gujarat match on every value, both dates and the scope, and
  Gujarat's exemption list and the two superseded 2025 circulars match as
  well. Bombay's specification matches, and the nulls are right: the circular
  prescribes no line spacing, no top or bottom margin and no size for
  quotations. Its quotation was off by one word and now reads "printing on
  the both sides of the paper", which is what the circular says.
  What could not be read is Bombay's two notification numbers and the date
  of 6 July 2021: the linked PDF carries the circular as text and the gazette
  notifications as page images with no text layer, and the circular itself is
  numbered No.Rule/P.1604/2021 and dated 14 July 2021. Whether P.1604/2021
  also numbers a notification of 6 July is outstanding and needs the gazette.

## The phonics path taught letters it had not taught yet

`littlek` holds a 162-lesson course. Its phonics path teaches
`s a t p i n` in module 2, and module 3 is called "First words to read" and
says six letters is enough to read real words. That is true: at, an, in, it,
sat, pat, pan, tap, nap, tin, tan, sit, pit, tip, pin, nip, and with two
sounds at the start, spin, spit, span, snap.

Module 3 did not use them. Every one of its five lessons drew on the full
word families, so a child who knew six letters was shown cat, van, fish and
bag, and the lesson that said "You know enough sounds to read a whole book"
handed him a book with c, h, m, r, b, g, d, o and e in it. Module 4 had a
milder version: `p4c` and `p4d` asked for whole words using f, b, j, l and u
before any of them were taught.

**Nothing failed.** The worksheet generated, the answers marked, the book
turned its pages, every check in this repository stayed green. The only way
to find it was to sit with a six-year-old who could not do it.

Fixed on 2026-10-19 by giving module 3 the set-1 words and captions it can
actually read, and moving the first book to module 4 as `p4f`, where every
word in it is inside `satpinckehrmdgo`. "bag" was the one word that had to
change. Lesson ids are unchanged, so saved progress still maps.

`littlek/tests/sequence.mjs` pins it, and runs in CI beside axe
because it needs the same browser. It checked this by letter, which is why the
five later books went unchecked; the section above carries what replaced it. It serves the repository itself, the
way `scripts/axe.mjs` does, so the workflow step is one command: a step
that backgrounds a server with `&` can hold itself open after the test
has finished, because the server inherits the step's stdout. It drives each lesson's own generator
rather than reading its word bank: the bank was never wrong, the lesson
reached past it, and a check written against the bank passes a lesson
written as `lsBlend(SET1.concat(FAM.at))`. That exact shape is one of the
five faults it was injected against, along with one untaught word in a
caption, one letter reverted in the book, the book moved back to module 3,
and a filter that empties a bank, which passes every "is each word allowed?"
test ever written because there is nothing left to fail.

A picture cue is not a word he reads. `p2c`, `p4a` and `p4b` ask only for the
first sound, so "elephant" and "ox" are fine there and the check leaves them
alone.

## The five later books reached past their stage too, and a letter check cannot see it

The module 3 fix below was checked by LETTER: `littlek/tests/sequence.mjs`
compared each word against `satpin`, then `satpinckehrmdgo`. That works for
modules 3 and 4 and stops working at module 5, which finishes the alphabet.
From `p5e` on every letter is taught, so a letter check passes everything, and
the five later books were never checked by anything.

All five reached past their stage, in the same way module 3 had. The module 7
book, whose whole subject is sh and ch, opened on "A ship is on the sea" and
closed on "The ship sails on": `ea` and `ai` are module 10. The module 9 book
had "flew", "bird" and "rain". The module 8 book had "birds" and "took". And
"Dad and Sam got home" put a magic e in a module 4 book, six modules early.
Twelve words across six of the eight books. Nothing failed, every check stayed
green, and the books turned their pages.

**So the unit is the grapheme now, not the letter.** The test carries a list of
multi-letter spellings with the module that teaches each (`sh ch th ng ck` at
7, `ee ea oo ai ay oa ow` at 10), a list this path never teaches at all, magic
e as a word shape, and a final y as a vowel. `TRICKY_WORDS` are exempt, which
is how decodable readers are normally built: a handful of sight words buys
readable sentences. The comprehension questions are not checked, because an
adult reads those.

Three things about that check are worth not rediscovering:

- **It has to look for spellings whose letters are all taught.** "bird" is
  b-i-r-d, every one a module 5 letter, and it is still not readable, because
  `ir` is one sound no lesson gives him. A segmenter alone passes it.
- **Overlapping spellings must be resolved longest-first.** "near" is n + ea +
  r. A first version searched for substrings, found the `ar` lying across the
  `ea`, and failed a correct module 10 word. Segment left to right and take
  the longest match at each position, from the taught and never-taught lists
  together.
- **Blends and the -s ending are deliberately not modelled.** Both are taught
  later than some books use them ("swims" in a module 7 book, "digs" before
  module 12), and both are made of letters he already has, one sound each.
  Flagging them fails almost every reader here and says nothing about whether
  a child can read it.

Six faults were injected and each fails: the module 10 team back in the module
7 book, the magic e back in the module 4 book, the r-controlled vowel, a final
y, a stage dropped from three books to one, and an emptied book bank. The
first three are the original text restored, which is what shows the check
would have caught the real thing.

**Every stage has at least two books now, and the word-count floors hold it
there.** `lsBook` picks one at random, so `digraph`, `blend`, `magic_e` and
`teams`, holding one book each, handed back the same story every visit. Eight
books were added, two to each of those four, taking the course from 8 books to
16 and from 48 pages to 96. The floors in `MINIMUM` are set at about four
fifths of what each lesson yields, and the counts are deterministic because 25
runs of a generator exhausts its bank, so a stage falling back to one book
loses about a third of its words and fails.

## Neither child is named, on the site or in these files

Decided by the owner on 2026-11-12. The two family apps are "Little K Learn
& Play" (`littlek/`, littlek.in) and "A Lab" (`alab/`, alab.cloud). Inside
the Class 1 app the name is typed once into the Name field and kept on the
device under `lk-student-name`; the stories and sums read it from there as
`KID`, and use a stock name until one is typed. Storage keys are `lk-…`. The
first lines of the page's script move progress saved under the old prefix
across, and a backup saved before the change still restores.

The two old folder names are written in exactly two redirect rules in
`netlify.toml`, which keep shared links working, and nowhere else.
`scripts/card-dates.py` reads a renamed folder's old name from git. The names
are still in the commit history; rewriting it is the owner's decision and has
not been taken. Do not write either name in a file, a commit message or a
pull request.

## Six thousand lines stopped being checked, and the app ran the same

`"use strict"` is a directive only while nothing but string literals comes
before it. One statement above it and the whole script is sloppy again, with
nothing to show for it: a mistyped name makes a global instead of throwing,
and `this` in a plain function becomes window.

`littlek` lost strict mode that way. The storage migration that moves progress
from the old key prefix was added above the directive, so from then until
1 December 2026 the 6,000 lines below it ran unchecked. Every check in this
repository stayed green, the page rendered, all 162 lessons generated. The
directive is the first statement again and the migration sits under it.

`scripts/check-inline-js.mjs` pins it, and lets node do the parsing, because
reading the text means knowing a brace in a regex from a brace in a block. Two
questions: is the directive at the script's top level, which is true only when
everything before it parses on its own; and is the script actually strict,
which `with({}){}` answers, since it is a SyntaxError in strict mode and legal
outside it. **A hand-written scanner got this wrong in the obvious way.** The
first version reported `regression-discontinuity`, where `'use strict'` is the
first statement inside `const RD = (() => { ... })` and is a correct
function-level directive.

Four faults were injected. A statement above the directive fails. A
function-level directive does not, which is the false positive above. The
unescaped `</script` the file already caught still fails. Deleting the
directive outright does not fail, on purpose: no directive means none was
intended, and the check finds a directive that is not working rather than the
absence of one.

Restoring it was verified in a browser, because six weeks of sloppy mode is
long enough to write code that needs it: all 162 lesson generators run and
return questions, the worksheet marks, flashcards open, the course map lists
71 modules, and a lesson, the daily five and Surprise me all render. Strict
mode was confirmed from outside the script by reading `.caller` on one of its
functions, which throws a TypeError only when the function is strict.

## A Lab's subject ledes counted their own chapters wrong

The lede above each subject's chapter list is the first thing a reader is
told about that subject, and three of its claims had stopped being true.
The Sanskrit lede said "The twelve lessons are listed" against a list of
thirteen. It named four grammar sections of the six that exist, and Hindi
named four of its eight. Both ended by saying the grammar sections "carry
the drills", which was true only while the lessons had no questions of
their own; `LESSON_BANK` gave them all some and the sentence stayed.

Underneath those was the defect that caused them. `lesson:true` is
authored on 13 Sanskrit rows and 10 Hindi rows, and it never reached the
app: the chapter maps in `SUBJECTS` rebuild each chapter from an explicit
field list, and `lesson` was not in it. So the line under the book name
that reads "10 lessons + 8 grammar" could not render at all. It was
keyed off `!c.bank`, a proxy that worked only while the lessons had no
bank, so after `LESSON_BANK` every subject counted nought lessons and the
line always fell through to "N chapters". Nothing threw, every suite
stayed green, and the two numbers never met.

The counts and the grammar list are read off `S.chapters` now, by
`langLede` in `renderLearn`, and `NUMWORD` runs to twenty because the
chapter lists run past ten. Two Sanskrit grammar titles carry commas of
their own, so the list is joined with middots: comma-joined it reads as
nine sections rather than six.

`alab/tests/lede-counts.mjs` holds prose and data together. It builds the
phrase it expects from the chapter list and fails when the page does not
carry it, for the typed ledes as well: Science claims thirteen chapters
and six set in the September paper, Maths fourteen, Social Science
fifteen, CT and AI four AI chapters, and each is derived rather than
read. It also compares `HIN` and `SKT` against `SUBJECTS` directly, so
the flag going missing between the source rows and the chapter map fails
on its own, and checks that a lede promising questions behind every
chapter or a mind map on every chapter is telling the truth. `CLAIMS`
names every subject, so a new one fails until somebody decides whether
its lede states a count. Fault-injected four ways: the dropped flag, the
old typed Sanskrit lede, a grammar list cut short, and a chapter added to
Science with the typed count left behind.

## Maths set 250 questions and asked for no working

`MATH_BANK` held 250 questions across all fourteen chapters of Ganita
Prakash, in four types: `mcq`, `num`, `fill` and `tf`. Not one `short`,
not one `ar`, not one `match`, while every other subject had them.
`MARKS()` already priced a `short` at `q.m` marks and `LINES()` already
ruled `max(3, 2m)` lines for one, so the worksheet and the mock paper
had been ready for them for as long as the generator existed and the
bank had never supplied any. A child revising Maths here answered 250
questions and wrote out a method for none of them, which is most of what
the paper asks for and all of what the method marks are.

Fifty-three were written on 24 December 2026: 21 assertion and reason,
28 written answers (two in each chapter, one at 3 marks and one at 2) and
4 matching, which takes Maths to 303. **Every figure in them was checked
by computation before it was written**, 39 assertions in a throwaway
script, each printing `ok`: that 2352 is 2&#8308;&middot;3&middot;7&sup2; and
needs a 3 to reach 84&sup2;, that the cube root of 2744 is 14 and its surface
1176, that 1984 is MCMLXXXIV, that bells at 9, 12 and 15 minutes meet again
at 180, that a 20% markup followed by a 20% discount leaves 96, that 9&sup2; +
40&sup2; = 41&sup2;, that Euler holds for five named solids, that 24, 0, 56, 24,
144, 8, 24 has mean 40 and median and mode both 24, and the rest. A written
answer states its working, and a worked figure that is wrong teaches the
wrong method with more conviction than a wrong option ever could.

Two conventions those entries follow, both already in the file and easy
to break. The rupee is `&#8377;` and nothing else, in all 79 places it
appears; no `&#x20B9;`, no literal sign. And an apostrophe inside a
single-quoted string is the
defect `check-inline-js.mjs` exists for, so the prose here avoids the
possessive rather than escaping it: `Euler relation`, not the other.

## The assertion and reason questions all had the same answer

An assertion and reason question offers four options and the board uses
all four. Counted on the live page on 24 December 2026, before this
change: 77 of them in the bank, of which **76 answered either (a) or (c)**.
Option (b), both true with the reason not explaining the assertion, and
option (d), a false assertion beside a true reason, had never been used
in any subject at all. Hindi answered (a) eleven times out of eleven and
Sanskrit twenty-six out of twenty-six.

Every one of those questions is correct on its own terms, which is why
nothing had reported it: the pattern exists only across them. A child who
finds it scores well here and badly in the hall, which is the opposite of
what the app is for. The two unused options are also the two that teach
the most, because (b) is the whole point of the form: two true statements
need not be an explanation of each other.

Maths now answers (a) 13 times, (b) 3, (c) 3 and (d) 2, and Science, which
had 29 at (a) and 8 at (c), gained four more: two where a definition is
offered as a reason and explains nothing, and two where a true rule
contradicts a plausible assertion. `alab/tests/ar-spread.mjs` holds it
there. It fails when a subject with eight or more of these sits on one
option, when a subject with twenty or more uses fewer than three, and
when any one of the four options is the answer to nothing anywhere in the
bank, which is the state the whole thing was in. Hindi and Sanskrit sat in
its `EXEMPT` table until 29 December 2026, with the reason written out;
both were given a spread that day and the table is empty, as the section
further down records. **An exemption that is no longer needed fails too**,
so the list cannot outlive the problem.
Fault-injected three ways: dropping both new sets, so (b) and (d) vanish
from the bank; dropping the Science set alone, so a 37-question subject
is back to two options; and putting a subject back into `EXEMPT` once it
has a spread, so the check prints the reason it is cancelling.

**The suites could not find the browser they launch.** Each carried its own
copy of a scan for `chromium*/chrome-linux/chrome` under `/opt/pw-browsers`,
and the binary is at `chromium-1243/chrome-linux64/chrome`, so every copy
returned nothing and every suite ran on the `undefined` fallback, which
works only because `PLAYWRIGHT_BROWSERS_PATH` is set in this sandbox. A
locator that never locates is worse than none, because the comment above it
said a hardcoded build number had already been a bug once.

**There is one locator now**, `scripts/chromium-path.mjs`, and `check.py`
fails on any other file under `*/tests/` that mentions `chrome-linux`. Import
`chromiumPath` from it rather than writing the scan again; the ten copies
were the defect, not the paths in them.

## English had no Check the book notes, and it is the subject that needs them

`CHECK_DATA` carried 25 notes across Science, Maths, Hindi, Social Science
and Computational Thinking, and nothing for English or Sanskrit. English is
the subject where a school guide is most often confidently wrong, because
its rules are handed down rather than looked up, and it is the one where a
correction can be settled against a named reference grammar instead of
argued about. Eight notes were written on 24 December 2026, one per chapter,
which takes the file to 33 keys and English from 0 of 8 chapters to 8.

What they say, and the source each rests on:

| chapter | kind | the correction |
|---|---|---|
| 1 Tenses | wrong | English marks two tenses on the verb and has no future inflection, so `will` is a modal like `can` and `must` (Huddleston and Pullum 2002; Quirk et al. 1985). Hindi जाऊँगा is the contrast. |
| 2 Active and passive | contested | The passive does work the active cannot, and the guides that forbid it repeatedly misidentify which sentences are passive (Pullum, *Language &amp; Communication* 37, 2014). |
| 3 Direct and indirect | thin | Backshift is the reporter's choice rather than a rule, and the table breaks on `must`, `ought to`, `had better` and `used to`. |
| 4 Determiners and prepositions | wrong | The no-final-preposition rule is datable: Dryden objected in 1672, Lowth's grammar of 1762 carried it into schools. Also a and an go by sound. |
| 5 Subject-verb agreement | contested | The collective-noun rule is a choice between British and American standards, and "none is always singular" is a nineteenth-century notion (*Merriam-Webster's Dictionary of English Usage*, 1994). |
| 6 Punctuation | wrong | A comma marks structure. Putting one wherever you would breathe is the most expensive thing taught in the chapter. |
| 7 Vocabulary | thin | Synonyms are not substitutes, and `prepone` is in the OED, marked as most frequent in Indian English, with examples from 1913. |
| 8 Writing | thin | The box, the capitals and the word count are the marking scheme rather than English. `Yours faithfully` against `Yours sincerely` is a real convention and is marked both ways. |

**One claim was dropped for want of a source.** The draft said that three of
the four sentences Strunk and White give as passives are not passives. That
figure could not be confirmed from the Chronicle essay of 17 April 2009 or
from Pullum's own pages, so the note says instead that the guides
misidentify passives, which is the 2014 paper's own finding, and cites both
pieces. The date and title of the Chronicle essay were confirmed; the count
was not, so it is not on the page. **A figure that could not be read is left
out rather than softened into prose that implies it.**

Two mechanical things caught while writing it:

- **A `CHECK_DATA` entry that ends `]` with no comma breaks the whole
  script.** The Social Science block before the new one closed that way,
  because it had been the last entry in the object, so inserting after it
  produced `SyntaxError: Unexpected string` at the next key.
  `check-inline-js.mjs` caught it; the page would otherwise have rendered
  with every script below that point dead. Leave the trailing comma in when
  adding a block at the end.
- **`mind-render.mjs` pins the entry count per subject** in `CHECKS`, and a
  subject absent from that table means zero. Adding the notes failed it at
  `got 8` against the pinned `0`, which is the check doing its job. It is
  `eng:8` now, and fault-injecting a renamed key fails it at `got 7`.
  Sanskrit was absent from the table and had no notes for its 19 chapters;
  it is `skt:19` now, and the section at the end of this file records that
  pass.

Verified in a browser at 390x844: all eight panels render inside the English
Learn tab with their kind label, the book's wording, the correction, the exam
line and the source line, the Check the book index at the head of the tab
lists them, there are no page errors and no sideways scroll.

## English asked him to write two things in 145 questions

The same defect as Maths, in the subject where it costs most. `ENG_BANK`
and `ENG_BANK2` held 145 questions: 88 multiple choice, 27 fill in the
blank, 16 true or false, 12 matching and **two** written answers. No
assertion and reason at all. A subject whose whole paper is writing was
being revised almost entirely by picking an option.

Counted across the bank on 24 December 2026, before this change, three
subjects had no assertion-reason question: English, Social Science and AI
and Thinking. English also had the thinnest written half of any subject,
two answers against Science's 45 and Maths's 28.

`ENG_BANK3` adds 24: eight assertion-reason, one per chapter, and sixteen
written answers, two a chapter at three marks and two marks. English goes
from 145 to 169, `short` from 2 to 18, `ar` from 0 to 8. Each assertion
and reason is decidable from the Check the book note for the same chapter,
so the two layers teach the same grammar: the modal `will` against a tense
form, a passive with no `by` phrase, backshift as the reporter's choice,
`an hour` by sound and not by letter, agreement across an intervening
phrase, the comma as structure, collocation against the synonym list, and
`Yours faithfully` against `Yours sincerely`.

**The eight answers are spread across all four options by design** (a:3,
b:1, c:2, d:2), because `ar-spread.mjs` holds a subject at eight or more to
more than one option, and because the rule the form exists to teach is that
two true statements need not explain each other. Chapter 6 is the (b): the
comma pair does change the meaning, and the comma being a common mark has
nothing to do with why.

Verified in a browser at 390x844: twelve English worksheets produced
assertion-reason in three of them and ruled answer blocks in all twelve, up
to seven blocks in one sheet, with no page errors and no sideways scroll.
Before this the generator could produce neither form for English, although
`MARKS()` and `LINES()` had priced and ruled both since they were written.

The assertion-reason gap in Social Science and AI and Thinking was closed the
same day, in the section below, and the Maths gap in Check the book two
sections down.

## Every subject can now set an assertion and reason

Counted on 24 December 2026, Social Science had 277 questions and not one
assertion and reason, and AI and Thinking had 79 and none. `SST_BANK3` adds
fifteen, one per chapter, and `CT_BANK2` adds five, one per chapter. Social
Science goes to 292 and AI and Thinking to 84, and all seven subjects now
carry the form.

**Spread by design, as in English and Maths.** Social Science answers (a)
four times, (b) four, (c) four and (d) three; AI and Thinking (a) twice and
each of the others once. Across the whole bank the form now answers (a) 88
times out of 127 against 76 of 77 at the start of the day, with (b) and (d)
used 21 times between them where they had never been used at all.

Four of the fifteen Social Science reasons are false statements a student is
likely to believe, which is the useful kind: the Tropic of Cancer put in the
southern hemisphere, the Rajya Sabha able to pass a motion of no confidence,
the Supreme Court as the court of first instance in criminal cases, and 1707
as the year the Mughal empire was overthrown in a battle. Two assertions are
false the same way: that the Congress of 1885 demanded complete independence,
and that most Indians now live in towns.

Figures and dates used, all of them checkable: the Permanent Settlement of
1793; Aurangzeb's death in 1707; Shivaji crowned at Raigad in 1674; the
Lahore session of December 1929 and 26 January 1930 observed as Independence
Day; Article 326 and the voting age lowered from twenty-one to eighteen in
1989; Part IVA and Article 51A added by the Forty-second Amendment in 1976;
and the urban share of the population at 31.2 per cent in the 2011 Census
against 17.3 per cent in 1951.

Verified in a browser at 390x844: fourteen Social Science worksheets
produced the form in ten of them and fourteen AI and Thinking worksheets in
nine, each with the four options printed, no page errors and no sideways
scroll.

## Maths had corrections for two chapters out of fourteen

`CHECK_DATA` covered Maths at chapters 3 and 9 and nowhere else, which is the
subject where a correction is cheapest to check: the claim is arithmetic, and
arithmetic can be computed rather than argued about. Twelve notes were written
on 24 December 2026, taking Maths to 14 of 14 and the file to 45 keys.

Every figure in them was computed before it was written, 27 assertions in a
throwaway script, each printing `ok`: that both 5 and minus 5 square to 25 and
(minus 2) cubed is minus 8; that 3&#8309; divided by 3&#8308; is 3, which is
where a&#8304; = 1 comes from; that half of (a plus a) times h is the
parallelogram's own area, which is the inclusive trapezium definition's
argument; that 1234 and its digit sum 10 leave the same remainder on division
by 3, and 2728 has alternating sum minus 11 and equals 11 times 248; that
12 divided by 6 is 2 while 12&divide;2 plus 12&divide;4 is 9, and (3 plus 4)
squared is 49 while 9 plus 16 is 25; that a fare of 50 plus 10 a kilometre
gives 70 at 2 km and 90 at 4 km, so twice 70 is not 90; that 100 times 1.2
times 0.8 is 96, and 1 minus r&sup2;/10000 is below 1 for every r above nought;
that ten workers at 12 days and twenty at 7 give products of 120 and 140;
that Euler's F plus V minus E is 2 for a cube, a square pyramid, a tetrahedron,
a triangular prism and a pentagonal prism, and **0** for a square picture
frame with 16 faces, 16 vertices and 32 edges; that the innings 24, 0, 56, 24,
144, 8, 24 have mean 40 against a median and mode of 24, with five of the seven
below the mean; that n&sup2; + n + 41 is prime for every n from 0 to 39 and is
41&sup2; at n = 40; and that a 1 by 11 rectangle and a 6 by 6 square share a
perimeter of 24 with areas of 11 and 36, against about 45.8 for the circle.

Six are `wrong`, five `thin` and one `contested`. The contested one is the
trapezium: Indian school books use the exclusive definition and the paper will
be set from it, the inclusive definition is held by others and is not a
mistake, and the same word names a different shape in British and American
usage, which matters the moment a reader looks anything up online.

**The book field states the rule as it is taught, not as the chapter prints
it.** *Ganita Prakash* has not been read here, so a note that purported to
quote a chapter would be inventing a quotation. The existing `math3` note set
that precedent, and the twelve follow it: each argues with the standard
school formulation and says where the formulation is loose, and several say in
as many words that the chapter is right to make the distinction it makes. For
the same reason `src` is mostly the computation itself
(`Check: 100 &times; 1.2 &times; 0.8 = 96`), which a child can redo, rather
than a book citation nobody opened.

AI and Thinking, Science and Social Science were all closed the same day, in
the three sections below, Hindi's grammar chapters in the fourth, and the rest
of Hindi in the last. Sanskrit was closed on 29 December 2026, in the last
section of this file, on the owner's instruction to go ahead without a native
reader.

## AI and Thinking had one correction out of five chapters

The one it had was chapter 4, on the face-recognition study, which the
handbook describes accurately and vaguely. Four more were written on
24 December 2026, taking the subject to 5 of 5. None of them is `wrong`:
three are `thin` and one is `contested`, because the handbook's AI chapters
are not making false claims. They are making one-sided ones.

- **Chapter 1, computational thinking.** The handbook teaches six skills. The
  number is a choice. Jeannette Wing's three-page article in *Communications
  of the ACM* 49(3), March 2006, which made the phrase current, gives no list
  of six, and the ISTE and CSTA operational definition of 2011 introduces its
  characteristics with the words "including, but not limited to", which is a
  drafting choice that says the list does not close. The note tells the child
  to learn the handbook's six and to expect a different list elsewhere.
- **Chapter 2, the project lifecycle.** Six stages, each given one line, when
  the second eats the project. The note says why (real data arrives with
  missing values, duplicates and wrong entries, and a person has to find every
  one), that the loop's usual direction is backwards to the data, and that
  stage one has an exit the diagram does not draw: fixed rules, when the thing
  does not need AI.
- **Chapter 3, applications.** Every item is real and not one failure is
  named, so the chapter reads as though the open question were where to apply
  AI next. The note gives Watson for Oncology against the first item on the
  list: STAT's reporting of 25 July 2018 on IBM's internal documents, the
  training on hypothetical cases rather than patient records, IBM's dispute of
  that account, and the audit at MD Anderson. Nobody was hurt, which is the
  point: what caught it was documents and an audit rather than the sales
  material.
- **Chapter 5, ethics.** The chapter gives four good questions to ask before
  sharing anything and stops before the answers. India has them. The note
  carries section 9 of the Digital Personal Data Protection Act, 2023, read
  off the Gazette text: verifiable parental consent before processing a
  child's data, no processing likely to have a detrimental effect on a child's
  well-being, and a flat prohibition on tracking, behavioural monitoring and
  targeted advertising directed at children, which is not something a parent
  can consent to. A child is anyone under eighteen (section 2(f)), the
  Schedule puts the penalty at up to two hundred crore rupees, and sections 11
  to 13 answer the chapter's own last two questions. It also says the Act
  exempts government bodies more widely than companies, and that the duties
  are being switched on in stages under the 2025 Rules, so an app tracking a
  child today is not necessarily breaking a rule that has begun.

**One claim was cut after it was written, and the way it failed is the lesson.**
A search summary reported that IBM's CRISP-DM documentation says the modelling,
evaluation and deployment phases matter less than understanding and preparing
the data. Fetching the page showed the sentence is conditional on one example,
a money-laundering project with no modelling goal, and says "might be less
relevant" there. The claim in the note became what the page does say in
general, that the sequence is not strict and most projects move back and forth
between phases. **A search result that paraphrases a source is not the source.**
No percentage for the time data preparation takes is quoted anywhere in these
notes, because the figure everyone cites traces to one survey of a few dozen
data scientists and the note is stronger without it.

Two of the six citation URLs were dead on the first write: the ACM page answers
403 to anything automated and is paywalled anyway, so Wing's paper is cited at
the free copy Carnegie Mellon serves, and a guessed IBM docs path answered 404.
**Fetch a citation URL before committing it**, which is the same rule
allthegoodstuff learned from a seller's deleted blog post.

## Science had notes for seven chapters out of thirteen

`CHECK_DATA` covered Science at chapters 2, 3, 4, 5, 10, 11 and 13. The six
written on 24 December 2026 close it: 1, 6, 7, 8, 9 and 12, taking Science to
13 of 13 chapters and 15 entries, and the file to 51 keys.

Three of the six are the kind of error no answer key catches, where every
sentence in the chapter is right and the picture a reader assembles from them
is not.

- **Chapter 1, the scientific method.** The chapter sets out a recipe:
  a testable question, a hypothesis, change one thing, observe, record, infer,
  share. Every step is real and the arrow between them is invented. The NRC's
  *A Framework for K-12 Science Education* (2012), the report behind a
  generation of science syllabuses, calls the notion of "a single scientific
  method of observation, hypothesis, deduction, and conclusion" a myth
  "perpetuated to this day by many textbooks" and **fundamentally wrong**, and
  puts eight practices in its place, plural on purpose. The note keeps the
  chapter's fair-test rules, which are sound, and says why the recipe is worth
  arguing with at thirteen: a child who believes it writes a hypothesis into
  the report afterwards to make the write-up look right.
- **Chapter 7, the particulate nature of matter.** Heating moves the particles
  further apart and does not make them bigger, and the space between them holds
  nothing rather than air. Both misconceptions are documented in Driver,
  Squires, Rushworth and Wood-Robinson, *Making Sense of Secondary Science*
  (Routledge, 1994).
- **Chapter 12, How Nature Works in Harmony.** The title fights the chapter,
  which already says a web is tough and that pulling one species out can still
  ripple. The note rests on Frank Egerton's history of the balance of nature
  (*Quarterly Review of Biology* 48, 1973, 322 to 350) and on the snowshoe hare
  and Canada lynx, whose ten-year cycle is the standard illustration of balance
  and is in fact what the system does rather than a disturbance of it.

The other three are `thin`: chapter 6, where the pressure at a depth is set by
depth, density and gravity and by nothing else (ten metres of water gives
about 98,000 Pa whatever the vessel, which is the hydrostatic paradox and the
reason a dam is thick at the bottom); chapter 8, where an element cannot be
broken down *chemically* and stars do it all day, with B2FH 1957 for where the
elements came from; and chapter 9, where a saturated solution is a dynamic
equilibrium rather than a liquid in which nothing is happening.

**Two citation decisions.** `Pickett and White (1985)` was considered for the
chapter 12 note and **not used**, because the citation could not be confirmed;
Egerton carries the claim instead. And the two DOIs resolve (doi.org answers
302 to the publisher) but both publishers answer **403** to a fetch, so the
B2FH link points at Caltech's copy, which the authors' own institution serves
at 200, and the Egerton entry carries its DOI as text with no link, which is
how the existing IPCC and Brahmagupta entries are written. A 403 from a
publisher is bot protection and not a dead link, but a link a reader cannot
open is not worth printing.

Hindi was closed later the same day and Sanskrit on 29 December 2026, both in
sections further down this file.

Verified in a browser at 390x844: all six panels render in the Science Learn
tab with their kind label, the book's wording, the correction, the exam line
and the source line, the index lists all thirteen chapters, there are no page
errors, no unrendered entities and no sideways scroll. `mind-render.mjs`
failed first at `sci: 9 check-the-book entries (got 15)`, which is the pin
doing its job, and `CHECKS` is `sci:15` now.

Note that the index reads 2 to 7, then 1, then 8 to 13. That is not a defect
of these notes: `checkIndex` walks `CHAPTERS` (the examinable six) and then
`BEYOND.science`, which lists chapter 1 first, so the Learn tab has always
ordered itself as the paper's six and then the rest.

## Social Science had notes for seven chapters out of fifteen

`CHECK_DATA` covered Social Science at chapters 3, 5, 6, 11, 12, 13 and 15.
The eight written on 24 December 2026 close it: 1, 2, 4, 7, 8, 9, 10 and 14,
taking the subject to 15 of 15 chapters and 22 entries, and the file to 59
keys. Four kinds of note came out of it.

**Where the chapter states a live research question as settled.** Chapter 1
gives the resource curse as a pattern; the note gives the measurement
objection, which is that resource exports as a share of GDP measures how small
the rest of the economy is rather than how much is in the ground, and lands
where van der Ploeg's survey (*Journal of Economic Literature* 49(2), 2011) and
Mehlum, Moene and Torvik (*Economic Journal* 116(508), 2006) land: either
outcome is possible and institutions decide which. Chapter 4 says
deindustrialisation was "deliberate"; the note keeps Bairoch's figures (about a
quarter of world manufacturing output in 1750, about 2 per cent by 1900) and
says the policy-versus-mechanisation split is still argued over, so one word
settles a question that is not settled. Chapter 7 gives four factors of
production; Marshall, who is where the fourth comes from, wrote in *Principles
of Economics* (1890), Book IV ch. 1 that it "seems best sometimes to reckon
Organization apart as a distinct agent", and a few lines later that in one
sense there are only two agents, nature and man.

**Where a definition carries an assumption.** Chapter 14 asks what a city is
and never says how India decides. The Census counts a statutory town (a state
has given it a municipality) and a census town (population at least 5,000, at
least 75 per cent of the **male** main working population in non-agricultural
work, density at least 400 per square kilometre). The male-workers criterion
replaced a total-workers one used in 1961. There were 1,362 census towns in
2001 and 3,894 in 2011, about 2,553 of the new ones villages that had crossed
the thresholds, so most of that decade's urban growth was reclassification; and
because statutory status needs a state notification, those places are urban in
the Census and run by a panchayat. Every urban figure in the chapter is from
2011, because there has been no census since.

**Where the chapter asserts a fact that has a number behind it.** Chapter 10
says government bodies cannot manage preservation in practice. The CAG's
Report No. 18 of 2013 was read from the primary PDF: "a joint physical
inspection of 1655 monuments and sites out of the 3678 centrally protected
monuments", of which "92 monuments (6 per cent) were not traceable". The
Ministry disputed it at the time (21, it said), a Rajya Sabha answer in 2023
said 68 had since been traced and 24 had not, and a parliamentary committee
made the sharper point that nobody checked the other two thousand.

**Where the omission changes the shape of the period.** Chapter 2 gives five
centuries with no dates and no war between Indian powers, so the note adds the
spine (1206, 1526, 1565, 1707) and Talikota, where five ordinarily rival Deccan
sultanates had to be brought together against Vijayanagara. Chapter 9 gives
four approaches to the freedom struggle and nothing on why Britain left in
1947: the sterling balances (about £1.3 billion at the end of 1945, about
£1,254 million in the RBI's own history) and the naval revolt of 18 to 23
February 1946, about 20,000 sailors beginning on HMIS *Talwar*. Chapter 8 names
tectonics, erosion and deposition and leaves out latitude: Delhi is at about
28.6 degrees north and Cairo at about 30, and the monsoon is the difference.
Boos and Kuang (*Nature* 463, 2010) found the Himalaya works as a barrier
rather than the plateau as a heater, so the familiar school mechanism is
itself contested.

**What was left out for want of a source.** Haldighati and Man Singh would have
carried the chapter 2 note further and were not used, because the claim was not
verified in this session. No Famine Inquiry Commission death figure is quoted
for Bengal 1943: the published estimates run from about 1.5 million to 3
million and higher, and the note says the range is the honest shape of the
evidence rather than picking a number from it. The NBER working-paper number
for Sachs and Warner is not printed, because nber.org answers 403 to a fetch
and the number came from reference lists.

Verified in a browser at 390x844: all fifteen chapters render in the Social
Science Learn tab, 22 entries with 22 source lines, the index lists all
fifteen, all three kind labels appear, no page errors, no unrendered entities,
no sideways scroll. `mind-render.mjs` failed twice on the way, at `got 18` and
then `got 22`, which is the pin working; `CHECKS` is `sst:22`.

Sanskrit was the last subject without notes and was closed on 29 December
2026; the section at the end of this file says on what evidence.

## The Hindi grammar chapters had no notes, and that is where the marks go

Hindi had Check the book on eight chapters, all of them literature, and none
on the eight grammar chapters. The four written on 24 December 2026 are
grammar: समास (12), कारक (14), काल और वाच्य (15) and शब्द-भण्डार (18), taking
Hindi to 12 of 18 chapters and 13 entries. They are written in Devanagari,
like the nine before them.

The कारक note is the one that matters most and is the only `wrong` of the
four. The chapter lists &lsquo;ने&rsquo; as the कर्ता चिह्न, and a child who reads that
as a general rule writes मैंने किताब पढ़ा. Two things the list leaves out: ने
appears only with a सकर्मक verb in the perfective, and where it appears the
verb agrees with the कर्म rather than the कर्ता (लड़की ने आम खाया, लड़की ने
रोटियाँ खाईं), or with nothing at all when the कर्म carries को. The note
names the pattern as ergative and says the name is not worth memorising. It
also gives the exceptions the chapter does not: बोलना, लाना, भूलना and
समझना take no ने although transitive, and नहाना, छींकना and खाँसना take one
although intransitive. Sources: Yamuna Kachru, *Hindi*, London Oriental and
African Language Library 12, John Benjamins, 2006, and Colin P. Masica,
*The Indo-Aryan Languages*, Cambridge Language Surveys, Cambridge University
Press, 1991. Both were confirmed before they were cited.

The other three are `thin`. समास: the भेद lives in the विग्रह rather than in
the compound, so नीलकंठ is कर्मधारय read one way and बहुव्रीहि read the other,
and द्विगु is a कर्मधारय with a numeral in front rather than a separate kind,
which is why the two are confused. काल और वाच्य: the three tenses are crossed
with three aspects, so वह खाता है, वह खा रहा है and वह खा चुका है are all
present, and the six भेद of भूतकाल are that crossing rather than six tenses;
the practical use is that a काल-परिवर्तन question changes the auxiliary and
leaves the aspect form alone. शब्द-भण्डार: पर्यायवाची are not
interchangeable (nobody asks for नीर at a table), and आलय in modern Hindi is
almost always bound inside a compound while the list prints it beside गृह and
सदन.

**Still open in Hindi** at the time of that pass: chapters 2, 8, 11, 13, 16
and 17, all closed later the same day.

## AI and Thinking asked for one written answer per chapter

Counted off the running page on 24 December 2026, the subject held 84 questions
and **five written answers, one per chapter**, against 45 across thirteen
chapters in Science, 28 across fourteen in Maths, 30 across fifteen in Social
Science and 18 across eight in English. A child revising the AI chapters could
tick their way through the whole subject. Ten more were written, two per
chapter, which takes it to 94 questions and 15 written answers.

What they ask. Chapter 1 takes the six skills through one worked problem, is
2352 a perfect square and what is the smallest multiplier that makes one, and
names which skill does which step; the computation was checked before it was
written (2352 = 2&#8308; &times; 3 &times; 7&sup2;, the 3 is the only prime with
an odd exponent, and 2352 &times; 3 = 7056 = 84&sup2;). Its second asks what
troubleshooting is and why starting again is the worse choice. Chapter 2 asks
for one school problem that needs AI and one that does not, and what decides
which is which, and then for the four kinds of problem raw data arrives with.
Chapter 3 asks for the four things AI does with an example of each, and what a
no-code tool lets a student build this year. Chapter 4 asks for the three ways
of reducing bias and why none of them works on its own, and for where the
&lsquo;&#2357;&#2361; &#2337;&#2377;&#2325;&#2381;&#2335;&#2352;
&#2361;&#2376;&rsquo; translation picks up a gender the Hindi does not state.
Chapter 5 asks for the difference between privacy as control and privacy as
having something to hide, and for who is accountable when a system marks a scan
as normal and a doctor misses an illness.

One wording was pulled back. The gender asymmetry between doctor and nurse in
machine translation is well documented in the literature, and what a particular
translation product does today is not, so the answer says the pull has been
reported in the other direction for occupations whose data holds more women,
rather than naming a service and a current behaviour.

**`bank-check.mjs` now pins the written half**, because this is the third time
the gap has been found by hand: Maths held 250 questions and no written answer
at all, English 145 with two across eight chapters, and this. Each looked
finished in the Practice tab, because a worksheet of ticks still generates,
still rules its answer blocks and still marks. The floor is one written answer
per chapter, which is low deliberately: it catches an absence and not a
shortage, so it would have caught Maths and English and would not have caught
AI and Thinking at one per chapter. A second assertion is that every subject
carries at least one assertion and reason question, which three subjects failed
that morning.

Six chapters offer practice and carry no written answer: Hindi 11, 13, 15, 16
and 18, and Sanskrit 18. They are in `NO_WRITTEN` in that suite with the
reason, that a written answer there has to be composed and marked in Devanagari
with the grammar right and no native reader has read what is already on the
page, which is the same reason that keeps both subjects out of the spread rule
in `ar-spread.mjs`. **A stale exemption fails too**, in both directions: an
entry for a chapter that now has a written answer, and an entry for a chapter
that offers no practice. Fault-injected six ways, and each fails: dropping all
fifteen AI and Thinking written answers (five failures, one per chapter),
taking a real Hindi gap off the list, a list entry for a chapter that has
answers, a list entry for a chapter that does not exist, and dropping a
subject&rsquo;s assertion and reason questions.

## Every printed sheet in every subject was headed Science

The worksheet and the mock paper are the two things here meant to be printed
and written on, and both headings were literals. Every worksheet in every
subject read **CBSE Class VIII &middot; Science &middot; Semester 1 practice**,
every mock paper **CBSE Class VIII &middot; Science &middot; Semester 1**, and
every paper said it covered **Chapters 2, 3, 4, 5, 6.1 and 7**, which is
Science&rsquo;s September set, whatever `examChapterSet()` had actually drawn
from. A Hindi paper covering eighteen chapters said it covered six of
Science&rsquo;s.

The worksheet&rsquo;s chapter line was worse, because it was derived and
derived from the wrong list. It read the selection out of `CHAPTERS`, which is
the Science chapter list, so with every chapter selected it printed
&ldquo;Ch 2 &hellip; Ch 7&rdquo; in every subject: it dropped AI and Thinking
chapter 1 entirely, and named six of Maths&rsquo;s fourteen and six of
Hindi&rsquo;s eighteen. Selecting AI and Thinking chapter 1 on its own produced
a sheet whose header named no chapter at all.

And `buildSheet` drops a section with no items, which is right, while the
section letters were written into the titles, which was not. A subject with no
numerical questions therefore printed a paper running **A, B, D, E** and a
worksheet running **A, B, C, E**, with an instruction line still explaining
what section C carried. That was Hindi, Sanskrit, English, Social Science and
AI and Thinking, which is five of the seven subjects.

Nothing errored, every mark total added up, and the questions underneath were
always the right subject&rsquo;s. The heading was the only thing that lied,
which is why it survived: it is wrong only on the page a child prints.

What holds it now. The eyebrow is `subj().name` with no semester claim, since
the September paper is past and the semester was never derivable. The
worksheet&rsquo;s line comes from the subject&rsquo;s own chapters and says
&ldquo;All chapters&rdquo; when they are all selected, a range when the
selection is a contiguous run of more than four, and the list otherwise. The
paper&rsquo;s line comes from the set it drew from. `buildSheet` letters the
sections that survive rather than the ones that were offered, so the callers
pass `name` and not a pre-lettered `title`, and the paper&rsquo;s instruction
line is built from the sections that are on it, grouping the ones that share a
mark rule.

**A run is never collapsed where it would hide a label.** Science&rsquo;s six
exam chapters as &ldquo;Ch 2 to 7&rdquo; drops the 6.1 that chapter 6 is scoped
to, so the collapse is skipped whenever any chapter in the selection prints as
something other than its own number.

Verified in a browser at 390x844 for all seven subjects, worksheet and paper:
each names itself, each names its own chapters, the section letters run without
a gap, and twelve AI and Thinking worksheets produced 84 written answers with 84
ruled blocks, no page errors and no sideways scroll. Pinned in
`exam-syllabus.mjs` and fault-injected four ways: the Science eyebrow literal
restored (fails on both sheets in six subjects), the Science chapter line
restored (fails in five), the worksheet list read from `CHAPTERS` again (fails
in six, printing &ldquo;No chapters selected&rdquo;), and lettering from the
offered index rather than the surviving one (prints ABDE and ABCE, exactly the
state above).

**Still open, and it is the owner&rsquo;s to decide.** The Science Learn tab
still groups six chapters as the ones set in the September paper and the other
seven as the rest of the book, and `examChapterSet()` falls back to those six
whenever no future exam is configured. On 24 December the September paper is
history. Re-flagging chapters for the annual paper depends on what the school
sets, so nothing was changed; configure the annual exam in the Exams card and
the fallback stops being used.

## A printed match question had nowhere to write the answer

`LINES(q)` returns 0 for a match question, which is correct in that a match
needs no ruled lines, and `sheetQuestion` read it as licence to print the two
columns and stop. The child got Column A, Column B and no place to put the
pairing. Counted on 24 December 2026: **69 match questions, in every one of the
seven subjects** (Science 13, Social Science 17, English 12, Hindi 11, Sanskrit
7, AI and Thinking 5, Maths 4), and every one of them with zero answer slots on
the printed sheet.

Nothing errored. The columns rendered, the shuffle worked, the answer key was
right and the marks added up. It was wrong only on the page a child writes on,
which is where the headings defect above was wrong too.

The question now ends in a `.mans` row: one labelled slot per pair, `(a)`
onwards in the order the left column prints, each a 46px rule. The `@media
print` block gives that rule the same `#bbb` as the ruled lines of a written
answer, so it prints as something to write on.

`exam-syllabus.mjs` renders **every** match question in the bank rather than
waiting for one to be drawn into a sheet, because a sheet is a sample and the
defect was in all 69. It checks the slots against the pairs, the labels against
the letters, and the table rows against the pair count. Fault-injected three
ways, each failing the right assertion: the answer row taken out, which is the
state above; a fixed four slots, which passes on the four-pair questions and
fails on the five-pair ones; and the slots numbered rather than lettered.

Verified in a browser at 390x844 and under `emulateMedia({media:'print'})`: all
69 render their slots, the print rule applies, and no page scrolls sideways.

## Hindi had no Check the book note on six of its chapters

Hindi stood at 12 of 18 after the grammar pass above. The six written on
24 December 2026 close it: chapters 2, 8, 11, 13, 16 and 17, which takes Hindi
to 18 of 18 and 19 entries, and the file to 73 keys. They are in Devanagari,
like the thirteen before them.

| chapter | the correction |
|---|---|
| 2 दो गौरैया | The chapter names Bhisham Sahni and moves on. He is the writer of *तमस* (1974), the Partition novel that won him the Sahitya Akademi Award in 1975 and that Govind Nihalani made into a Doordarshan serial in 1988, and of the story *अमृतसर आ गया है*. He was Balraj Sahni's younger brother. The note is for the लेखक-परिचय mark and to place the humour as one of that writer's two methods. |
| 8 नए मेहमान | A one-act play has no narrator, and that is the inner difference from a कहानी, where one can say what a character feels. So the stage directions are part of the text: the heat and the hour cause the family's irritation and no line of dialogue says so. Ramkumar Verma is usually named as the father of the Hindi एकांकी. The chapter's own कहावत is a लोकोक्ति, so chapter 17's rule for using one governs it. |
| 11 संधि | The rules are Sanskrit's, and in Hindi they run on तत्सम words only; every example in the chapter is one. Hindi's own words do not take संधि, so two Hindi words joining is समास, which is the next chapter. The test between them: संधि changes a वर्ण, समास leaves the पद as it is and drops a पद or a विभक्ति. विसर्ग is not a Hindi sound at all. |
| 13 अलंकार | उपमा gets one line and the paper asks for its four अंग (उपमेय, उपमान, वाचक शब्द, साधारण धर्म). यमक against श्लेष is settled by counting: twice in two senses, or once in two senses. And the यमक example printed everywhere is printed without its gloss, which is the whole answer: in कनक कनक ते सौ गुनी the first कनक is धतूरा and the second is gold. |
| 16 उपसर्ग और प्रत्यय | The root changes shape when a प्रत्यय joins it, so the answer cannot be found by looking at the made word: बचपन is बच्चा + पन, and बच्चा is not visible in it. A word can carry both (अपमानित = अप + मान + इत). अन is Hindi and negates; अनु is Sanskrit and means after. |
| 17 मुहावरे और लोकोक्तियाँ | The paper gives one instruction for both, वाक्य में प्रयोग कीजिए, and the two are used differently. A मुहावरा has to be bent into the sentence (लोहे के चने चबाने पड़े); a लोकोक्ति states a general truth and is quoted whole as a remark on a situation. Length is not the test: a मुहावरा names one act or state, a लोकोक्ति states a rule. |

**One line in the chapter 13 note is a correction of the book's own example.**
*चारु चंद्र की चंचल किरणें, खेल रही हैं जल थल में* (पंचवटी, Maithilisharan Gupt)
is printed there as the अनुप्रास example and nothing else, and the rays playing
is मानवीकरण, which the same chapter teaches four lines further down. A line can
carry more than one अलंकार and the one-name drill teaches otherwise.

**Two attributions were deliberately softened.** The कनक couplet is widely
given to Bihari and the note gives the gloss without the poet, because the
attribution was not confirmed here. And "father of the Hindi एकांकी" is a
conventional title, so the note says it is usually said rather than stating it.

**These have not been read by a native speaker**, which is true of the thirteen
Hindi notes before them as well, and of the nineteen Sanskrit notes written on
29 December 2026. The same reason keeps both subjects in the `EXEMPT` table of
`ar-spread.mjs` and the `NO_WRITTEN` table of `bank-check.mjs`.

`CHECKS` in `mind-render.mjs` is `hin:19`. Fault-injected by renaming one key,
which failed it at `got 18`. Verified in a browser at 390x844: all six panels
render in the Hindi Learn tab, the index at the head of the tab lists all
eighteen chapters in order and counts 19 notes, there are no page errors, no
unrendered entities and no sideways scroll.

## Three match questions had two right answers for one letter

`keyFor` resolves a match pairing with `p.right.indexOf(pr[1])`, which finds
the **first** cell holding that text. So a question whose Column B repeats a
value prints a key naming one of two numbers that are both correct, and the
child who wrote the other one is marked wrong. Three questions were in that
state on 24 December 2026: Science chapter 4 put six devices onto two effects,
Social Science chapter 1 put five resources onto three categories, and English
chapter 5 put four subjects onto three verbs.

**Practice never saw it**, which is why it survived. The Practice tab marks a
match by comparing text (`current.right[+s.value] === current.left[i][1]`), so
either copy counts there and the child is marked right. It is wrong only on the
printed sheet and in the answer key beside it, which is where a parent checks
the work.

All three are one-to-one pairings now, and each stays inside its own chapter's
material: the Science question names nichrome, a tungsten filament, a fuse
wire, the bell's electromagnet, the motor's coil and a scrapyard crane, so the
heating and magnetic effects are still the point without two devices sharing an
answer. The Social Science question gives each resource the reason it sits in
its category rather than the category name, which is the chapter's own argument
about rate of use. The English question's third verb is `have` rather than a
second `are`.

`bank-check.mjs` now fails on a repeated value in either column. The comment
that used to sit there **licensed** the repeats, on the reasoning that a
categorisation match puts several items in one category and practice marks by
value, so either copy counts. That reasoning is true of practice and false of
the sheet, and the comment is rewritten to say so. The old check for a single
right-hand value across every pair is gone, because distinct rights subsume it.

Verified by rendering every match question in the bank through `sheetQuestion`
thirty times each, 54 distinct questions across 69 instances, and comparing the
printed key letter by letter against the pairing the question declares: zero
mismatches, zero page errors. **Decode the entities before comparing.** The
first run reported 240 mismatches, every one of them `&frac12;` against the
half sign in the same Maths question, which is the probe reading raw source
against rendered text rather than anything wrong with the page.

**Match was the only type this could happen to**, and the rest of the bank was
probed to confirm it. Multiple choice, assertion and reason, and true or false
all mark by position (`picked === current.correct`), so two options holding the
same text are still two positions and only one is right. That matters because
two English chapter 6 questions do carry options differing only in case, which
is exactly what they test. Across all 1,864 questions nothing else turned up:
no answer index outside its option list, no true or false answer that is not a
boolean, no empty accepted answer on a fill or numerical question, no written
answer under twenty characters, and no malformed assertion and reason. A probe
that folds case reports those two English questions as duplicates and is wrong
to.

Fault-injected twice, each restored afterwards: putting `['Ram and Shyam','are']`
back failed with `eng ch5 #1417: two right-hand values are identical, so one
letter has two correct numbers`, and duplicating a left-hand item failed the
pre-existing Column A check.

## Sanskrit went from no Check the book notes to all nineteen chapters

Sanskrit was the last subject with none. Every other subject had been closed
over the preceding days, and this one had been left each time with the same
reason written down: a correction here has to be composed in Devanagari with
the grammar right, and nobody who reads the language has read what is already
on the page. On 29 December 2026 the owner instructed that the work go ahead
anyway. **The nineteen notes have still not been read by a native speaker**,
which is true of the nineteen Hindi notes as well. `CHECK_DATA` now holds
92 keys and 102 entries, because a chapter may carry more than one note;
`CHECKS` in `mind-render.mjs` is the count the suite holds the page to.

**The `book:` field states the rule as it is taught, never as the chapter
prints it.** The textbook has not been read here, so a note that purported to
quote a chapter would be inventing a quotation. This follows the precedent the
Maths notes set and is the reason several `book:` lines read like a teacher's
summary rather than a sentence from the page.

Eight of the nineteen are marked `wrong` and eleven `thin`. None is
`contested`, because no claim in this book turned out to have two defensible
readings; a note was not invented to fill that category.

### What the grammar notes rest on

Six chapters are grammar (14 to 19) and their existing notes in `SKT` are
already substantive, so a correction there had to add something the chapter
does not say. Ten sutra numbers were checked against ashtadhyayi.github.io
before any of them was printed:

| sutra | number | used in |
|---|---|---|
| सम्बोधने च | 2.3.47 | ch 14, that सम्बोधन takes प्रथमा and is not an eighth विभक्ति |
| कारके | 1.4.23 | ch 16, that कारक and विभक्ति are defined in different places |
| षष्ठी शेषे | 2.3.50 | ch 16, that सम्बन्ध is no कारक at all |
| उपसर्गाः क्रियायोगे | 1.4.59 | ch 19, that a word is an उपसर्ग only beside a क्रिया |

The other six (स्वतन्त्रः कर्ता 1.4.54, कर्तुरीप्सिततमं कर्म 1.4.49,
साधकतमं करणम् 1.4.42, कर्मणा यमभिप्रैति स सम्प्रदानम् 1.4.32,
ध्रुवमपायेऽपादानम् 1.4.24, आधारोऽधिकरणम् 1.4.45) were confirmed at the same
time and were in the end not needed on the page. Only one site served them:
ashtadhyayi.com answers an automated fetch with a bot interstitial, and
Wikisource and sanskritdocuments.org both 404 on the paths tried.
learnsanskrit.org 404s and sanskrit.inria.fr refuses access; do not retry
either.

**One claim was dropped for want of a source, and that is the lesson.** The
chapter 15 note was drafted around the point that Sanskrit has ten लकार and
that the syllabus teaches five of them. No page fetched states the set of ten,
and Wikipedia's glossary of Sanskrit verb terms lists **aśīr-liṅ** where the
draft had लेट्. So the note prints no count and no enumeration. It rests
instead on what is safe and is the useful half anyway: लोट् and विधिलिङ् are
not times, so a काल-परिवर्तन question and an आज्ञा sentence are different
questions. It names लिट् and लुङ् as two further भूत forms without claiming how
many there are in all.

### The three facts that needed checking

Notes 8, 9 and 11 make factual claims and each was verified before it was
written:

- **Anupam Mishra** wrote *आज भी खरे हैं तालाब* in Hindi, published 1993 by
  Gandhi Shanti Pratishthan, New Delhi. **No count of translations is printed**,
  because the English and Hindi Wikipedia articles disagree, giving 19 languages
  and thirteen. The note says the book was translated into several languages and
  leaves the number out.
- **The seven sisters** are Arunachal Pradesh, Assam, Manipur, Meghalaya,
  Mizoram, Nagaland and Tripura. Sikkim is described separately, the region
  holds eight states, and Sikkim joined the North Eastern Council in 2002.
- **Savitribai Phule** was born 3 January 1831 at Naigaon in Satara district and
  died of bubonic plague on 10 March 1897 while treating plague patients. The
  1848 school at Bhide Wada in Pune was founded with Jyotirao Phule **and
  Sagunabai Kshirsagar**, whom the chapter does not name.

### Verification

`CHECKS` in `mind-render.mjs` is `skt:19`. Fault-injected by renaming `skt19`
to `skt91`, which fails it at `FAIL skt: 19 check-the-book entries (got 18)`
and at the phone-render assertion beside it. Restored and re-run clean.

Driven in a browser at 390x844: all nineteen panels render in the Sanskrit
Learn tab with their kind label, the book line, the correction, the exam line
and a source line on every one; the index bar carries nineteen links and every
one of them resolves to an element on the page; three notes carry an outbound
link and the rest a plain citation; no page errors, no sideways scroll and no
unrendered entities. All ten suites and `scripts/check.py` pass.

The two exemption tables that rested on the same native-reader reasoning
were cleared the same day, in the section below.

## Both Devanagari exemptions are gone, and the tables are empty

`ar-spread.mjs` and `bank-check.mjs` each carried a table exempting Hindi and
Sanskrit, and both gave the same reason: a written answer or a false assertion
in Devanagari has to be composed with the grammar right, and nobody who reads
the language had read what was already on the page. That reason is the one the
owner set aside on 29 December 2026 for Check the book, so on the same day it
was set aside for these as well and both tables are now `{}`.

**Six chapters offered practice and no written answer**, five in Hindi (11
संधि, 13 अलंकार, 15 काल और वाच्य, 16 उपसर्ग और प्रत्यय, 18 शब्द-भण्डार) and one in
Sanskrit (18 संख्या, वासराः, मासाः). Each now carries one at 3 marks, and
every chapter of both subjects that offers practice has one. Each answer
argues the same point as that chapter&rsquo;s Check the book note, so the two
layers agree rather than teaching against each other: संधि changes a
वर्ण and समास does not, यमक and श्लेष are told apart by counting how
many times the word appears, the three present forms differ by aspect and not
by time, a प्रत्यय changes the shape of its root so बचपन does not show
बच्चा in it, पर्यायवाची are not interchangeable, and the first four
Sanskrit numerals take the gender of the noun while पञ्च does not.

**Hindi answered (a) eleven times out of eleven and Sanskrit twenty-six out
of twenty-six.** Eight assertion-reason questions were added, four to each,
spread across (b), (c) and (d): Hindi now answers (a) 11, (b) 2, (c) 1 and
(d) 1, and Sanskrit (a) 26, (b) 2, (c) 1 and (d) 1. Every false statement in
them is a misconception the matching Check the book note already corrects, so
none of them invents a wrong form of the language to argue with: that संधि
runs on Hindi&rsquo;s own words, that रूपक carries a वाचक word, that सम्बोधन
is an eighth विभक्ति, and that लोट् marks future time. The two that
answer (b) are the useful shape: three numbers and three genders are both
true statements that explain nothing about the form they sit beside.

Fault-injected four ways, each restored after: a stale `hin` entry put back
into `EXEMPT` fails with the spread printed beside it, a stale `hin:11` put
back into `NO_WRITTEN` fails as stale, and removing the whole new bank fails
`bank-check` on all six chapters and `ar-spread` on both subjects at one
option each, Sanskrit twice because thirty of them on one option also breaks
the twenty-or-more rule.

Driven in a browser at 390x844: fourteen worksheets in each subject produced
an assertion-reason in 37 of the Hindi draws and 67 of the Sanskrit ones, with
91 ruled answer blocks each, no page errors, no unrendered entities and no
sideways scroll. All ten suites and `scripts/check.py` pass.

## Eight chapters could never show a child an assertion and reason

Five of the seven subjects carry an assertion-reason question in every chapter.
Hindi carried none in chapters 12, 14, 16, 17 and 18, and Sanskrit none in 16,
17 and 19. Practice draws from the chapter, so a child revising one of those
eight alone could never meet the form the board uses, however many questions
they drew.

`ar-spread.mjs` could not see it, and its rule is right as it stands. What that
check measures is whether all four options get used, and there are only enough
questions behind that question at the level of a subject. Hindi held fifteen of
them spread 11/2/1/1 and passed everything. The shape is the one recorded above
for the five later reading books, where a check by letter passed a book that
reached past its stage.

Eight questions were written, one per chapter, each resting on the Check the
book note already written for that same chapter, so every false statement in
them is a misconception the page already corrects: that the verb agrees with
the कर्ता wherever ने appears (hin 14), that a लोकोक्ति is quoted whole because
it is longer than a मुहावरा (hin 17), that the कर्म always takes द्वितीया (skt
16), that one सन्धि form comes apart one way only (skt 17). The answers are (a)
once, (b) three times, (c) twice and (d) twice, which takes Hindi to 12/4/2/2
and Sanskrit to 26/3/2/2. The bank is 1,886 questions.

`bank-check.mjs` holds the floor per chapter now, beside the written-answer
floor it already held, and there is no exemption table because every chapter
that offers practice carries one. Fault-injected twice, each restored: removing
all eight fails on exactly those eight chapters, and removing the Sanskrit
chapter 19 question alone fails on that chapter while the subject keeps
thirty-two others, which is the case the old per-subject count passed.

Driven in a browser at 390x844: all eight render through `sheetQuestion` with
the assertion, the reason and four lettered options, in each one the answer key
letter matches the option the answer index points at, and there are no page
errors, no unrendered entities and no sideways scroll.

**Measured in the same pass, and the figure in the first count was wrong.** The
note here said Hindi chapters 11 to 18 and Sanskrit 16 to 19 were thin, and put
the cost of closing it at 42 Hindi questions and 14 Sanskrit. Both numbers were
short. That count covered the grammar runs alone and was taken before the eight
questions above were written, and the literature chapters were thin too: Hindi 1
to 10 and Sanskrit 1 to 13, 15 and 17 all sat at exactly 17. Counted properly it
is 47 and 25. The section below records what was written.


## Hindi and Sanskrit offered two thirds of the practice every other subject did

Counted off the running page on 29 December 2026, before this change: every one
of Hindi's eighteen chapters held fewer than eighteen questions (ten at 17, the
grammar chapters at 12 to 15), and eighteen of Sanskrit's nineteen did (thirteen
at 17, the rest at 14 to 17). Eighteen is not invented. It was already the lowest
count in Science, Social Science and AI and Thinking, and English and Maths sat
at twenty, so five of the seven subjects met it without being asked to. A child
revising a Hindi grammar chapter had about two thirds of the practice a Science
chapter gave, and nothing said so.

`FLOOR_BANK` closes it with **seventy-two** questions, 47 Hindi and 25 Sanskrit,
which takes `BANK` from 1,886 to 1,958 and every chapter of every subject to 18
or more. A third written answer in the first two Hindi chapters, a match in the
Hindi and Sanskrit chapters that had none, and the fill, true-or-false and
written answers the grammar chapters were short of. Explanations follow each
subject's existing convention: English for Hindi, Devanagari for Sanskrit.
**No native speaker has read them**, which is true of everything else written in
either language here.

**Fourteen of the planned questions restated a question already in the bank**,
and were caught before any of them was written by reading every existing `fill`,
`tf` and `short` stem for the chapters being added to. Among them: a hin11 fill
on वर्ण परिवर्तन, a hin12 fill on द्विगु, a hin13 short on counting यमक against
श्लेष, a hin18 short on पर्यायवाची not being substitutes, and a skt15 fill on
गम् in लट्. Each was replaced with a question on a different point of the same
chapter. **Read the existing stems first.** A duplicate passes every check in
this repository, because it is a correct question.

`bank-check.mjs` holds the floor per chapter, beside the written-answer and
assertion-reason floors it already held, and there is no exemption table.
Fault-injected twice: commenting out the push fails on 36 chapters, which is
exactly the set that was under the floor, and deleting the single Sanskrit
chapter 1 fill fails on that chapter alone.

Verified in a browser with no page errors: every chapter of every subject at 18
or more, Hindi all eighteen at exactly 18 and Sanskrit all nineteen at exactly
18.

## The app grouped every reader's Science around a paper three months past

`examChapterSet()` fell back to six hardcoded Science chapters, the set of the
September 2026 paper, whenever no exam was configured in the Exams card. So a
reader who had entered nothing was shown last term's scope as though it were the
book's own shape: the Learn tab grouped those six under one heading and the other
seven under "Beyond the exam", the chapter cards carried a scope chip, and the
exam filter sat in the header with a set to filter by in December. The owner
asked for it removed on 29 December 2026.

The Exams card is the only thing that narrows anything now. `examChapterSet`
returns the next exam's ticked syllabus or null, `hasExam` and the per-chapter
`exam` flag are gone from all seven subjects (both read nowhere), chapter 6's
dead `warn` string is gone, and the Science lede says all thirteen chapters.

**What was deliberately left in place.** Chapter 6 still says "Section 6.1 only:
solids and liquids", because the notes genuinely cover only 6.1 and that
subtitle tells a reader what is there. The Scope block still records that only
6.1 was examinable in the September paper and that winds, storms and cyclones
were not in it, which is honest past-tense history. The per-note `exam:` advice
line inside `CHECK_DATA` is a note's own exam advice and is content.

**Three defects the removal exposed, all of them live only because the fallback
had been hiding them.** The Learn list put chapter 1 between 7 and 8, because
`SUBJECTS.sci.chapters` is `CHAPTERS` (2 to 7) followed by `BEYOND.science` (1,
then 8 to 13); the grouping had made that jump read as deliberate. The array is
sorted by chapter number now, and nothing keys on position, because a chapter's
key is its own number. The mock paper's chapter line took its range from the
first and last of that unsorted array and printed "Chapters 2 to 13" over a paper
that does draw from chapter 1. And that collapse had no label guard, so it would
have hidden the 6.1 that chapter 6 is scoped to, which is the trap the
worksheet's own line already records. The paper line now says "All chapters"
when it covers the whole book, sorts before it ranges, and collapses only a
contiguous run whose labels are all plain numbers. Fault-injected: restoring the
unsorted unguarded range prints "Chapters 2 to 12" for a twelve-chapter syllabus
that includes chapter 1, and making the whole-book line claim a range fails
`exam-syllabus` on all seven subjects.

**Two suites were pinning the old behaviour and now pin the new.**
`chrome-height.mjs` asserted the exam filter "returns on Learn", which passed
only because Science always had a set; with nothing entered there is nothing to
narrow and `refreshExamFilter` hides the button, so the suite asserts that, and
the other half, that it appears once an exam IS configured, moved to
`exam-syllabus.mjs`, which already seeds one. Seeding an exam inside
`chrome-height` would change the countdown strip and so the header height that
suite exists to measure. `exam-syllabus.mjs` asserted that Science's paper line
was the exam set and named 6.1; it now derives the expectation from
`examChapterSet` itself, so a paper covering the whole book must say so and a
paper covering a syllabus must reach that syllabus's last chapter.

**Not changed, and worth knowing.** The Learn tab's chapno still falls back to
"Beyond the exam" for a chapter with no number. It never renders, because every
chapter in all seven subjects has one.

## The reading-font button was missing on both app domains

Both family apps load `../js/dyslexia-font.js`. At `idealogworks.foo/littlek/` that is `/js/dyslexia-font.js` and it loads. At `littlek.in/` and `alab.cloud/` the same address fell under the rule that rewrites the whole domain into the app's folder, so the script and the OpenDyslexic files answered 404 and the button never appeared. Found on 21 November 2026 by fetching the live domains; every test and axe run serves the apps at `/littlek/` and `/alab/`, where it works, so nothing here could see it. `netlify.toml` now rewrites `/js/*` and `/fonts/*` on each domain to the repository root, above the catch-all. A hostname rule cannot be tried on a deploy preview: check the two live addresses after a deploy. Anything else an app loads from outside its own folder needs the same pair of rules.

## Closing a path on one deploy target closes it on one deploy target

The maintainer notes were closed on 2 December with two forced 404s in
`netlify.toml`, and went on answering 200 at
`varnasr.github.io/Experiments/CLAUDE.md`, all 50 KB of them, for three weeks.
`netlify.toml` governs Netlify, and Pages reads no redirect file, so the only
way to close a path there is not to serve it.

**The first fix for that was wrong, and looked right.** It deleted the file in
`deploy-pages.yml` before the upload step. The step ran, the deploy succeeded,
and `CLAUDE.md` went on answering 200, because **the artifact that workflow
uploads is not what Pages serves.** The built-in `pages build and deployment`
run is, on a `dynamic` event with a build job of its own, and it builds the
branch with Jekyll. Two workflows both reported success and only one of them
mattered. The only reason this was caught is that the live address was fetched
again after the deploy rather than trusted.

So the mechanism is Jekyll's `exclude` list in `_config.yml`, and
`scripts/check.py` reads that: a path closed with a forced 404 on Netlify must
be in it. The `rm` in the workflow stays, because it is correct if the Pages
source is ever switched to the artifact, and the check does not accept it on
its own. Jekyll already leaves out dotfiles and dot-directories, which is why
`.claude` and `.env.example` answered 404 all along while `CLAUDE.md` answered
200: that difference was the clue, and it was visible from the first probe.

No page here has YAML front matter, so Jekyll copies every page verbatim and
renders Liquid in none of them. That is what makes `_config.yml` safe to add.
A page that grows front matter starts being processed, and these pages are
full of braces.

`/aicc_analysis/*` is the exception the check has to allow. It is closed on
Netlify and its folder is deleted and purged from history, so there is nothing
for the workflow to remove, and requiring a line for it would be a rule nobody
could satisfy. The check therefore asks only about paths still in the
checkout. Both targets answer 404 for it, no commit in any ref touches it, and
that was verified rather than assumed, because the folder held named people
with mobile numbers and caste.

Both targets publish the whole checkout otherwise: `package.json`,
`scripts/check.py`, the test suites and the `tools/` scripts all answer 200 on
each. Nothing there is secret. Whether this repository should publish an
allowlist, the way the siblings do with `stage_site.py`, is the owner's
decision and has not been taken.

## Eight test suites that nothing ran, and most of them could not have run

`alab` holds eight suites, about a thousand lines: the question bank, the app
driven end to end, the homepage, the CBSE tab, exams and syllabus, mind-map
rendering, contrast and header height. Every one of them was in the repository
and in no workflow, so nothing ran them. CLAUDE.md described `board.mjs` as the
check that pins the two subjects where the app and the board disagree, and it
was pinning nothing.

Most of them could not have run anyway. Each carried its own copy of the search
for the browser, four variants of it, and every variant looked only for
`chrome-linux/chrome`. The agent sandbox unpacks to `chrome-linux64/`, so each
returned undefined and left the launch to Playwright's own lookup, which
worked only while the installed revision matched the one `playwright-core`
asks for. `exam-syllabus.mjs` was worse: it hard-coded
`/opt/pw-browsers/chromium-1194/chrome-linux/chrome`, a revision no longer
installed. `scripts/axe.mjs` and `littlek/tests/sequence.mjs` carried the same
broken search, which is how this was found: raising `playwright-core` from
1.63.0 to 1.66.1 moved the asked-for revision from 1243 to 1260 and every
local browser run died on "Executable doesn't exist". CI never saw any of it,
because CI installs the browser the lockfile names.

`scripts/chromium-path.mjs` is the one search now: the stable path beside the
versioned directories first, then either layout. All ten files import it, all
eight `alab` suites serve the repository themselves the way
`littlek/tests/sequence.mjs` does, and all eight run in CI. Two checks hold it:
every suite under a `tests/` directory must be named in a workflow, and no file
but `chromium-path.mjs` may search for the browser. Three faults were injected
and each fails: a suite dropped from every workflow, a second suite dropped,
and a fourth copy of the search.

**The headless shell shapes text differently from Chromium, and one suite
measures text.** Putting those eight suites into CI turned `mind-render` red on
the first run, in five subjects, with leaf text over its column by 1.7 to 4.3
pixels, while the same suite passed here. Three guesses were wrong before the
cause was found: it is not the webfont (Nunito Sans loads and is active in
both), not a race against `document.fonts.ready` (holding the font back two
seconds changes nothing), and not the browser revision (1243 and 1260 both
pass). Playwright launches `chromium_headless_shell` by default, and the shell
shapes Nunito Sans about 0.4% wider than full Chromium: 156.0px against
155.4px for "Water is the universal solvent" at 11.5px. Across a 280px leaf
column that is the 2 to 4 pixels.

Neither reading is wrong, and nothing a child sees is broken: the column keeps
a 10px margin, so the text is still 6 to 8 pixels inside the viewBox, and the
assertion for text leaving the viewBox passes in both. The margin assertion is
simply finer than SVG text metrics are consistent across builds. So
`mind-render.mjs` asks for `channel: 'chromium'` rather than moving its
threshold, and says why at the launch. `PW_CHROMIUM` still overrides, which is
how the shell was identified. **Reproduce a CI-only failure before fixing it:**
the shell is at `chromium_headless_shell-<rev>/chrome-headless-shell-linux64/`,
and pointing `PW_CHROMIUM` at it reproduced all five failures here exactly. The
other seven suites pass on the shell, so only the one that measures text asks
for the other browser.

**A check nobody runs is a check that cannot fail.** The repository had twelve
arithmetic suites wired into CI one by one and eight browser suites wired into
nothing.

## Testing

`.github/workflows/ci.yml` runs two jobs on every push and pull request. The
first is `scripts/check.py` and `scripts/check-inline-js.mjs`, neither of which
needs a browser or a network. The second installs Chromium and runs
`scripts/axe.mjs`; it is separate so a contributor waiting on the static checks
does not wait on a browser download.

**The A Lab suites were in no workflow until 24 December 2026**, nine of
them at the time and ten now. Each was
fault-injected against a real failure when it was written, and then nothing ran
one of them again. They read the assembled globals out of the running page
rather than parsing the file, so each needs a server, and that is the whole
reason they were left out: the littlek suite serves the repository itself and
goes in as one command, and these did not.

**Each suite serves the repository itself now**, on a port the operating
system picks, so the CI step is ten `node` commands and starts nothing.
`ALAB_URL` still points a suite at a server already running, which is how to
drive one by hand. That replaced an earlier version of this step, which
backgrounded `python3 -m http.server 8299` and ran `alab/tests/*.mjs` against
it; the glob was the part worth keeping and it is gone, because **the step
names every suite and `scripts/check.py` fails on a suite that no workflow
names**. That check is the stronger guarantee: a glob runs a new suite and
says nothing when somebody writes one into a directory no workflow reads.
A new suite therefore needs a line in `ci.yml`, and CI tells you so.

`.github/workflows/subresources.yml` runs `scripts/subresources.py` weekly and
on demand, and on neither push nor pull request. It fetches each pinned CDN
file and compares its hash against the page's `integrity`, then follows every
citation the tools carry. It is kept out of CI on purpose: it talks to a dozen
third-party hosts, and a job cancelled by its own timeout cancels the run it
is part of. A hash that no longer matches fails. A link fails only on 404 or
410; a 403 or a timeout is reported and does not, because bot protection and
a slow afternoon at a ministry are not evidence that a page is gone.

Before 2026-09-22 the only workflow deployed to Pages and validated nothing, so
none of this was checked by anything. Seven checks have been fault-injected
against a real failure to confirm they bite, including the inline-script parse
and the tool count.
