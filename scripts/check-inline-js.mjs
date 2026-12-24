/* ==========================================================================
   Every inline <script> in this repository parses.

       node scripts/check-inline-js.mjs

   This exists because `flipbook` was completely dead and nothing noticed.

   An HTML parser ends a <script> element at the first literal `</script` in
   the source, whatever the JavaScript around it thinks. flipbook builds a
   standalone HTML file in a template literal, and that template contains
   script tags. The author escaped one of them:

       <script>${lib}<\/script><script src="../js/dyslexia-font.js" …></script>
                    ^^ escaped                                       ^^ not

   The second one is a literal `</script`, so the browser ended the page's own
   script there, 10,417 characters in. What was left was an unterminated
   template literal inside an unterminated function, so the whole block threw
   `SyntaxError: Unexpected end of input` and **not one line of the tool ran**.
   No controls, no book, no export. The page rendered its markup perfectly and
   the only evidence was one line in the console.

   The test is the browser's own tokenisation: cut each <script> body at the
   first literal `</script`, then ask node to parse what is left. A block the
   parser would truncate does not parse, which is the whole point. No browser,
   no network, no dependency.

   The convention this enforces, for anyone emitting script tags from
   JavaScript: write `<\/script`. Always. The backslash means nothing to
   JavaScript and everything to the HTML parser.
   ========================================================================== */

import { readdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['node_modules', '.git', '.github', 'fonts', 'docs', 'aicc_analysis']);

async function pages(dir = ROOT, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || SKIP.has(e.name)) { continue; }
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { await pages(full, out); }
    else if (e.name.endsWith('.html')) { out.push(path.relative(ROOT, full)); }
  }
  return out.sort();
}

/* The browser's rule, not a JavaScript-aware one: a <script> ends at the first
   `</script` in the byte stream, inside a string or not. */
function blocks(html) {
  const found = [];
  const open = /<script\b([^>]*)>/gi;
  let m;
  while ((m = open.exec(html))) {
    if (/\bsrc=/i.test(m[1])) { continue; }
    const from = m.index + m[0].length;
    const end = html.indexOf('</script', from);
    // A data block (JSON-LD for search engines) is not JavaScript and is never
    // run; checking it as a script would fail on its first key. It is checked
    // as JSON instead, since a malformed one is silently ignored by Google.
    const json = /\btype=["']?application\/(?:ld\+)?json/i.test(m[1]);
    found.push({ line: html.slice(0, m.index).split('\n').length, json,
                 body: end === -1 ? html.slice(from) : html.slice(from, end),
                 terminated: end !== -1 });
    open.lastIndex = end === -1 ? html.length : end;
  }
  return found;
}

/* "use strict" is a directive only while nothing but string literals comes
   before it. One statement above it and the whole script silently becomes
   sloppy: a mistyped name makes a global instead of throwing, and `this` in
   a plain function becomes window. Nothing errors and nothing logs.

   littlek/index.html lost strict mode that way for six weeks, when a
   localStorage migration was inserted above the directive.

   Node does the parsing, because deciding this by reading the text means
   knowing a brace in a regex from a brace in a block. Two questions:

   is the "use strict" at the script's top level?  everything before it
     parses on its own only when the braces before it are balanced, so a
     directive inside a function (`(() => { 'use strict'; ... })`, which is
     correct and is what regression-discontinuity has) does not parse and is
     left alone;
   is the script actually strict?  `with` is a SyntaxError in strict mode
     and legal outside it, so appending one answers it without running
     anything. */
async function strictModeIsOff(body, parses) {
  const found = /(?:^|[;{}\n])[ \t]*(['"])use strict\1[ \t]*;/m.exec(body);
  if (!found) { return false; }
  const at = found.index + found[0].indexOf(found[1]);
  if (!await parses(body.slice(0, at))) { return false; }   // inside a function: fine
  return await parses(`${body}\n;with({}){}\n`);           // still legal: not strict
}

let checked = 0;
const failures = [];

for (const page of await pages()) {
  const html = await readFile(path.join(ROOT, page), 'utf8');
  for (const b of blocks(html)) {
    if (!b.body.trim()) { continue; }
    checked += 1;
    if (b.json) {
      try { JSON.parse(b.body); } catch (err) {
        failures.push({ page, line: b.line, why: `JSON: ${err.message}`, terminated: b.terminated });
      }
      continue;
    }
    let seq = 0;
    const parses = async code => {
      const file = path.join(tmpdir(), `inline-${process.pid}-${checked}-${seq += 1}.js`);
      await writeFile(file, code);
      try { await run(process.execPath, ['--check', file]); return true; }
      catch { return false; }
      finally { await unlink(file).catch(() => {}); }
    };

    const tmp = path.join(tmpdir(), `inline-${process.pid}-${checked}.js`);
    await writeFile(tmp, b.body);
    let parsed = true;
    try {
      await run(process.execPath, ['--check', tmp]);
    } catch (err) {
      parsed = false;
      const why = String(err.stderr || err).split('\n')
        .find(l => /SyntaxError|Unexpected/.test(l)) || 'did not parse';
      failures.push({ page, line: b.line, why: why.trim(), terminated: b.terminated });
    } finally {
      await unlink(tmp).catch(() => {});
    }

    if (parsed && await strictModeIsOff(b.body, parses)) {
      failures.push({ page, line: b.line, terminated: b.terminated,
                      why: '"use strict" is not the first statement here, so it is not a '
                         + 'directive and this script runs in sloppy mode' });
    }
  }
}

console.log(`Inline scripts: ${checked} block(s) across the site.`);
if (failures.length) {
  console.log('');
  for (const f of failures) {
    console.log(`  ${f.page}:${f.line}  ${f.why}`);
    if (!f.terminated) { console.log('    (this block has no closing </script> at all)'); }
  }
  console.error(`\nFAIL: ${failures.length} inline script problem(s).` +
                `\nA script tag written from JavaScript must escape its closing tag as <\\/script.` +
                `\nA "use strict" must be the first statement in its script or function to count.`);
  process.exit(1);
}
console.log('OK: every inline script parses.');
