// The arithmetic of wage-gap, checked against values worked outside it.
//
//   node wage-gap/tests/core.mjs
//
// simulated-1500.csv is 1,500 workers drawn by the page's own simulator
// (seed 11, the page's default settings). reference.json holds what
// statsmodels computes from that file: both groups' regressions with HC1
// standard errors, the two-fold decomposition with the pooled-with-dummy,
// men's and women's coefficients as the reference, and the three-fold
// decomposition. statsmodels' "neumark" option gives the same answer as its
// pooled-with-dummy option, so Neumark's version without the dummy was
// computed with numpy least squares instead.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no <script id="core"> in wage-gap/index.html'); process.exit(1); }
const mod = { exports: {} };
new Function('module', m[1])(mod);
const W = mod.exports;

let checks = 0; const errors = [];
const ok = (name, cond, detail = '') => { checks++; if (!cond) errors.push(`${name}${detail ? ': ' + detail : ''}`); };
const near = (name, got, want, tol = 1e-10) => ok(name, Math.abs(got - want) <= tol, `got ${got}, want ${want}`);

const lines = fs.readFileSync(path.join(here, 'simulated-1500.csv'), 'utf8').trim().split('\n').slice(1).map(l => l.split(',').map(Number));
const y = lines.map(r => r[0]), g = lines.map(r => r[1]), X = lines.map(r => r.slice(2));
const R = JSON.parse(fs.readFileSync(path.join(here, 'reference.json'), 'utf8')).values;
const names = ['intercept', 'education', 'experience', 'experience squared', 'urban', 'formal'];

// The simulator still draws the same sample, so the page's example is the one tested.
const sim = W.simulate(1500, 11, -0.15, 0.01, -4);
ok('the simulator reproduces the fixture', sim.y.every((v, i) => Math.abs(v - y[i]) < 1e-12) && sim.g.every((v, i) => v === g[i]) && sim.X.every((r, i) => r.every((v, j) => Math.abs(v - X[i][j]) < 1e-12)));

// ---- both regressions against statsmodels
for (const [grp, key] of [[1, 'A'], [0, 'B']]) {
  const idx = g.map((v, i) => v === grp ? i : -1).filter(i => i >= 0);
  const f = W.ols(idx.map(i => [1, ...X[i]]), idx.map(i => y[i]));
  names.forEach((n, j) => { near(`group ${key}: coefficient on ${n}`, f.beta[j], R['beta' + key][j]); near(`group ${key}: HC1 standard error on ${n}`, f.se[j], R['se' + key][j]); });
  near(`group ${key}: R-squared`, f.r2, R['r2' + key]);
}

// ---- the decompositions
for (const ref of ['pooledD', 'pooled', 'A', 'B']) {
  const r = W.decompose(y, g, X, ref);
  const [ex, un, gap] = R[ref];
  near(`${ref}: gap`, r.gap, gap); near(`${ref}: explained`, W.sum(r.expl), ex); near(`${ref}: unexplained`, W.sum(r.unexpl), un);
  near(`${ref}: explained and unexplained add to the gap`, W.sum(r.expl) + W.sum(r.unexpl), r.gap, 1e-12);
  near(`${ref}: three parts add to the gap`, W.sum(r.E) + W.sum(r.C) + W.sum(r.I), r.gap, 1e-12);
}
const r3 = W.decompose(y, g, X, 'A');
near('three-fold: endowments', W.sum(r3.E), R.three[0]); near('three-fold: coefficients', W.sum(r3.C), R.three[1]); near('three-fold: interaction', W.sum(r3.I), R.three[2]);
const rn = W.decompose(y, g, X, 'pooled');
names.forEach((n, j) => near(`Neumark: explained by ${n}`, rn.expl[j], R.pooledDetail[j]));
near('Neumark: the intercept explains nothing', rn.expl[0], 0, 1e-15);
// With men's coefficients as the reference, B's endowments at men's returns
// plus the coefficient part is the whole gap, and the coefficient part equals
// women's mean characteristics times the difference in returns.
const rB = W.decompose(y, g, X, 'B');
near('reference B: unexplained is women at the difference in returns', W.sum(rB.unexpl), rB.XA.reduce((s, x, j) => s + x * (rB.fA.beta[j] - rB.fB.beta[j]), 0));

// ---- by hand
// y = 1 + 2x exactly, so the fit is exact and the robust errors are zero.
const exact = W.ols([[1, 0], [1, 1], [1, 2], [1, 3]], [1, 3, 5, 7]);
near('exact fit: intercept', exact.beta[0], 1, 1e-12); near('exact fit: slope', exact.beta[1], 2, 1e-12); near('exact fit: R-squared', exact.r2, 1, 1e-12); near('exact fit: standard error', exact.se[1], 0, 1e-9);
let threw = false; try { W.ols([[1, 1], [1, 1], [1, 1]], [1, 2, 3]); } catch (e) { threw = /collinear/.test(e.message); }
ok('a column with no variation is refused with a message', threw);

if (errors.length) { console.error(`FAIL: ${errors.length} of ${checks} checks on wage-gap`); errors.forEach(e => console.error('  - ' + e)); process.exit(1); }
console.log(`OK: ${checks} checks on wage-gap.`);
