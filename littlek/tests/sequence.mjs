/* The phonics path must never ask a child to read a letter he has not met.
 *
 *   node littlek/tests/sequence.mjs       # from the REPO ROOT
 *   LK_URL=http://host/littlek/ node littlek/tests/sequence.mjs
 *
 * It serves the repository itself, the way scripts/axe.mjs does, so CI runs
 * one command. A workflow step that backgrounds a server with `&` can hold
 * the step open after the test has finished, because the server inherits
 * the step's stdout and the runner waits on it.
 *
 * Module 2 teaches s a t p i n. Module 3 is called "First words to read"
 * and says six letters is enough to read real words. For a year it then
 * showed him cat, van, fish and bag, and handed him a book with c, h, m, r,
 * b, g, d, o and e in it. Nothing failed. The worksheet generated, the
 * answers marked, the book turned its pages. A six-year-old simply could
 * not do it, and the only way to find that out was to sit with him.
 *
 * That is the failure this file exists for. It is not a rendering check.
 * It compares the words a lesson asks him to DECODE against the spellings the
 * path has taught by that point, and those are different things: a picture
 * cue for first-sound work may be any word at all, because he answers from
 * the sound and never reads the spelling. So only the banks he has to read
 * or spell are checked, and they are named here one by one rather than
 * scraped, because a scrape that silently matches nothing passes.
 *
 * Until 1 December 2026 it checked one book, p4f, and checked it by LETTER.
 * That cannot be carried forward, because module 5 finishes the alphabet, so
 * from p5e on every letter is taught and a letter check passes everything.
 * The five later books went unchecked, and all five reached past their stage
 * exactly as module 3 had. The module 7 book, whose subject is sh and ch,
 * opened on "the sea" and closed on "sails", both vowel teams from module
 * 10; the module 9 book had "flew", "bird" and "rain"; and "Dad and Sam got
 * home" put a magic e in a module 4 book, six modules early.
 *
 * So the unit is now the grapheme, not the letter. See `undecodable` below.
 */
import { chromium } from 'playwright-core';
import { existsSync, readdirSync, readFile } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
                '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
                '.webmanifest': 'application/manifest+json' };

let server = null;
let BASE = process.env.LK_URL;
if (!BASE) {
  server = createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const file = path.join(ROOT, u);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    readFile(file, (err, body) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    });
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  BASE = `http://127.0.0.1:${server.address().port}/littlek/`;
}
const EXE = process.env.PW_CHROMIUM || (() => {
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
  if (!existsSync(base)) return undefined;
  for (const n of readdirSync(base)) {
    const c = path.join(base, n, 'chrome-linux', 'chrome');
    if (n.startsWith('chromium-') && existsSync(c)) return c;
  }
  return undefined;
})();

const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage();
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(e.message.split('\n')[0]));
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(1200);

const result = await page.evaluate(() => {
  // What the CHILD has to decode, lesson by lesson. Checking the word banks
  // instead would pass a lesson written as lsBlend(SET1.concat(FAM.at)),
  // which is the shape the original defect had: the bank was never wrong,
  // the lesson reached past it.
  const page = q => (q.type === 'readpage' ? [q.text] : []);   // the pages, not the title
  const DECODES = {
    p3a: q => [q.answer],                                   // blend and read
    p3b: q => [q.answer],                                   // hear it, spell it
    p3c: q => [q.prompt],                                   // read it, pick the vowel
    p3d: q => [q.prompt],                                   // read the caption
    p3e: q => [q.answer],                                   // blend four sounds
    p4c: q => (q.accept || []),                             // complete the word
    p4d: q => [q.prompt],                                   // read it, name the vowel
    p4f: page, p5e: page, p7e: page, p8e: page, p9e: page, p10e: page,
  };
  // The module each lesson sits in, which is what decides the spellings it may
  // use. The comprehension questions are deliberately not checked: an adult
  // reads those, and the 🔊 button says them, so "Which animal went slow?"
  // is not a word he decodes.
  const MODULE = { p3a: 3, p3b: 3, p3c: 3, p3d: 3, p3e: 3, p4c: 4, p4d: 4, p4f: 4,
                   p5e: 5, p7e: 7, p8e: 8, p9e: 9, p10e: 10 };
  const LETTERS = id => (MODULE[id] <= 3 ? P2_LETTERS : MODULE[id] === 4 ? P4_LETTERS
                                                      : 'abcdefghijklmnopqrstuvwxyz');

  // Spellings of more than one letter, and the module that teaches each.
  const TEAMS = [['sh',7],['ch',7],['th',7],['ng',7],['ck',7],
                 ['ee',10],['ea',10],['oo',10],['ai',10],['ay',10],['oa',10],['ow',10]];
  // Spellings this path never teaches. They have to be listed, because their
  // letters are all taught individually: "bird" is b-i-r-d, every one of them
  // a module 5 letter, and it is still not a word he can read, because "ir"
  // is one sound and no lesson ever gives it to him.
  const NEVER = ['igh','ou','ew','ir','ur','er','ar','or','oi','oy','aw','au',
                 'ue','ui','ph','wh','kn','wr','oe','ie','ei','ey'];
  const MAGIC_E = /^[a-z]*[bcdfghjklmnpqrstvwxz][aeiou][bcdfghjklmnpqrstvwxz]e$/;
  const SPELLINGS = TEAMS.concat(NEVER.map(p => [p, 99]))
                         .sort((a, b) => b[0].length - a[0].length);

  /* Why he cannot read this word yet, or null.
     Segment left to right, at each position taking the LONGEST spelling that
     matches, from the taught and the never-taught lists together. Taking the
     longest is what stops an overlap being misread: "near" is n + ea + r, and
     an earlier version of this that merely searched for substrings found the
     "ar" lying across the "ea" and failed a correct module 10 word.
     Blends (st, fr, spl) and the -s ending are deliberately not modelled.
     Both are taught later than some books use them, but both are made of
     letters he already has, one sound each, and the course treats them as
     fluency rather than as new spellings. Flagging them would fail almost
     every reader here and say nothing about whether a child can read it. */
  const undecodable = (word, mod, letters) => {
    const w = word.toLowerCase();
    // Magic e is a word shape, not a letter pair, so judge it first and do not
    // then also pick the word over for the "er" sitting inside "here".
    if (MAGIC_E.test(w)) return mod >= 9 ? null : 'magic-e(m9)';
    // A y on the end is a vowel this path never teaches (by, dry, happy). A y
    // at the START is the consonant from module 5, so only the last one counts.
    if (w.length > 1 && w.endsWith('y') && !/(ay|oy|ey)$/.test(w)) return 'final-y(never)';
    for (let i = 0; i < w.length; ) {
      const hit = SPELLINGS.find(([sp]) => w.startsWith(sp, i));
      if (hit) {
        if (hit[1] > mod) return `${hit[0]}(${hit[1] === 99 ? 'never' : 'm' + hit[1]})`;
        i += hit[0].length;
        continue;
      }
      if (letters.indexOf(w[i]) < 0) return `${w[i]}(not taught)`;
      i += 1;
    }
    return null;
  };

  // Learned by sight, so they are allowed to break every rule above. They are
  // taught in module 11, after all six books, which is how decodable readers
  // are normally built: a handful of sight words buys readable sentences.
  const TRICKY = new Set(TRICKY_WORDS.flat().map(w => w.toLowerCase()));
  const words = t => String(t).replace(/[^A-Za-z ]/g, ' ').split(' ').filter(w => w.length > 1);

  const perLesson = {};
  const sizes = {};
  Object.keys(DECODES).forEach(id => {
    const les = LESSONS[id];
    if (!les) { perLesson[id] = ['LESSON MISSING']; return; }
    const seen = new Set();
    for (let i = 0; i < 25; i++) {
      let qs = [];
      try { qs = les.gen(10, 'easy'); } catch (e) { perLesson[id] = ['THREW ' + e.message]; return; }
      qs.forEach(q => DECODES[id](q).forEach(t => words(t).forEach(w => seen.add(w.toLowerCase()))));
    }
    sizes[id] = seen.size;
    const letters = LETTERS(id);
    perLesson[id] = [...seen].filter(w => !TRICKY.has(w))
      .map(w => [w, undecodable(w, MODULE[id], letters)])
      .filter(([, why]) => why).map(([w, why]) => `${w} [${why}]`);
  });

  return {
    perLesson, sizes,
    bookModule: PHONICS_MODULES.find(m => m.lessons.some(l => l.id === 'p4f')) ? 'p4' : 'missing',
    lessons: Object.keys(LESSONS).length,
  };
});

const problems = [];
const check = (name, bad) => {
  if (bad.length) problems.push(`${name}: ${bad.join(', ')}`);
  console.log(`  ${bad.length ? 'FAIL' : 'ok  '}  ${name}`);
};

console.log(`Phonics sequence, against ${BASE}`);
const WHAT = {
  p3a: ['p3a blend and read', 's a t p i n'],
  p3b: ['p3b hear it and spell it', 's a t p i n'],
  p3c: ['p3c read it and pick the vowel', 's a t p i n'],
  p3d: ['p3d read the caption', 's a t p i n'],
  p3e: ['p3e blend four sounds', 's a t p i n'],
  p4c: ['p4c complete the word', 'satpinckehrmdgo'],
  p4d: ['p4d read it and name the vowel', 'satpinckehrmdgo'],
  p4f: ['p4f the first book', 'satpinckehrmdgo'],
  p5e: ['p5e the book with all the sounds', 'every letter, no teams, no magic e'],
  p7e: ['p7e the ship book', 'and sh ch th ng ck'],
  p8e: ['p8e the frog book', 'and blends'],
  p9e: ['p9e the kite book', 'and magic e'],
  p10e: ['p10e the rainy road book', 'and ee ea oo ai ay oa ow'],
};
Object.keys(WHAT).forEach(id => check(`${WHAT[id][0]} (${WHAT[id][1]})`,
                                       result.perLesson[id] || ['NOT CHECKED']));

// A generator that has quietly stopped producing words passes every
// "is each word allowed?" test there is, because there is nothing to fail.
// Set at about four fifths of what each lesson actually yields. The counts are
// deterministic, because 25 runs of a generator exhausts its bank, so these
// are tight on purpose: a stage that drops from three books to one loses about
// a third of its words and fails here, which is what keeps every stage holding
// more than one story for him.
const MINIMUM = { p3a: 10, p3b: 10, p3c: 10, p3d: 8, p3e: 10, p4c: 12, p4d: 14, p4f: 20,
                  p5e: 24, p7e: 34, p8e: 40, p9e: 40, p10e: 42 };
const thin = Object.entries(MINIMUM).filter(([id, m]) => (result.sizes[id] || 0) < m)
  .map(([id, m]) => `${id} yielded ${result.sizes[id] || 0} words, under ${m}`);
check('no lesson quietly stopped producing words', thin);

if (result.bookModule !== 'p4') problems.push('the first book is no longer in module 4');
if (pageErrors.length) problems.push('page errors: ' + pageErrors.join('; '));

console.log(`\n${result.lessons} lessons. Distinct words per lesson: ${JSON.stringify(result.sizes)}`);
await browser.close();
if (server) server.close();

if (problems.length) {
  console.error('\nFAIL');
  problems.forEach(p => console.error('  - ' + p));
  process.exit(1);
}
console.log('\nPASS: every word a lesson asks him to read is one he has met.');
