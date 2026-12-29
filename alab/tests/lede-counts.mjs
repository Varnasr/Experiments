/* Every count a subject's lede states, against the chapter list it describes.
 *
 *   python3 -m http.server 8199 &          # from the REPO ROOT, not alab/:
 *                                          # the page loads ../js/dyslexia-font.js
 *   cd alab && ALAB_URL=http://localhost:8199/alab/ node tests/lede-counts.mjs
 *
 * The ledes are the first thing a reader is told about a subject, and
 * three of their claims had quietly stopped being true:
 *
 *   - The Sanskrit lede said "The twelve lessons are listed" against a
 *     list of thirteen, and named four grammar sections of the six that
 *     exist. Hindi named four of its eight.
 *   - Both said the grammar sections "carry the drills", which was true
 *     only while the lessons had no questions. LESSON_BANK gave them
 *     all some, and the sentence was never revisited.
 *   - `lesson:true` was authored on 23 source rows and dropped by the
 *     SUBJECTS chapter maps, which rebuild each chapter from an explicit
 *     field list, so the lessons-plus-grammar line under the book name
 *     could not render at all and every subject read "N chapters".
 *
 * None of that threw, and every other suite stayed green, because prose
 * and data had nothing joining them. This joins them. The language
 * ledes are now built from S.chapters, so the first two checks below
 * guard the builder; the rest are typed prose, and the test builds the
 * phrase it expects from the data and fails when the page does not
 * carry it.
 *
 * CLAIMS names every subject. A new subject fails here until somebody
 * decides whether its lede states a count, which is the point: the
 * failures above all began as a number nobody had to keep.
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

let chromium;
try { ({ chromium } = await import('playwright-core')); }
catch { console.error('playwright-core not installed. npm i playwright-core'); process.exit(2); }

const b = await chromium.launch(EXE ? { executablePath: EXE } : {});
const p = await b.newPage();
await p.goto(BASE, { waitUntil: 'load' });

const r = await p.evaluate(() => {
  const problems = [], lines = [];
  const w = n => NUMWORD[n] || n;

  /* What each typed lede claims, as a phrase built from the data. `null`
     means the lede states no count, which is a decision rather than an
     omission: English has no chapter total in its prose because its
     eight sections are not a book's chapters. */
  const CLAIMS = {
    sci:  S => [`all ${w(S.chapters.length)} chapters`,
                `The ${w(examChapterSet('sci').size)} that were set in the September paper`],
    math: S => [`${w(S.chapters.length)} chapters across Part 1 and Part 2`],
    sst:  S => [`both parts, ${w(S.chapters.length)} chapters`],
    /* Chapter 1 is the thinking half; the rest are the AI chapters. */
    ct:   S => [`the ${w(S.chapters.length - 1)} AI chapters`],
    eng:  () => [],
    hin:  S => null,                 /* built by langLede, checked below */
    skt:  S => null
  };

  Object.keys(SUBJECTS).forEach(id => {
    if (!(id in CLAIMS)) problems.push(`${id}: no entry in CLAIMS. Does its lede state a count?`);
  });
  /* The original defect was the flag going missing between the source
     rows and the chapter map, and nothing downstream could tell: with no
     lessons a subject reads as an ordinary run of chapters and every
     count still agrees with itself. So compare the two directly. */
  [['hin', typeof HIN === 'undefined' ? null : HIN],
   ['skt', typeof SKT === 'undefined' ? null : SKT]].forEach(([id, rows]) => {
    if (!rows) { problems.push(`${id}: source rows are not on the page`); return; }
    const src = rows.filter(c => c.lesson).length;
    const got = SUBJECTS[id] ? SUBJECTS[id].chapters.filter(c => c.lesson).length : 0;
    if (src !== got)
      problems.push(`${id}: ${src} source rows carry lesson:true and ${got} reach SUBJECTS. `
                  + `The chapter map rebuilds each chapter from an explicit field list; add the field.`);
  });
  Object.keys(CLAIMS).forEach(id => {
    if (!SUBJECTS[id]) problems.push(`CLAIMS names ${id}, which is not a subject any more`);
  });

  Object.keys(SUBJECTS).forEach(id => {
    setSubject(id);
    const S = SUBJECTS[id];
    const lede = (document.querySelector('#learnLede') || {}).textContent || '';
    const note = (document.querySelector('#bookNote') || {}).textContent || '';
    const ls = S.chapters.filter(c => c.lesson), gs = S.chapters.filter(c => !c.lesson);
    lines.push(`  ${id.padEnd(5)} ${String(S.chapters.length).padStart(2)} chapters`
             + `${ls.length ? ` (${ls.length} lessons + ${gs.length} grammar)` : ''}`);

    if (!lede.trim()) { problems.push(`${id}: no lede on the page at all`); return; }

    /* The two language subjects. langLede builds the sentence, so these
       check the builder rather than a typed string: the counts, and that
       every grammar section it promises to name is actually named. */
    if (ls.length) {
      const deva = DEVA_SUBJECTS.indexOf(id) !== -1;
      const lessonWord = id === 'hin' ? `The ${w(ls.length)} \u092a\u093e\u0920` : `The ${w(ls.length)} lessons`;
      const gramWord = id === 'hin'
        ? `The ${w(gs.length)} \u0935\u094d\u092f\u093e\u0915\u0930\u0923 sections`
        : `The ${w(gs.length)} grammar`;
      if (lede.indexOf(lessonWord) === -1)
        problems.push(`${id}: lede does not say "${lessonWord}" for ${ls.length} lessons`);
      if (lede.indexOf(gramWord) === -1)
        problems.push(`${id}: lede does not say "${gramWord}" for ${gs.length} grammar sections`);
      gs.forEach(c => {
        if (lede.indexOf(c.title) === -1)
          problems.push(`${id}: lede counts ${gs.length} grammar sections and does not name ch${c.n}, ${c.title}`);
      });
      if (!deva) problems.push(`${id}: has lessons but is not in DEVA_SUBJECTS`);
      if (note.indexOf(`${ls.length} lessons + ${gs.length} grammar`) === -1)
        problems.push(`${id}: book note reads "${note}", not the lessons-plus-grammar split`);
    } else {
      if (note.indexOf(`${S.chapters.length} chapters`) === -1)
        problems.push(`${id}: book note reads "${note}", not "${S.chapters.length} chapters"`);
      (CLAIMS[id] ? CLAIMS[id](S) || [] : []).forEach(phrase => {
        if (lede.indexOf(phrase) === -1)
          problems.push(`${id}: lede does not say "${phrase}"`);
      });
    }

    /* Claims that are cheap to keep honest and expensive to notice. */
    const allBanked = S.chapters.every(c => c.bank);
    if (lede.indexOf('questions behind it') !== -1 && !allBanked)
      problems.push(`${id}: lede promises questions behind every chapter and `
                  + `${S.chapters.filter(c => !c.bank).length} have none`);
    if (lede.indexOf('carry the drills') !== -1 && allBanked)
      problems.push(`${id}: lede says the grammar sections carry the drills, and every chapter has a bank`);
    if (lede.indexOf('Every chapter opens with a mind map') !== -1
        && !S.chapters.every(c => c.mind))
      problems.push(`${id}: lede promises a mind map on every chapter and `
                  + `${S.chapters.filter(c => !c.mind).length} have none`);
  });

  return { lines, problems };
});

r.lines.forEach(x => console.log(x));
r.problems.forEach(x => console.log('  FAIL ' + x));

await b.close();
if (server) server.close();
console.log(r.problems.length ? `\nFAIL — ${r.problems.length}` : '\nPASS');
process.exit(r.problems.length ? 1 : 0);
