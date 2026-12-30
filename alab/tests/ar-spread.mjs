/* The assertion and reason questions must use more than one answer.
 *
 *   python3 -m http.server 8199        # from the REPO ROOT, not from alab/
 *   ALAB_URL=http://localhost:8199/alab/ node tests/ar-spread.mjs
 *
 * An assertion-reason question has four options, and the board uses all
 * four. Counted on the live page on 24 December 2026, the bank held 77 of
 * them and 76 answered either (a) or (c): option (b), both true with the
 * reason not explaining the assertion, and option (d), a false assertion
 * beside a true reason, had never been used in any subject at all. Hindi
 * and Sanskrit answered (a) every single time, 37 questions between them.
 *
 * That is not a data error and nothing else would report it. Every one of
 * those questions is correct on its own terms; the pattern only exists
 * across them, and a child who finds it scores well here and badly in the
 * hall, which is the opposite of what the app is for. The two options
 * nobody used are also the two that teach the most: (b) is the whole point
 * of the form, that two true statements need not be an explanation.
 *
 * So this walks the bank as the app assembles it and fails when a subject
 * with enough of these questions sits on one option, and when the bank as
 * a whole never shows an option at all. A subject that cannot yet be
 * spread is listed in EXEMPT with a reason and a date, and an exemption
 * that is no longer needed fails too, so the list cannot quietly outlive
 * the problem.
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

/* A subject whose questions all answer the same option, with the reason it
   has not been fixed and the date it was recorded. Taking a subject off
   this list is the fix; leaving it on once it has a spread fails below.

   Hindi and Sanskrit were exempted on 24 December 2026 because a (b) or a
   (d) in either means writing a false statement in Devanagari with the
   grammar right, and nobody who reads the language had read what was on
   the page. The owner set that reason aside on 29 December 2026, so both
   were given a spread and both exemptions are gone. The table is empty and
   that is the state to keep it in. */
const EXEMPT = {};

/* Below this many questions a single option is chance rather than a habit.
   Eight is two papers' worth of this question type. */
const MIN = 8;

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };

const b = await chromium.launch({ executablePath: EXE });
const p = await b.newPage();
const errors = [];
p.on('pageerror', e => errors.push(String(e)));
await p.goto(BASE + 'index.html', { waitUntil: 'load' });

const data = await p.evaluate(() => {
  const by = {}, all = {};
  let n = 0, opts = 0;
  for (const q of BANK) {
    if (q.t !== 'ar') continue;
    n++;
    by[q.s] = by[q.s] || {};
    by[q.s][q.a] = (by[q.s][q.a] || 0) + 1;
    all[q.a] = (all[q.a] || 0) + 1;
  }
  opts = AR_OPTS.length;
  return { by, all, n, opts };
});

ok(data.n > 0, `the page carries ${data.n} assertion-reason questions`);
ok(data.opts === 4, `AR_OPTS offers ${data.opts} options`);

/* every option the page offers must be the answer to something, or the
   reader never meets it and the fourth option is decoration */
for (let i = 0; i < data.opts; i++)
  ok((data.all[i] || 0) > 0,
     `option (${'abcd'[i]}) is the answer somewhere in the bank (${data.all[i] || 0} questions)`);

for (const [sid, counts] of Object.entries(data.by)) {
  const used = Object.keys(counts).length;
  const total = Object.values(counts).reduce((a, c) => a + c, 0);
  const spread = `${total} questions over ${used} option${used === 1 ? '' : 's'} ` +
                 `(${Object.entries(counts).map(([k, v]) => `${'abcd'[k]}:${v}`).join(' ')})`;
  if (EXEMPT[sid]) {
    /* a stale exemption is itself a failure: once a subject has a spread
       the reason no longer holds and the entry has to go */
    ok(used === 1, `${sid} is exempt and still flat, so the exemption stands: ${spread}`);
    if (used > 1) console.log(`     the exemption reads: ${EXEMPT[sid]}`);
    continue;
  }
  if (total < MIN) { console.log(`     ${sid}: ${spread}, under ${MIN}, not judged`); continue; }
  ok(used >= 2, `${sid} does not answer every one of these the same way: ${spread}`);
  if (total >= 20) ok(used >= 3, `${sid} has ${total} of them and uses ${used} of the four options`);
}

/* an exemption for a subject that has no such questions at all, or none in
   the bank, is also stale */
for (const sid of Object.keys(EXEMPT))
  ok(data.by[sid], `the exemption for ${sid} names a subject that still has these questions`);

ok(errors.length === 0, 'no page errors (' + errors.join(' | ') + ')');

await b.close();
if (server) server.close();
console.log('\n' + (fail ? 'FAIL — ' + fail : 'PASS'));
process.exit(fail ? 1 : 0);
