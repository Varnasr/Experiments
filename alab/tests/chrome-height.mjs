/* How much of a phone screen is spent on chrome before the day's work.
 *
 *   python3 -m http.server 8199 &          # from the REPO ROOT
 *   cd alab && ALAB_URL=http://localhost:8199/alab/ node tests/chrome-height.mjs
 *
 * On a 390x844 phone the masthead measured 349px: 41 per cent of the screen
 * given to a title, seven subject pills, a filter that did nothing on the tab
 * you land on, and six tabs. Nothing on the page said so, and on a desktop it
 * is invisible, which is why it survived.
 *
 * The budget is a third of the viewport. It was a quarter for one build, and
 * that build bought the difference by scrolling the seven subjects in a
 * single row — 46px shorter, and wrong: the row ran off the screen edge with
 * English half-cut, so Social Science and AI & Thinking were reachable only
 * by a swipe nothing advertised. The pills wrap again and the budget moved to
 * fit them. Hence the assertion below that every subject is inside the
 * viewport: the cheap way to pass a height budget is to hide something, and
 * hiding it off the right edge counts.
 *
 * All six tabs and all seven subjects must also hit a 40px touch target.
 */
import { chromium } from 'playwright-core';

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

let fail = 0;
const ok = (c, m) => { if(!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };

const b = await chromium.launch(EXE ? { executablePath: EXE } : {});
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e)));
await p.goto(BASE, { waitUntil: 'load' });
await p.waitForTimeout(400);
await p.evaluate(() => window.scrollTo(0, 0));

const m = await p.evaluate(() => {
  const h = document.querySelector('header.mast');
  const pills = Array.from(document.querySelectorAll('#subjSeg button'));
  const tabs = Array.from(document.querySelectorAll('.tab')).filter(t => !t.hidden);
  const seg = document.querySelector('#subjSeg');
  return {
    header: Math.round(h.getBoundingClientRect().height),
    viewport: window.innerHeight,
    pills: pills.length,
    pillShort: pills.filter(x => x.getBoundingClientRect().height < 40).length,
    tabs: tabs.length,
    tabShort: tabs.filter(x => x.getBoundingClientRect().height < 40).length,
    segScrolls: seg.scrollWidth > seg.clientWidth + 1,
    pillsOnScreen: pills.filter(x => {
      const r = x.getBoundingClientRect();
      return r.left >= -1 && r.right <= window.innerWidth + 1;
    }).length,
    sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    filterOnToday: !document.querySelector('#examFilter').hidden
  };
});

const budget = Math.round(m.viewport * 0.33);
ok(m.header <= budget, `masthead is ${m.header}px of ${m.viewport} (${Math.round(m.header / m.viewport * 100)}%), budget ${budget}px`);
ok(m.pills === 7, `all seven subjects are still there (${m.pills})`);
ok(m.pillShort === 0, `every subject pill is a 40px touch target (${m.pillShort} too short)`);
ok(m.tabs === 6, `all six tabs are still there (${m.tabs})`);
ok(m.tabShort === 0, `every tab is a 40px touch target (${m.tabShort} too short)`);
ok(m.pillsOnScreen === 7, `all seven subjects are inside the viewport, not off a scroll edge (${m.pillsOnScreen})`);
ok(!m.segScrolls, 'the subject row wraps rather than scrolling sideways');
ok(!m.sideways, 'the page itself does not scroll sideways');
ok(!m.filterOnToday, 'the exam filter is not shown on Today, where it does nothing');

/* And not on Learn either, with no exam entered. Until 29 December 2026 this
   asserted the opposite, and passed, because examChapterSet fell back to the
   six Science chapters of the September 2026 paper whenever no exam was
   configured: there was always a set to filter by, three months after the
   paper. With the fallback gone the button has nothing to narrow and
   refreshExamFilter hides it, which is the honest state. That it appears once
   an exam IS configured is asserted in exam-syllabus.mjs, which seeds one;
   seeding an exam here would change the countdown strip and so the header
   height this suite exists to measure. */
await p.click('#tab-learn');
await p.waitForTimeout(200);
ok(await p.evaluate(() => document.querySelector('#examFilter').hidden),
   'with no exam entered, the exam filter stays hidden on Learn too');

/* Switching subject from the last pill still works and repaints the app. */
await p.click('[data-subj="ct"]');
await p.waitForTimeout(400);
ok(await p.evaluate(() => document.documentElement.getAttribute('data-subject') === 'ct'),
   'choosing the last subject switches to it');

ok(errs.length === 0, 'no page errors (' + errs.join(' | ') + ')');

await b.close();
if (server) server.close();
console.log('\n' + (fail ? 'FAIL — ' + fail : 'PASS'));
process.exit(fail ? 1 : 0);
