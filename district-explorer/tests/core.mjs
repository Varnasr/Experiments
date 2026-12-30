// node district-explorer/tests/core.mjs
// The page's data.js against the CSV files beside it, the figures against the
// printed fact sheets, and the comparison rules in the core block.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(path.join(root, f), 'utf8');

const sandbox = { window: {} };
vm.runInNewContext(read('data.js'), sandbox);
const D = sandbox.window.DISTRICT_DATA;
const html = read('index.html');
const core = html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
vm.runInNewContext(core, sandbox);
const C = sandbox.CORE;

let failed = 0;
let checks = 0;
function ok(name, cond, detail = '') {
  checks++;
  if (!cond) { failed++; console.error('FAIL', name, detail); }
}
const eq = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} != ${JSON.stringify(b)}`);

function csv(f) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  const s = read(f);
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// ------------------------------------------------ data.js against the CSVs
for (const [key, n] of [['uttar-pradesh', 75], ['punjab', 22]]) {
  const rows = csv(`data/${key}.csv`);
  const districts = D.states[key].districts;
  eq(`${key}: number of districts`, Object.keys(districts).length, n);
  eq(`${key}: rows`, rows.length, n * D.indicators.length);
  let differ = 0;
  for (const r of rows) {
    const c = districts[r.district]?.[r.code];
    if (!c || c[0] !== r.value || c[1] !== r.earlier || c[2] !== Number(r.small_sample)) differ++;
  }
  eq(`${key}: cells that differ from the CSV`, differ, 0);
  for (const [name, cells] of Object.entries(districts)) {
    eq(`${key}: ${name} has every indicator`, Object.keys(cells).length, D.indicators.length);
  }
}
const inds = csv('data/indicators.csv');
eq('indicator list', D.indicators.map((x) => [x.code, x.label, x.dir]), inds.map((r) => [r.code, r.label, Number(r.direction)]));
let benchDiffer = 0;
const bench = csv('data/benchmarks.csv');
for (const r of bench) {
  const b = D.bench[r.code]?.[r.area];
  if (!b || b[0] !== r.value || b[1] !== r.earlier) benchDiffer++;
}
eq('state and India cells that differ from the CSV', benchDiffer, 0);
eq('every indicator but one has a state and India figure',
  D.indicators.filter((x) => !D.bench[x.code]).map((x) => x.code), ['n6-18']);
eq('Uttar Pradesh sample sizes', Object.keys(D.states['uttar-pradesh'].samples).length, 75);

// ------------------------------------- figures as the fact sheets print them
const up = D.states['uttar-pradesh'].districts;
const pb = D.states.punjab.districts;
eq('Agra: health insurance, 2023-24 and 2019-21', up.Agra['n6-7'].slice(0, 2), ['25.4', '9.4']);
eq('Agra: men married before 21', up.Agra['n6-17'].slice(0, 2), ['(18.4)', '*']);
eq('Agra: stunting', up.Agra['n6-68'][0], '33.8');
eq('Agra: sex ratio, 2019-21', up.Agra['n5-3'][0], '952');
eq('Barnala: stunting', pb.Barnala['n6-68'][0], '19.8');
eq('Barnala: child anaemia, 2019-21', pb.Barnala['n5-81'][0], '60.6');
eq('India: health insurance', D.bench['n6-7'].India, ['60.2', '41.0']);
eq('Uttar Pradesh: health insurance', D.bench['n6-7']['Uttar Pradesh'], ['37.2', '15.9']);
eq('Punjab: health insurance', D.bench['n6-7'].Punjab, ['49.2', '25.2']);
eq('Uttar Pradesh: households in the sample add to the published total',
  Object.values(D.states['uttar-pradesh'].samples).reduce((a, s) => a + s[0], 0), 74705);

// ------------------------------------------------------- reading and marking
eq('indicators with no change shown', Object.keys(C.NOT_COMPARABLE), ['n6-53', 'n6-89']);
eq('and both are on the page', Object.keys(C.NOT_COMPARABLE).map((c) => D.indicators.find((x) => x.code === c)?.label.match(/rotavirus|hygienic/)?.[0]), ['rotavirus', 'hygienic']);
eq('bracketed value', C.read('(18.4)'), { n: 18.4, small: true, few: false });
eq('suppressed value', C.read('*'), { n: null, small: false, few: true });
eq('missing value', C.read('na'), { n: null, small: false, few: false });
eq('value with a comma', C.read('2,300').n, 2300);
eq('difference', C.diff('25.4', '37.2'), -11.8);
eq('no difference against a suppressed value', C.diff('*', '37.2'), null);

const up1 = { dir: 1, unit: 'pct', survey: 'NFHS-6' };
const down = { dir: -1, unit: 'pct', survey: 'NFHS-6' };
const none = { dir: 0, unit: 'pct', survey: 'NFHS-6' };
eq('behind when higher is better', C.verdict('uttar-pradesh', up1, ['25.4', '', 0], '37.2'), 'behind');
eq('ahead when higher is worse', C.verdict('uttar-pradesh', down, ['25.4', '', 0], '37.2'), 'ahead');
eq('exactly five points is marked', C.verdict('uttar-pradesh', up1, ['42.2', '', 0], '37.2'), 'ahead');
eq('under five points is not marked', C.verdict('uttar-pradesh', up1, ['42.1', '', 0], '37.2'), '');
eq('no direction, no mark', C.verdict('uttar-pradesh', none, ['80.0', '', 0], '37.2'), '');
eq('rupees are not marked', C.verdict('uttar-pradesh', { dir: -1, unit: 'rupees', survey: 'NFHS-5' }, ['9000', '', 0], '2300'), '');
eq('bracketed value is not marked', C.verdict('uttar-pradesh', up1, ['(25.4)', '', 1], '37.2'), '');
eq('flagged Punjab value is not marked', C.verdict('punjab', up1, ['25.4', '', 1], '37.2'), '');
eq('a flag that is only for the earlier round leaves Uttar Pradesh marked',
  C.verdict('uttar-pradesh', up1, ['25.4', '(12.0)', 1], '37.2'), 'behind');
eq('map class: far behind', C.gapClass('uttar-pradesh', up1, ['22.0', '', 0], '37.2'), 'far-behind');
eq('map class: behind when higher is worse', C.gapClass('uttar-pradesh', down, ['43.0', '', 0], '37.2'), 'behind');
eq('map class: within five points', C.gapClass('uttar-pradesh', up1, ['42.1', '', 0], '37.2'), 'level');
eq('map class: ahead', C.gapClass('uttar-pradesh', up1, ['42.2', '', 0], '37.2'), 'ahead');
eq('map class: small sample is hatched, not coloured', C.gapClass('punjab', up1, ['22.0', '', 1], '37.2'), 'small');
eq('map class: suppressed', C.gapClass('uttar-pradesh', up1, ['*', '', 0], '37.2'), 'none');
eq('value bands', [0, 19, 20, 99, 100].map((v) => C.band(v, 0, 100)), [0, 0, 1, 4, 4]);

// ------------------------------------------------------------- the map
const mapBox = { window: {} };
vm.runInNewContext(read('map.js'), mapBox);
for (const key of ['uttar-pradesh', 'punjab']) {
  const paths = mapBox.window.DISTRICT_MAP[key].d;
  eq(`${key}: every district has a shape`, Object.keys(D.states[key].districts).filter((n) => !paths[n]), []);
  eq(`${key}: shapes without figures`, Object.keys(paths).filter((n) => !D.states[key].districts[n]), key === 'punjab' ? ['Malerkotla'] : []);
}

eq('show a suppressed value', C.show('*', 'pct'), 'Too few');
eq('show a bracketed value', C.show('(18.4)', 'pct'), '(18.4)');
eq('show rupees', C.show('4033', 'rupees'), '₹4,033');
eq('CSV quoting', C.csvCell('a, "b"'), '"a, ""b"""');

if (failed) { console.error(`${failed} of ${checks} checks failed`); process.exit(1); }
console.log(`PASS: ${checks} checks`);
