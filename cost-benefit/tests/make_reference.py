"""Reference values for cost-benefit/tests/core.mjs.

    python cost-benefit/tests/make_reference.py   # needs numpy-financial

The page's example programme, its flows built here from the same item
definitions (amount a in year y0, growing at g a year to year y1) and
discounted with numpy-financial, whose npv() takes the first value as year 0,
the page's convention. The IRR is numpy-financial's irr() on the net flows.
"""
import json
import numpy_financial as npf

T, r = 10, 0.08
items = [  # kind, amount, first year, last year, growth
    ("cost", 120, 0, 0, 0.00), ("cost", 60, 0, 9, 0.05), ("cost", 8, 0, 9, 0.00),
    ("ben", 95, 1, 9, 0.03), ("ben", 15, 2, 9, 0.00), ("out", 800, 0, 9, 0.00),
]
flows = {k: [0.0] * T for k in ("cost", "ben", "out")}
for kind, a, y0, y1, g in items:
    for t in range(y0, y1 + 1):
        flows[kind][t] += a * (1 + g) ** (t - y0)
net = [b - c for b, c in zip(flows["ben"], flows["cost"])]
pc, pb = npf.npv(r, flows["cost"]), npf.npv(r, flows["ben"])
cum, payback = 0.0, None
for t, v in enumerate(net):
    cum += v / (1 + r) ** t
    if cum > 0 and payback is None:
        payback = t
out = {
    "T": T, "r": r, "items": [dict(zip(("kind", "amt", "y0", "y1", "g"), i)) for i in items],
    "cost": flows["cost"], "ben": flows["ben"], "out": flows["out"],
    "pc": pc, "pb": pb, "npv": pb - pc, "bcr": pb / pc, "irr": float(npf.irr(net)), "payback": payback,
    "cpo": pc / sum(flows["out"]), "cpoD": pc / npf.npv(r, flows["out"]),
    # A loan of 100 repaid by 30 a year for five years.
    "annuity": {"net": [-100, 30, 30, 30, 30, 30], "npv10": float(npf.npv(0.10, [-100, 30, 30, 30, 30, 30])), "irr": float(npf.irr([-100, 30, 30, 30, 30, 30]))},
}
json.dump(out, open(__file__.replace("make_reference.py", "reference.json"), "w"), indent=1)
print(out["npv"], out["bcr"], out["irr"], out["payback"])
