// The arithmetic of regression-discontinuity, checked against rdrobust.
//
//   node regression-discontinuity/tests/core.mjs
//
// rdrobust-reference.json holds what rdrobust 2.1.1 (Python) returns, with
// its defaults, on seven data sets:
//   - the Lok Sabha 2019 to 2024 example the page opens on, with both outcomes;
//   - the US Senate elections data rdrobust ships (Cattaneo, Frandsen and
//     Titiunik 2015), with the bandwidths selected and with three pairs of
//     bandwidths given;
//   - a smooth simulated design with the cutoff at 0.3;
//   - integer test scores, where 97% of observations share a value with
//     another, so rdrobust's mass-point adjustment applies;
//   - a running variable rounded to three decimals, with ties just under the
//     20% share at which that adjustment starts;
//   - a sparse integer running variable, where the adjustment's rule of at
//     least ten distinct values in the pilot bandwidth binds;
//   - a straight line with a jump, where the pilot bandwidth for the bias
//     reaches the edge of the data and is capped there.
// The page's code is a port of rdrobust, so agreement here is the claim the
// page makes. Tolerances are relative, 1e-8 for everything.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no <script id="core"> in regression-discontinuity/index.html'); process.exit(1); }
const mod = { exports: {} };
new Function('module', m[1])(mod);
const RD = mod.exports;

let checks = 0; const errors = [];
const ok = (name, cond, detail = '') => { checks++; if (!cond) errors.push(`${name}${detail ? ': ' + detail : ''}`); };
const rel = (name, got, want, tol = 1e-8) => ok(name, Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `got ${got}, want ${want}`);

function readCsv(file) {
  const lines = fs.readFileSync(path.join(here, file), 'utf8').trim().split('\n');
  const head = lines[0].split(',').map(s => s.replace(/"/g, ''));
  return { head, rows: lines.slice(1).map(l => l.split(',')) };
}

const ref = JSON.parse(fs.readFileSync(path.join(here, 'rdrobust-reference.json'), 'utf8'));
for (const [name, c] of Object.entries(ref.cases)) {
  const d = readCsv(c.file), xi = d.head.indexOf(c.x), yi = d.head.indexOf(c.y);
  const x = d.rows.map(r => parseFloat(r[xi])), y = d.rows.map(r => parseFloat(r[yi]));
  const r = RD.rdrobust(y, x, c.c, c.hIn != null ? { h: c.hIn, b: c.bIn ?? c.hIn } : {});
  rel(`${name}: h`, r.h, c.h); rel(`${name}: b`, r.b, c.b);
  ['conventional', 'biasCorrected', 'robust'].forEach((k, j) => {
    rel(`${name}: ${k} estimate`, r[k].coef, c.coef[j]);
    rel(`${name}: ${k} standard error`, r[k].se, c.se[j]);
    rel(`${name}: ${k} p-value`, r[k].p, c.pv[j], 1e-7);
    rel(`${name}: ${k} interval, lower`, r[k].lo, c.ci[j][0]); rel(`${name}: ${k} interval, upper`, r[k].hi, c.ci[j][1]);
  });
  ok(`${name}: observations each side`, r.N[0] === c.N[0] && r.N[1] === c.N[1], `got ${r.N}, want ${c.N}`);
  ok(`${name}: observations within h`, r.Nh[0] === c.Nh[0] && r.Nh[1] === c.Nh[1], `got ${r.Nh}, want ${c.Nh}`);
  ok(`${name}: observations within b`, r.Nb[0] === c.Nb[0] && r.Nb[1] === c.Nb[1], `got ${r.Nb}, want ${c.Nb}`);
}
ok('the test scores trigger the mass-point adjustment', RD.rdrobust(...(() => { const d = readCsv('scores.csv'); return [d.rows.map(r => +r[1]), d.rows.map(r => +r[0])]; })(), 60).mass === true);
// A side where 30% of observations repeat a value is over rdrobust's 20%
// threshold even though the fixtures above sit far from it on either side.
{ const x = [], y = []; for (let i = 0; i < 100; i++) { const v = -1 + (i < 70 ? i : i - 70) / 70; x.push(+v.toFixed(4)); y.push(i % 7); x.push(0.01 + i / 100); y.push(i % 5 + 1); }
  const D = RD.prepare(y, x, 0); ok('a 30% share of repeated values counts as mass points', D.massL >= 0.2 && D.massL < 0.5 && RD.rdrobust(y, x, 0).mass === true, `share ${D.massL}`); }
ok('three-decimal ties stay under the mass-point threshold', RD.rdrobust(...(() => { const d = readCsv('some-ties.csv'); return [d.rows.map(r => +r[1]), d.rows.map(r => +r[0])]; })(), 0).mass === false);

// ---- pieces worked by hand
// Nearest-neighbour residuals with three matches. X = 0..5 evenly spaced,
// y = 0, 0, 0, 0, 0, 6. For the last point the three nearest are 2, 3, 4,
// all 0: residual sqrt(3/4) x 6. For the point at 4, the neighbours at 3 and 5
// are equally near, so both are taken along with the next one out, 2:
// J = 3, mean (0 + 0 + 6)/3 = 2, residual sqrt(3/4) x (0 - 2).
const X = [0, 1, 2, 3, 4, 5], Y = [0, 0, 0, 0, 0, 6], du = RD.dupsOf(X);
const res = RD.nnRes(X, Y, du.dups, du.id);
rel('nn residual at the end', res[5], Math.sqrt(3 / 4) * 6, 1e-14);
rel('nn residual with a tie in distance', res[4], Math.sqrt(3 / 4) * -2, 1e-14);
// Ties are matched as a whole group: X = 0, 1, 1, 1, 2 with matches 3.
const X2 = [0, 1, 1, 1, 2], d2 = RD.dupsOf(X2);
ok('duplicate groups and positions', d2.dups.join() === '1,3,3,3,1' && d2.id.join() === '1,1,2,3,1');
// At the first x = 1 the rest of its group gives two matches; the next
// values out, 0 and 2, are equally near and both join: J = 4, mean of
// 0, 6, 9, 0 is 3.75.
rel('a tie group is matched whole', RD.nnRes(X2, [0, 3, 6, 9, 0], d2.dups, d2.id)[1], Math.sqrt(4 / 5) * (3 - 3.75), 1e-14);
// The normal tail, against Python's math.erfc, and the type-2 quantile.
rel('two-sided p at z = 1.959963984540054', 2 * RD.pnorm(-1.959963984540054), 0.05, 1e-12);
rel('p at z = 5', 2 * RD.pnorm(-5), 5.733031437583892e-7, 1e-12);
rel('p at z = 0.3', 2 * RD.pnorm(-0.3), 0.7641771556220948, 1e-12);
ok('type-2 quantile of 1..4 at one half averages the middle two', RD.quantile2([4, 1, 3, 2], 0.5) === 2.5);
ok('type-2 quantile of 1..5 at a quarter', RD.quantile2([1, 2, 3, 4, 5], 0.25) === 2);
let threw = false; try { RD.rdrobust([1, 2, 3], [1, 2, 3], 5); } catch (e) { threw = /range/.test(e.message); }
ok('a cutoff outside the data is refused with a message', threw);

if (errors.length) { console.error(`FAIL: ${errors.length} of ${checks} checks on regression-discontinuity`); errors.forEach(e => console.error('  - ' + e)); process.exit(1); }
console.log(`OK: ${checks} checks on regression-discontinuity.`);
