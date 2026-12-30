/* Structural check on the question bank.
 *
 *   python3 -m http.server 8199 &          # from the REPO ROOT, not alab/:
 *                                          # the page loads ../js/dyslexia-font.js
 *   cd alab && ALAB_URL=http://localhost:8199/alab/ node tests/bank-check.mjs
 *
 * It cannot tell you whether 7 x 98 is 686. It can tell you the things
 * that are wrong in a way nobody notices while authoring and every
 * learner notices immediately: an mcq whose answer index points past the
 * end of its options, two identical options so the shuffle offers the
 * same choice twice, a question filed against a chapter that does not
 * exist in its subject, a fill whose accepted answer normalises to
 * nothing (norm() strips punctuation, so "-" alone survives as ""), and
 * a fill that cannot distinguish a negative answer from a positive one,
 * because norm() strips the ASCII hyphen. That last one is not
 * hypothetical: it is how a question asking for the power in
 * 4.5 x 10^-5 would have accepted "5".
 *
 * It reads the assembled BANK out of the running page rather than
 * parsing the file, so it sees what the app sees after every push().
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

/* Chapters that offer practice and carry no written answer, with the
   reason. An entry here that no longer needs to be fails, so the list
   cannot outlive the gap.

   Six chapters were on it from 24 December 2026, five in Hindi and one in
   Sanskrit, because a written answer in either has to be composed and
   marked in Devanagari with the grammar right and no native reader had
   read what was on the page. The owner set that reason aside on 29
   December 2026 and the six answers were written, so the table is empty.
   Every chapter that offers practice now carries one. */
const NO_WRITTEN = {};

let chromium;
try { ({ chromium } = await import('playwright-core')); }
catch { console.error('playwright-core not installed. npm i playwright-core'); process.exit(2); }

const b = await chromium.launch(EXE ? { executablePath: EXE } : {});
const p = await b.newPage();
await p.goto(BASE, { waitUntil: 'load' });

const r = await p.evaluate((NO_WRITTEN) => {
  const problems = [];
  const chapters = {};
  Object.keys(SUBJECTS).forEach(id => {
    chapters[id] = new Set(SUBJECTS[id].chapters.map(c => c.n));
  });
  const perChapter = {}, perSubject = {}, seen = new Map();

  BANK.forEach((q, i) => {
    const sub = q.s || 'sci';                 /* science questions omit `s` */
    const where = `${sub} ch${q.c} #${i}`;
    perSubject[sub] = (perSubject[sub] || 0) + 1;
    const key = sub + ':' + q.c;
    perChapter[key] = (perChapter[key] || 0) + 1;

    if (!chapters[sub]) problems.push(`${where}: unknown subject`);
    else if (!chapters[sub].has(q.c)) problems.push(`${where}: no such chapter in ${sub}`);
    if (!q.e && q.t !== 'short') problems.push(`${where}: no explanation`);

    /* Identical question text twice in one chapter is not merely
       repetitive. QID() is subject + chapter + a hash of the question
       text, so two such questions share one identity: the mistakes book
       and the seen-list cannot tell them apart, and clearing one clears
       the other. Generic stems are how this happens in practice, and
       "Which is correct?" appearing twice in a grammar chapter is the
       usual way in. */
    const text = norm(q.q || '');
    if (text) {
      const k = key + '|' + text;
      if (seen.has(k)) problems.push(`${where}: duplicate of #${seen.get(k)}`);
      else seen.set(k, i);
    }

    if (q.t === 'mcq') {
      if (!Array.isArray(q.o) || q.o.length < 2) problems.push(`${where}: mcq needs options`);
      else {
        if (!(Number.isInteger(q.a) && q.a >= 0 && q.a < q.o.length))
          problems.push(`${where}: answer index ${q.a} outside 0..${q.o.length - 1}`);
        /* Compare what the learner sees, not the normalised form. An
           earlier version used norm(), which strips apostrophes and case
           and so declared "He said, &ldquo;Come in.&rdquo;" a duplicate of
           "He said &ldquo;come in&rdquo;." in a punctuation question where
           the difference IS the question. mcq marking goes by index, so
           only the visible text has to differ. */
        const shown = q.o.map(o => plain(o).trim());
        if (new Set(shown).size !== shown.length)
          problems.push(`${where}: two options read the same on screen`);
        if (shown.some(o => !o)) problems.push(`${where}: an option is empty`);
      }
    } else if (q.t === 'tf') {
      if (typeof q.a !== 'boolean') problems.push(`${where}: tf answer is not a boolean`);
    } else if (q.t === 'fill') {
      if (!Array.isArray(q.a) || !q.a.length) problems.push(`${where}: fill needs answers`);
      else {
        q.a.forEach(acc => {
          if (!norm(acc)) problems.push(`${where}: accepted answer "${acc}" normalises to nothing`);
        });
        /* norm() strips "-", so a fill cannot hold a sign. */
        if (q.a.some(acc => /^[\s]*[-−]\s*[\d.]/.test(String(acc))))
          problems.push(`${where}: fill answer is negative; norm() strips the sign, so "5" would pass for "-5". Use mcq or num.`);
      }
    } else if (q.t === 'num') {
      if (typeof q.a !== 'number' || !isFinite(q.a)) problems.push(`${where}: num answer is not a finite number`);
      if (q.u === undefined) problems.push(`${where}: num has no unit field (use '' if unitless)`);
      if (!q.w) problems.push(`${where}: num has no working`);
    } else if (q.t === 'match') {
      if (!Array.isArray(q.pairs) || q.pairs.length < 2) problems.push(`${where}: match needs pairs`);
      else {
        /* This block used to allow a repeated right-hand value, on the
           reasoning that a categorisation match puts several items in
           one category and practice marks by value, so either copy
           counts. That is true of practice and false of the printed
           sheet, which nobody had looked at: there the same words appear
           under two numbers, so two numbers are right for one letter,
           and keyFor resolves the pairing with right.indexOf(text) and
           prints only the first. Three questions were in that state
           (sci 4, sst 1, eng 5) and are one-to-one pairings now. A
           repeated left-hand item is the same fault from the other side.
           Distinct rights also subsume the old check for a single
           right-hand value across every pair, which is why it is gone. */
        const lefts = q.pairs.map(x => norm(x[0]));
        const rights = q.pairs.map(x => norm(x[1]));
        if (new Set(lefts).size !== lefts.length)
          problems.push(`${where}: two left-hand items are identical`);
        if (new Set(rights).size !== rights.length)
          problems.push(`${where}: two right-hand values are identical, so one letter has two correct numbers`);
      }
    } else if (q.t === 'short') {
      if (!q.a) problems.push(`${where}: short answer has no model answer`);
    } else if (q.t === 'ar') {
      /* Assertion and reason: the options are the fixed AR_OPTS set, so
         only the two statements and the answer index are per-question. */
      if (!q.as || !q.rs) problems.push(`${where}: ar needs both an assertion and a reason`);
      if (!(Number.isInteger(q.a) && q.a >= 0 && q.a < AR_OPTS.length))
        problems.push(`${where}: ar answer index ${q.a} outside 0..${AR_OPTS.length - 1}`);
    } else {
      problems.push(`${where}: unknown type ${q.t}`);
    }
  });

  /* A chapter the app offers to practise but has nothing behind. */
  Object.keys(SUBJECTS).forEach(id => {
    SUBJECTS[id].chapters.forEach(c => {
      if (c.bank && !perChapter[id + ':' + c.n])
        problems.push(`${id} ch${c.n}: offers practice and has no questions`);
    });
  });

  /* The written half. Every board paper here is answered in writing and
     marked for method, so a chapter a learner can only tick their way
     through is a chapter that prepares them for the wrong exam. This was
     found three times by hand before it was checked: Maths held 250
     questions and no written answer at all, English 145 with two, and AI
     and Thinking one per chapter. Each looked complete in the practice
     tab, because a worksheet of ticks still generates and still marks.
     The floor is one written answer per chapter, which is low on
     purpose: it catches an absence, not a shortage. */
  const written = {}, ar = {}, arSub = {};
  BANK.forEach(q => {
    if (q.t === 'short') written[q.s + ':' + q.c] = (written[q.s + ':' + q.c] || 0) + 1;
    if (q.t === 'ar') {
      ar[q.s + ':' + q.c] = (ar[q.s + ':' + q.c] || 0) + 1;
      arSub[q.s] = (arSub[q.s] || 0) + 1;
    }
  });
  Object.keys(SUBJECTS).forEach(id => {
    SUBJECTS[id].chapters.forEach(c => {
      const k = id + ':' + c.n;
      if (!c.bank) return;
      if (!written[k] && !NO_WRITTEN[k])
        problems.push(`${id} ch${c.n}: offers practice and has no written answer`);
      if (written[k] && NO_WRITTEN[k])
        problems.push(`${id} ch${c.n}: listed in NO_WRITTEN (${NO_WRITTEN[k]}) and now has ${written[k]}; take it off the list`);
      /* The same floor for assertion and reason, and it has to be per
         chapter. Counting per subject is what let this hide: on 29
         December 2026 five Hindi chapters (12, 14, 16, 17, 18) and three
         Sanskrit ones (16, 17, 19) offered practice and carried none,
         while Hindi held fifteen spread over four options and passed
         every check there was. A child revising one of those eight
         chapters alone could never be shown the form, because practice
         draws from the chapter. ar-spread.mjs still reads per subject,
         because what it measures is whether all four options get used,
         and that question only has enough questions behind it at the
         level of a subject. */
      if (!ar[k]) problems.push(`${id} ch${c.n}: offers practice and has no assertion and reason question`);
      /* And a floor on how much practice a chapter offers at all.
         Eighteen is not invented: on 29 December 2026 it was already the
         lowest count in Science, Social Science and AI and Thinking, and
         English and Maths sat at twenty, so five of the seven subjects
         met it without being asked to. Hindi was under it in all
         eighteen chapters and Sanskrit in eighteen of nineteen, so a
         child revising a grammar chapter in either had two thirds of the
         practice a Science chapter gave. Raising the floor means writing
         questions in a language no native speaker here reads, which is
         why it is a floor and not a target. */
      if (perChapter[k] && perChapter[k] < 18)
        problems.push(`${id} ch${c.n}: ${perChapter[k]} questions, under the floor of 18`);
    });
    /* And one for a subject with no chapter offering practice at all,
       which the per-chapter floor above cannot reach. */
    if (!arSub[id]) problems.push(`${id}: no assertion and reason question in the whole subject`);
  });
  Object.keys(NO_WRITTEN).forEach(k => {
    const [id, n] = k.split(':');
    if (!SUBJECTS[id] || !SUBJECTS[id].chapters.some(c => c.bank && String(c.n) === n))
      problems.push(`NO_WRITTEN names ${k}, which offers no practice; take it off the list`);
  });

  return { total: BANK.length, perSubject, perChapter, written, problems };
}, NO_WRITTEN);

console.log('questions:', r.total);
Object.keys(r.perSubject).sort().forEach(k => {
  const chs = Object.keys(r.perChapter).filter(x => x.startsWith(k + ':'));
  const counts = chs.map(x => r.perChapter[x]);
  const wr = chs.reduce((a, x) => a + (r.written[x] || 0), 0);
  console.log(`  ${k.padEnd(5)} ${String(r.perSubject[k]).padStart(4)}  across ${chs.length} chapters,`
            + ` fewest ${Math.min(...counts)}, most ${Math.max(...counts)},`
            + ` ${wr} written`);
});
r.problems.slice(0, 40).forEach(x => console.log('  FAIL ' + x));
if (r.problems.length > 40) console.log(`  ... and ${r.problems.length - 40} more`);

await b.close();
if (server) server.close();
console.log(r.problems.length ? `\nFAIL — ${r.problems.length}` : '\nPASS');
process.exit(r.problems.length ? 1 : 0);
