"""Reference values for land-acquisition/tests/core.mjs, written separately in Python.

The rules come from the Right to Fair Compensation and Transparency in Land
Acquisition, Rehabilitation and Resettlement Act, 2013: section 26(1) and (2),
section 30(1) and (3), the First Schedule and the Second Schedule. Dates are
calendar days (datetime.date), so no time zone enters.

The annuity of Second Schedule item 4(c) is valued two ways: by the same monthly
loop the page uses, and in closed form, as twenty yearly blocks of twelve monthly
payments, each block a geometric series in the monthly discount factor.

Run: python3 land-acquisition/tests/make_reference.py > land-acquisition/tests/reference.json
"""
import json
from datetime import date


def land(area, rural, circle, avg, consent, factor, assets, d_not, d_award, base12):
    per_ha = max(circle, avg, consent)
    f = factor if rural else 1.0
    mv = per_ha * area
    mvf = mv * f
    sub = mvf + assets
    sol = sub  # section 30(1): one hundred per cent
    days = max(0, (d_award - d_not).days)
    base = mv if base12 == 'mv' else mvf
    add12 = base * 0.12 * days / 365  # section 30(3)
    return dict(per_ha=per_ha, mv=mv, mvf=mvf, sub=sub, sol=sol, days=days, add12=add12, land=sub + sol + add12)


def annuity_closed(cpi, disc):
    v = (1 + disc) ** (-1 / 12)          # one month's discount factor
    block = (1 - v ** 12) / (1 - v)      # twelve payments of 1 starting now
    return sum(2000 * (1 + cpi) ** y * v ** (12 * y) * block for y in range(20))


def annuity_loop(cpi, disc):
    return sum(2000 * (1 + cpi) ** (m // 12) / (1 + disc) ** (m / 12) for m in range(240))


cases = {
    # The page's default inputs.
    'default': dict(area=1.2, rural=True, circle=2500000, avg=3200000, consent=0, factor=1.5, assets=400000,
                    d_not=date(2024, 1, 15), d_award=date(2026, 3, 1), base12='mv'),
    'default_mvf': dict(area=1.2, rural=True, circle=2500000, avg=3200000, consent=0, factor=1.5, assets=400000,
                        d_not=date(2024, 1, 15), d_award=date(2026, 3, 1), base12='mvf'),
    # Urban, consented amount highest, with assets; across a leap day.
    'urban_consent': dict(area=0.75, rural=False, circle=9000000, avg=8000000, consent=11000000, factor=1.7, assets=600000,
                          d_not=date(2023, 11, 1), d_award=date(2024, 8, 31), base12='mv'),
    # Circle rate highest, factor 2, award before notification gives no additional amount.
    'circle_high': dict(area=3.0, rural=True, circle=1800000, avg=1500000, consent=0, factor=2.0, assets=125000,
                        d_not=date(2025, 6, 1), d_award=date(2025, 5, 1), base12='mv'),
}
out = {k: land(**v) for k, v in cases.items()}
out['annuity'] = {f'{c}_{d}': {'closed': annuity_closed(c, d), 'loop': annuity_loop(c, d)}
                  for c, d in [(0.05, 0.08), (0.0, 0.08), (0.06, 0.06), (0.04, 0.10)]}
print(json.dumps(out, indent=1))
