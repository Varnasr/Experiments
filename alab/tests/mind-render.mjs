/* Render check for the mind maps and the check-the-book layer.
 *
 *   python3 -m http.server 8199 &          # from the REPO ROOT, not alab/:
 *                                          # the page loads ../js/dyslexia-font.js
 *   cd alab && ALAB_URL=http://localhost:8199/alab/ node tests/mind-render.mjs
 *
 * Needs playwright-core and a Chromium. Neither is vendored here, so the
 * script resolves both and says what is missing rather than failing oddly:
 *
 *   npm i playwright-core
 *   PW_CHROMIUM=/path/to/chrome node tests/mind-render.mjs
 *
 * Why this exists. mindSVG() wraps its own text, because SVG will not wrap
 * and <foreignObject> does not print reliably, so the wrap widths are a
 * character count standing in for a pixel measurement. A test that checked
 * that arithmetic against itself would pass while the text ran off the
 * card. This one asks the browser for each text node's real getBBox and
 * compares it against the column the layout gave it. At a 41-character
 * leaf it found two lines 1.4px and 2.6px over; hence 38.
 *
 * On the font, which is the whole point. The wrapping is measured through a
 * canvas context, so the measurement is only as good as the face it is taken
 * in, and Google Fonts is unreachable from CI and from the agent sandbox. Run
 * `bash tests/fetch-fonts.sh <dir>` once and pass ALAB_FONTS=<dir> and this
 * serves the real Baloo 2 and Nunito Sans from disk, so it measures what a
 * phone renders. Without it the system fallback is measured instead — a wider
 * face, so the check stays conservative rather than wrong — and the run says
 * which of the two it did. The blocked font request is the only network error
 * tolerated below.
 */
import { chromiumPath } from '../../scripts/chromium-path.mjs';
import { readFile as _readFile } from 'node:fs';
import { createServer as _createServer } from 'node:http';
import * as _path from 'node:path';
import { fileURLToPath as _fileURLToPath } from 'node:url';
/* Serves the repository itself, so the CI step is one command. A workflow step
   that backgrounds a server with `&` can hold itself open after the test has
   finished, because the server inherits the step's stdout. ALAB_URL still
   points this at a server you are already running. */
const _ROOT = _path.resolve(_path.dirname(_fileURLToPath(import.meta.url)), '..', '..');
const _TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
                 '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
                 '.webmanifest': 'application/manifest+json' };
let server = null;
let BASE = process.env.ALAB_URL;
if (!BASE) {
  server = _createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const file = _path.join(_ROOT, u);
    if (!file.startsWith(_ROOT)) { res.writeHead(403); return res.end(); }
    _readFile(file, (err, body) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': _TYPES[_path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    });
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  BASE = `http://127.0.0.1:${server.address().port}/alab/`;
}
const EXE = process.env.PW_CHROMIUM || chromiumPath();
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/* Serve the webfonts from disk when they have been fetched, so the wrapping
   is measured in the shipped face rather than in whatever the box falls back
   to. See tests/fetch-fonts.sh. */
const FONTS = process.env.ALAB_FONTS && existsSync(join(process.env.ALAB_FONTS, 'gf-local.css'))
  ? process.env.ALAB_FONTS : null;
const TYPE = { woff2:'font/woff2', woff:'font/woff', ttf:'font/ttf' };
async function serveFonts(page){
  if(!FONTS) return;
  await page.route('https://fonts.googleapis.com/**', r =>
    r.fulfill({ contentType:'text/css', body:readFileSync(join(FONTS, 'gf-local.css')) }));
  await page.route('**/fonts/*.woff2', r => {
    const name = r.request().url().split('/').pop().split('?')[0];
    const f = join(FONTS, 'fonts', name);
    if(!existsSync(f)) return r.abort();
    r.fulfill({ contentType:TYPE.woff2, body:readFileSync(f) });
  });
}
/* Playwright's own default path carries the version it shipped with, so a
   newer playwright-core against an older vendored Chromium looks like "not
   installed". Find whatever is actually on disk instead. */

let chromium;
try { ({ chromium } = await import('playwright-core')); }
catch { console.error('playwright-core not installed. npm i playwright-core'); process.exit(2); }

/* This suite asserts pixel widths, so it has to run in the browser those were
   measured in. Playwright launches the headless shell by default, and the
   shell shapes Nunito Sans about 0.4% wider than full Chromium: 156.0px
   against 155.4px for "Water is the universal solvent" at 11.5px. Accumulated
   across a 280px leaf column that is 2 to 4px, which is what made five
   subjects report overflow the first time CI ran this and nothing report it
   here. Neither reading is wrong and nothing is clipped, because the column
   keeps a 10px margin and the check for text leaving the viewBox passes in
   both; the margin assertion is simply finer than SVG text metrics are
   consistent across builds. So ask for full Chromium rather than move the
   threshold. PW_CHROMIUM still overrides, which is how the shell was
   identified as the difference. */
const b = await chromium.launch(EXE ? { executablePath: EXE } : { channel: 'chromium' });
let fail = 0;
const say = (ok, msg) => { if (!ok) fail++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };
/* The font CDN was unreachable in the sandbox when this was written and is
   reachable now, so the shipped face is what gets measured either way. */
const realError = e => !/fonts\.(googleapis|gstatic)\.com|ERR_CERT_AUTHORITY_INVALID/.test(e);

const open = async (w, h) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await serveFonts(p);
  await p.goto(BASE, { waitUntil: 'load' });
  /* The Learn view redraws once on document.fonts.ready, because a map
     wrapped before the webfont arrived is laid out for the wrong widths.
     Wait for that, or this measures the pre-swap layout.
     Waiting once before the click leaves the rest to a fixed pause: the
     stylesheet can still be in flight when the first wait resolves, so the
     face and the redraw arrive afterwards. Waiting again once the view exists
     is cheaper than guessing at a number. This was not what made CI disagree
     with this machine the first time anything ran it; that was the browser,
     and the launch below says so. */
  await p.evaluate(() => document.fonts.ready).catch(() => {});
  await p.click('#tab-learn');
  await p.evaluate(() => document.fonts.ready).catch(() => {});
  await p.waitForFunction(() => document.querySelectorAll('#learnList svg.mind').length > 0,
                          null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(FONTS ? 700 : 500);
  return { p, errs };
};
console.log(FONTS
  ? 'measuring in the shipped webfonts (ALAB_FONTS=' + FONTS + ')'
  : 'measuring in the SYSTEM FALLBACK face: run tests/fetch-fonts.sh and set ALAB_FONTS for the real thing');

/* Expected per subject: how many chapters, and how many of them carry a
   mind map. A subject still on the arrow-line fallback shows 0 maps and
   that is not a failure; a subject that drops from what it had is. */
const SUBJECTS = [
  { id:'sci',  chapters:13, maps:13 },
  { id:'math', chapters:14, maps:14 },
  { id:'skt',  chapters:19, maps:19 },
  { id:'hin',  chapters:18, maps:18 },
  { id:'eng',  chapters:8,  maps:8  },
  { id:'sst',  chapters:15, maps:15 },
  { id:'ct',   chapters:5,  maps:5  }
];
const CHECKS = { sst:22, math:14, ct:5, sci:15, hin:19, eng:8, skt:19 };
/* check-the-book entries, by subject. A subject absent from this table
   means zero, so a subject that gains its first notes fails here until it
   is added, which is how the Sanskrit and English passes were caught. */

const measure = () => {
  const svgs = [...document.querySelectorAll('#learnList svg.mind')];
  const over = [];
  svgs.forEach((s, si) => {
    /* The columns are read off the element, not restated here, so the
       test and the layout cannot drift apart without one of them moving. */
    const W = s.viewBox.baseVal.width, H = s.viewBox.baseVal.height;
    const BR_L = +(s.querySelector('.t-br')?.getAttribute('x') ?? 200);
    [...s.querySelectorAll('text')].forEach(t => {
      const bb = t.getBBox(), cls = t.getAttribute('class');
      const lim = cls === 't-leaf' ? W - 10 : cls === 't-br' ? BR_L + 176 : W;
      if (bb.x + bb.width > lim + 1)
        over.push({ i: si + 1, cls, by: +(bb.x + bb.width - lim).toFixed(1),
                    text: t.textContent.slice(0, 44) });
      if (bb.y < -1 || bb.y + bb.height > H + 1)
        over.push({ i: si + 1, cls, vertical: true, text: t.textContent.slice(0, 30) });
    });
  });
  return {
    cards: document.querySelectorAll('#learnList .syl').length,
    maps: svgs.length,
    visible: svgs.filter(s => s.getBoundingClientRect().width > 100).length,
    labelled: svgs.filter(s => s.querySelector('title')?.textContent.trim()).length,
    fallbackShown: [...document.querySelectorAll('#learnList .mindfall')]
                     .filter(e => getComputedStyle(e).display !== 'none').length,
    fallbacks: document.querySelectorAll('#learnList .mindfall').length,
    arrowLines: document.querySelectorAll('#learnList .cmap').length,
    checks: document.querySelectorAll('#learnList .chk').length,
    treesShown: svgs.filter(s => getComputedStyle(s).display !== 'none').length,
    over
  };
};

/* ---- a screen with room for the tree ---- */
const { p, errs } = await open(1100, 900);
let totalMaps = 0;
for (const sub of SUBJECTS) {
  await p.click(`button[data-subj="${sub.id}"]`);
  await p.waitForTimeout(250);
  const r = await p.evaluate(measure);
  totalMaps += r.maps;
  say(r.cards === sub.chapters, `${sub.id}: ${sub.chapters} chapters listed (got ${r.cards})`);
  say(r.maps === sub.maps, `${sub.id}: ${sub.maps} mind maps (got ${r.maps})`);
  say(r.maps + r.arrowLines === r.cards,
      `${sub.id}: every card has a map or the arrow line (${r.maps}+${r.arrowLines} vs ${r.cards})`);
  say(r.visible === r.maps, `${sub.id}: every tree visible on a wide screen (${r.visible}/${r.maps})`);
  say(r.labelled === r.maps, `${sub.id}: every tree has a <title> (${r.labelled}/${r.maps})`);
  say(r.fallbackShown === 0, `${sub.id}: nested list hidden on a wide screen (${r.fallbackShown} showing)`);
  say(r.checks === (CHECKS[sub.id] || 0),
      `${sub.id}: ${CHECKS[sub.id] || 0} check-the-book entries (got ${r.checks})`);
  say(r.over.length === 0, `${sub.id}: no text overflows its column (${r.over.length} over)`);
  r.over.slice(0, 6).forEach(o => console.log('       ' + JSON.stringify(o)));
}
say(totalMaps === SUBJECTS.reduce((a, s) => a + s.maps, 0), `${totalMaps} mind maps in total`);
const real = errs.filter(realError);
say(real.length === 0, `no page errors (${real.length})`);
real.slice(0, 4).forEach(e => console.log('       ' + e.slice(0, 160)));

/* ---- a phone ---- */
const { p: m, errs: merrs } = await open(390, 844);
for (const sub of SUBJECTS.filter(s => s.maps)) {
  await m.click(`button[data-subj="${sub.id}"]`);
  await m.waitForTimeout(250);
  const r = await m.evaluate(measure);
  const w = await m.evaluate(() => [document.documentElement.scrollWidth,
                                   document.documentElement.clientWidth]);
  say(w[0] <= w[1], `${sub.id}: no sideways scroll at 390px (${w[0]} vs ${w[1]})`);
  say(r.treesShown === 0, `${sub.id}: tree hidden on a phone (${r.treesShown} showing)`);
  say(r.fallbackShown === sub.maps, `${sub.id}: all ${sub.maps} nested lists shown (got ${r.fallbackShown})`);
  say(r.checks === (CHECKS[sub.id] || 0), `${sub.id}: check entries present on a phone (got ${r.checks})`);
}
say(merrs.filter(realError).length === 0, 'no page errors on a phone');

await b.close();
if (server) server.close();
console.log(fail ? `\nFAIL — ${fail}` : '\nPASS');
process.exit(fail ? 1 : 0);
