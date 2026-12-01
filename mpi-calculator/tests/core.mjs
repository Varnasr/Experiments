// The arithmetic of mpi-calculator, checked against values worked outside it.
//
//   node mpi-calculator/tests/core.mjs
//
// The reference values for the simulated example were computed in Python with
// exact fractions, so that a score of 1/6 + 1/6 is exactly 1/3 there and the
// page's floating-point comparison has something exact to agree with. The
// small cases are worked by hand in the comments.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no <script id="core"> in mpi-calculator/index.html'); process.exit(1); }
const mod = { exports: {} };
new Function('module', m[1])(mod);
const MP = mod.exports;

let checks = 0; const errors = [];
const ok = (name, cond, detail = '') => { checks++; if (!cond) errors.push(`${name}${detail ? ': ' + detail : ''}`); };
const near = (name, got, want, tol = 1e-12) => ok(name, Math.abs(got - want) <= tol, `got ${got}, want ${want}`);

// ---- by hand: four people, three indicators weighted 2, 1, 1 (a half, a quarter, a quarter)
// scores: A 1.00, B 0.50, C 0.25, D 0. With k = 0.5, A and B are poor.
const four = [[1, 1, 1], [1, 0, 0], [0, 1, 0], [0, 0, 0]].map(d => ({ d, w: 1, g: 'x' }));
let r = MP.index(four, [2, 1, 1], 0.5);
near('by hand: H is 2 of 4', r.H, 0.5); near('by hand: A is (1 + 0.5)/2', r.A, 0.75); near('by hand: M0', r.M0, 0.375);
near('by hand: first indicator, poor and deprived', r.indicators[0].censored, 0.5); near('by hand: second indicator, deprived', r.indicators[1].uncensored, 0.5);
near('by hand: second indicator, poor and deprived', r.indicators[1].censored, 0.25); near('by hand: first indicator carries two thirds of the index', r.indicators[0].contribution, 2 / 3);
near('by hand: C is vulnerable', r.vulnerable, 0.25); near('by hand: A and B are severe', r.severe, 0.5);
// Unequal sampling weights: A stands for 3 people, the others for 1 each.
r = MP.index(four.map((x, i) => ({ ...x, w: i === 0 ? 3 : 1 })), [2, 1, 1], 0.5);
near('weighted: H is 4 of 6', r.H, 4 / 6); near('weighted: A is (3 x 1 + 0.5)/4', r.A, 0.875);
// A score that only reaches the cutoff by adding thirds: 1/6 + 1/6 is 1/3.
r = MP.index([{ d: [1, 1, 0, 0, 0, 0], w: 1, g: 'x' }, { d: [1, 0, 0, 0, 0, 0], w: 1, g: 'x' }], [1, 1, 1, 1, 1, 1], 1 / 3);
near('two sixths reach a cutoff of one third', r.H, 0.5);
near('a cutoff of one: only the person deprived in everything is poor', MP.index(four, [2, 1, 1], 1).M0, 0.25);
// In floating point 0.7 + 0.1 + 0.1 + 0.1 is 0.9999999999999999. A person deprived
// in every indicator must still reach a cutoff of 1.
near('deprived in everything reaches a cutoff of one despite rounding', MP.index([{ d: [1, 1, 1, 1], w: 1, g: 'x' }, { d: [0, 0, 0, 0], w: 1, g: 'x' }], [7, 1, 1, 1], 1).H, 0.5);

// ---- the simulated example against exact fractions
// Reference values from a separate implementation in Python with exact
// fractions, run on the rows MP.demo() draws.
const rows = MP.demo(), w = MP.DEMO.weights;
ok('2,400 people and NITI Aayog\'s twelve indicators', rows.length === 2400 && w.length === 12 && rows.every(x => x.d.length === 12));
ok('NITI Aayog\'s weights: 1/6, 1/12, 1/12, 1/6, 1/6 and seven of 1/21', [14, 7, 7, 14, 14, 4, 4, 4, 4, 4, 4, 4].every((v, j) => w[j] === v) && w.reduce((s, v) => s + v, 0) === 84);
r = MP.index(rows, w, 1 / 3);
near('example: H', r.H, 0.21421989142818845); near('example: A', r.A, 0.5048075759184046); near('example: M0', r.M0, 0.10813982410536764);
near('example: vulnerable', r.vulnerable, 0.13966473426714027); near('example: severe', r.severe, 0.09497520273440117);
[0.1692413377119496, 0.028730480530795525, 0.1394008444474231, 0.11677752831579653, 0.058001306882916694, 0.18916711346424503, 0.16887272970980496, 0.06673899202466323, 0.04213859660880638, 0.18602137926412438, 0.08049477246833323, 0.039202298773540645]
  .forEach((v, j) => near(`example: censored headcount of ${MP.DEMO.names[j]}`, r.indicators[j].censored, v));
near('example: nutrition carries 26.1% of the index', r.indicators[0].contribution, 0.2608372063854521);
near('the weighted censored headcounts add to the index', r.indicators.reduce((s, x) => s + x.weight * x.censored, 0), r.M0);
near('the contributions add to one', r.indicators.reduce((s, x) => s + x.contribution, 0), 1);
near('the weights are rescaled to add to one', r.w.reduce((s, x) => s + x, 0), 1);
r.indicators.forEach((x, j) => ok(`censored is never above uncensored (${MP.DEMO.names[j]})`, x.censored <= x.uncensored + 1e-15));
const gs = MP.byGroup(rows, w, 1 / 3), G = n => gs.find(x => x.name === n);
near('Bihar: share', G('Bihar').share, 0.5003309094564707);
near('Bihar: H', G('Bihar').H, 0.3483720813415155);
near('Bihar: A', G('Bihar').A, 0.5194638222490765);
near('Bihar: M0', G('Bihar').M0, 0.18096669293852982);
near('Bihar: contribution', G('Bihar').contribution, 0.8372792429460804);
near('Odisha: share', G('Odisha').share, 0.2487224381743851);
near('Odisha: H', G('Odisha').H, 0.15116455312484212);
near('Odisha: A', G('Odisha').A, 0.4429351285968933);
near('Odisha: M0', G('Odisha').M0, 0.06695609077764385);
near('Odisha: contribution', G('Odisha').contribution, 0.15399953057639962);
near('Kerala: share', G('Kerala').share, 0.25094665236914415);
near('Kerala: H', G('Kerala').H, 0.009247204139542647);
near('Kerala: A', G('Kerala').A, 0.40641653773422726);
near('Kerala: M0', G('Kerala').M0, 0.0037582166901145367);
near('Kerala: contribution', G('Kerala').contribution, 0.008721226477520005);
near('group values average to the index', gs.reduce((s, x) => s + x.share * x.M0, 0), r.M0); near('group shares of the index add to one', gs.reduce((s, x) => s + x.contribution, 0), 1);
const ks = MP.cutoffs(rows, w, [0.1, 0.2, 0.5, 0.7]);
[[0.47870451042155354, 0.3427079531192968, 0.16405584291554567], [0.35388462569532875, 0.40797901571707573, 0.14437750126858598], [0.09497520273440117, 0.6225160347282602, 0.059123586603732035], [0.01679679646136318, 0.76163163519772, 0.012792971554951314]]
  .forEach((v, i) => { near(`cutoff ${ks[i].k}: H`, ks[i].H, v[0]); near(`cutoff ${ks[i].k}: A`, ks[i].A, v[1]); near(`cutoff ${ks[i].k}: M0`, ks[i].M0, v[2]); });
ks.forEach((x, i) => { if (i) ok('a higher cutoff never raises H or M0, and never lowers A', x.H <= ks[i - 1].H && x.M0 <= ks[i - 1].M0 && x.A >= ks[i - 1].A); });
// The states' levels are set so that a large sample has NITI Aayog's
// headcount for 2019-21. Draw 100,000 people per state with another seed.
{ const big = MP.demo([100000, 100000, 100000], 5);
  for (const [st] of MP.DEMO.states) { const x = MP.index(big.filter(q => q.g === st), w, 1 / 3), [H, A] = MP.DEMO.niti[st];
    ok(`${st}: headcount near NITI Aayog's ${(100 * H).toFixed(2)}%`, Math.abs(x.H - H) < (st === 'Kerala' ? 0.001 : 0.005), `${x.H}`);
    ok(`${st}: intensity within 5 points of NITI Aayog's, though it is not set`, Math.abs(x.A - A) < 0.05, `${x.A}`); } }
ok('the page names the three headcounts', /33\.76%, 15\.68% and 0\.55%/.test(html) && MP.DEMO.niti.Bihar[0] === 0.3376 && MP.DEMO.niti.Odisha[0] === 0.1568 && MP.DEMO.niti.Kerala[0] === 0.0055);
// The scale of the weights does not matter.
near('weights of 3 and 1 or of 1/6 and 1/18 give the same index', MP.index(rows, w.map(v => v / 18), 1 / 3).M0, r.M0);

if (errors.length) { console.error(`FAIL: ${errors.length} of ${checks} checks`); errors.slice(0, 20).forEach(e => console.error('  - ' + e)); process.exit(1); }
console.log(`OK: ${checks} checks of the multidimensional poverty arithmetic.`);
