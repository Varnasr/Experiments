// Tests for the arithmetic in land-acquisition/index.html (<script id="core">), against the
// Right to Fair Compensation and Transparency in Land Acquisition, Rehabilitation and
// Resettlement Act, 2013: section 26, section 30, the First Schedule and the Second Schedule.
// reference.json is written by make_reference.py, a separate Python version that counts
// calendar days and values the annuity in closed form as well as by the page's monthly loop.
// Run: node land-acquisition/tests/core.mjs
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('no <script id="core"> block'); process.exit(1); }
const mod = { exports: {} };
new Function('module', m[1])(mod);
const C = mod.exports;
const ref = JSON.parse(readFileSync(join(here, 'reference.json'), 'utf8'));

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b} (tol ${tol})`);

const cases = {
  default: { area: 1.2, rural: true, circle: 2500000, avg: 3200000, consent: 0, factor: 1.5, assets: 400000, dNot: '2024-01-15', dAward: '2026-03-01', base12: 'mv' },
  default_mvf: { area: 1.2, rural: true, circle: 2500000, avg: 3200000, consent: 0, factor: 1.5, assets: 400000, dNot: '2024-01-15', dAward: '2026-03-01', base12: 'mvf' },
  urban_consent: { area: 0.75, rural: false, circle: 9000000, avg: 8000000, consent: 11000000, factor: 1.7, assets: 600000, dNot: '2023-11-01', dAward: '2024-08-31', base12: 'mv' },
  circle_high: { area: 3.0, rural: true, circle: 1800000, avg: 1500000, consent: 0, factor: 2.0, assets: 125000, dNot: '2025-06-01', dAward: '2025-05-01', base12: 'mv' },
};

if (process.argv.includes('--emit')) {
  // Used below to compare time zones. 2024-03-01 to 2024-04-01 crosses the start of
  // daylight saving in New York; 2024-10-01 to 2024-11-15 crosses its end.
  const extra = [['2024-03-01', '2024-04-01'], ['2024-10-01', '2024-11-15'], ['2024-02-28', '2024-03-01']];
  console.log(JSON.stringify([...Object.values(cases).map(c => C.landAward(c).days), ...extra.map(([a, b]) => C.daysBetween(a, b))]));
  process.exit(0);
}

// The whole First Schedule award against the Python version.
for (const [k, c] of Object.entries(cases)) {
  const r = C.landAward(c), p = ref[k];
  ok(r.days === p.days, `${k}: days ${r.days} = ${p.days}`);
  for (const f of ['mv', 'mvf', 'sub', 'sol', 'add12', 'land']) near(r[f], p[f], 1e-6, `${k}: ${f}`);
}

// Section 26(1): whichever of the three is higher.
ok(C.marketValue(2500000, 3200000, 0).which === 'avg', 'sale-deed average highest');
ok(C.marketValue(3500000, 3200000, 0).which === 'circle', 'circle rate highest');
ok(C.marketValue(3500000, 3200000, 4000000).which === 'consent', 'consented amount highest');
ok(C.marketValue(3500000, 3200000, 4000000).perHa === 4000000, 'consented amount used');

// Worked by hand, the default: 32,00,000 x 1.2 ha = 38,40,000; x 1.5 = 57,60,000; plus
// assets 4,00,000 = 61,60,000; solatium the same; 12% on 38,40,000 for 776 days.
const d = C.landAward(cases.default);
ok(d.mv === 3840000 && d.mvf === 5760000, 'default: market value and multiplied value');
ok(d.sub === 6160000 && d.sol === d.sub, 'solatium is one hundred per cent (section 30(1))');
ok(d.days === 776, `default: 776 days from 15 January 2024 to 1 March 2026 (got ${d.days})`);
near(d.add12, 3840000 * 0.12 * 776 / 365, 1e-6, 'default: additional amount on the market value');
near(d.land, 6160000 * 2 + 3840000 * 0.12 * 776 / 365, 1e-6, 'default: total for the land');

// First Schedule serial 3: urban land is multiplied by one, whatever factor is entered.
const u = C.landAward(cases.urban_consent);
ok(u.factor === 1 && u.mvf === u.mv, 'urban: factor one');
near(u.sol, u.mv + 600000, 1e-6, 'urban: solatium on market value plus assets');
// Section 30(3): nothing when the award precedes the notification.
ok(C.landAward(cases.circle_high).add12 === 0, 'award before notification: no additional amount');
// The base for 12% follows the selector: market value, or multiplied value.
near(C.landAward(cases.default_mvf).add12 / d.add12, 1.5, 1e-12, 'additional amount on the multiplied value is 1.5 times');

// Second Schedule item 4(c): the annuity, by the page's loop and in closed form.
for (const [k, v] of Object.entries(ref.annuity)) {
  const [cpi, disc] = k.split('_').map(Number);
  near(C.annuityPV(cpi, disc), v.loop, 1e-6, `annuity ${k}: same as the Python loop`);
  near(C.annuityPV(cpi, disc), v.closed, 1e-6, `annuity ${k}: same as the closed form`);
}
near(C.annuityPV(0, 0), 480000, 1e-9, 'annuity with no discounting and no indexation: Rs 4,80,000');

// Second Schedule items and amounts, by the Act's numbering.
const fam = o => C.entitlements({ displaced: true, rural: true, cash: false, item3: 'lump', disc: 0.08, cpi: 0.05, sched: false, cattle: false, artisan: false, irrig: false, ...o });
const r1 = fam({});
ok(r1.items.house === null, 'item 1: rural house in kind');
ok(r1.items.employment === 500000, 'item 4(b): five lakh rupees');
ok(r1.items.subsistence === 36000, 'item 5: Rs 3,000 a month for a year');
ok(r1.items.transport === 50000, 'item 6: transport Rs 50,000');
ok(r1.items.resettlement === 50000, 'item 10: resettlement allowance Rs 50,000');
ok(!('cattle' in r1.items) && !('artisan' in r1.items), 'items 7 and 8 only when they apply');
ok(r1.perFamily === 500000 + 36000 + 50000 + 50000, `displaced rural family, lump sum: Rs 6,36,000 (got ${r1.perFamily})`);
ok(fam({ rural: false, cash: true }).items.house === 150000, 'item 1: urban family opting out gets Rs 1,50,000');
ok(fam({ rural: false, cash: false }).items.house === null, 'item 1: urban house in kind');
ok(fam({ sched: true }).items.subsistence === 86000, 'item 5: Rs 50,000 more for SC and ST families in Scheduled Areas');
ok(fam({ cattle: true }).items.cattle === 25000, 'item 7: cattle shed or petty shop Rs 25,000');
ok(fam({ cattle: true, displaced: false }).items.cattle === 25000, 'item 7 does not require displacement');
ok(fam({ artisan: true }).items.artisan === 25000, 'item 8: artisan Rs 25,000');
ok(!('artisan' in fam({ artisan: true, displaced: false }).items), 'item 8 requires displacement');
const nd = fam({ displaced: false });
ok(!('house' in nd.items) && !('subsistence' in nd.items) && !('transport' in nd.items), 'items 1, 5 and 6 only for displaced families');
ok(nd.perFamily === 550000, 'family not displaced, lump sum: Rs 5,50,000');
ok(fam({ item3: 'job' }).items.employment === null, 'item 4(a): employment in kind');
near(fam({ item3: 'annuity' }).items.employment, ref.annuity['0.05_0.08'].closed, 1e-6, 'item 4(c): annuity at its present value');
ok(fam({ irrig: true }).items.landForLand === null, 'item 2: land for land in kind');

// Dates read the same in every time zone, including across daylight-saving changes.
const emit = tz => execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--emit'], { env: { ...process.env, TZ: tz } }).toString().trim();
const zones = ['UTC', 'Asia/Kolkata', 'America/New_York', 'Pacific/Auckland'].map(emit);
ok(zones.every(z => z === zones[0]), `time zones agree: ${zones.join(' | ')}`);
ok(zones[0] === JSON.stringify([ref.default.days, ref.default_mvf.days, ref.urban_consent.days, ref.circle_high.days, 31, 45, 2]), `whole days in every zone: ${zones[0]}`);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
