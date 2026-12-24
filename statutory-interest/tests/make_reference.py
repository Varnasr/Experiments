"""Reference values for statutory-interest/tests/core.mjs.

    python statutory-interest/tests/make_reference.py   # standard library only

An independent version of the page's compounding, written from the method the
page states: a rest every month on the same day of the month as the day
interest starts (the last day of a shorter month when that day does not
exist), interest at one twelfth of the annual rate for each full month, at the
rate in force on the date of the rest, and simple interest on actual days over
365 for the part month at the end. Dates are datetime.date, so no time zone is
involved; the page uses JavaScript Dates, and the test runs it in three time
zones to check it gets the same answer.
"""
import calendar, json
from datetime import date, timedelta

def add_months(d, k):
    y, m = divmod(d.month - 1 + k, 12)
    y, m = d.year + y, m + 1
    return date(y, m, min(d.day, calendar.monthrange(y, m)[1]))

def compound(P, rate_on, start, end, months=1):
    bal, cur, n, rows = P, start, 0, []
    while True:
        nxt = add_months(start, (n + 1) * months)
        if nxt > end:
            d = (end - cur).days
            if d > 0:
                k = rate_on(end); i = bal * k / 100 * d / 365
                rows.append({"from": cur.isoformat(), "to": end.isoformat(), "days": d, "rate": k, "int": i})
                bal += i
            break
        k = rate_on(nxt); i = bal * k / 100 * months / 12
        rows.append({"from": cur.isoformat(), "to": nxt.isoformat(), "days": (nxt - cur).days, "rate": k, "int": i})
        bal += i; cur = nxt; n += 1
    return {"rows": rows, "total": bal - P}

bank = [(date(2025, 6, 6), 5.75), (date(2025, 12, 5), 5.50), (date(2026, 10, 7), 5.75)]
def bank_on(d):
    k = None
    for f, r in bank:
        if f <= d: k = r
    return k

out = {}
# The page's MSMED example: Rs 5,00,000 accepted on 1 October 2025, 45 days
# agreed, paid 1 September 2026. Interest runs from 16 November 2025.
acc = date(2025, 10, 1); start = acc + timedelta(days=45 + 1)
out["msmed"] = {"start": start.isoformat(), **compound(500000, lambda d: 3 * bank_on(d), start, date(2026, 9, 1))}
# Across the October 2026 change in the bank rate.
out["msmed_change"] = compound(500000, lambda d: 3 * bank_on(d), date(2026, 6, 20), date(2027, 2, 3))
# Starting on the 31st, through February in a leap year.
out["month_end"] = compound(100000, lambda d: 18.0, date(2027, 12, 31), date(2028, 7, 15))
# Quarterly and yearly rests at 12%.
out["quarterly"] = compound(100000, lambda d: 12.0, date(2024, 1, 1), date(2026, 9, 1), 3)
out["yearly"] = compound(100000, lambda d: 12.0, date(2024, 1, 1), date(2026, 9, 1), 12)
json.dump(out, open(__file__.replace("make_reference.py", "reference.json"), "w"), indent=1)
for k, v in out.items(): print(k, len(v["rows"]), round(v["total"], 6))
