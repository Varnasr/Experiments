#!/usr/bin/env python3
"""Build lok-sabha-2019-2024.csv: party margins in 2019 against results in 2024.

    python3 build_lok_sabha.py <2019 report 33 .xls> <GE_2024.csv.gz> <out.csv>

Inputs, neither committed here:
  2019: Election Commission of India, General Election 2019 (including Vellore
        PC), statistical report 33, "Constituency Wise Detailed Result", the
        .xls offered at https://www.eci.gov.in/statistical-report/ge/2019/doc/13539
        SHA-256 31e4eb273f07d159966e603650f89eeacf3e9d61a0be3da696fe90814fb517cc
  2024: ECI's report 33 for 2024 as laid out by in-rolls/eci_results
        (data/release/GE_2024.csv.gz at commit c4d63a03), whose source is ECI's
        statistical report; MIT-licensed code, ECI's data.

One row per party per 2019 seat for the two leading parties. margin_2019 is
the party's share of votes polled minus the other leading party's, in
percentage points, as ECI prints the shares ("over total votes polled"), so
the 2019 winner has a positive margin and the runner-up the same negative one.
won_2024 is 1 if the party won the same seat in 2024; share_2024 is its share
of votes polled there, 0 if it did not contest.

Left out, and why:
  - Assam and Jammu and Kashmir, whose seats were redrawn (2023 and 2022), so
    a 2019 seat is not the same place in 2024. Ladakh kept its boundaries.
  - Surat, won unopposed in 2024 with no votes cast.
  - Parties that split or merged between the two elections, where "the same
    party" has no single answer: SHS, NCP, LJP, BLSP (RLSP), JVM, MSHP.
  - Independents.
Renamed parties are followed: CPIM to CPM, RLTP to RaLtP, VSIP to VIP. TRS is
labelled TRS in both files although it was renamed BRS in 2022.
"""
import difflib, hashlib, re, sys
import pandas as pd, xlrd

SHA_2019 = '31e4eb273f07d159966e603650f89eeacf3e9d61a0be3da696fe90814fb517cc'
RENAME = {'CPIM': 'CPM', 'RLTP': 'RaLtP', 'VSIP': 'VIP'}
DROP = {'SHS', 'NCP', 'LJP', 'BLSP', 'JVM', 'MSHP', 'IND'}
REDRAWN = {'Assam', 'Jammu_&_Kashmir'}
STATES = {'NCT OF Delhi': 'Delhi', 'Dadra & Nagar Haveli': 'Dadra_&_Nagar_Haveli_&_Daman_&_Diu', 'Daman & Diu': 'Dadra_&_Nagar_Haveli_&_Daman_&_Diu'}

def main(x19, f24, out):
    if hashlib.sha256(open(x19, 'rb').read()).hexdigest() != SHA_2019:
        sys.exit('The 2019 file is not the one this script was written for (SHA-256 differs).')
    sh = xlrd.open_workbook(x19, ignore_workbook_corruption=True).sheet_by_index(0)
    rows = [sh.row_values(r) for r in range(3, sh.nrows) if isinstance(sh.row_values(r)[10], float)]
    a = pd.DataFrame(rows, columns=['state', 'pc', 'cand', 'sex', 'age', 'cat', 'party', 'sym', 'gen', 'post', 'votes', 'pe', 'pv', 'electors'])
    a['state'] = a.state.str.strip(); a['pc'] = a.pc.str.strip()
    a = a[a.cand.str.upper().str.strip() != 'NOTA']
    a['st'] = a.state.map(lambda s: STATES.get(s, s.replace(' ', '_')))
    a.loc[(a.state == 'Jammu & Kashmir') & (a.pc.str.upper() == 'LADAKH'), 'st'] = 'Ladakh'
    b = pd.read_csv(f24, low_memory=False); b = b[b.Poll_No == 0].copy()
    b['rk'] = b.groupby(['State_Name', 'Constituency_No']).Votes.rank(ascending=False, method='first')
    norm = lambda s: re.sub(r'[^A-Z]', '', str(s).upper().replace('(SC)', '').replace('(ST)', ''))
    seats = b[['State_Name', 'Constituency_No', 'Constituency_Name']].drop_duplicates()
    out_rows, used = [], set()
    for (st, pc), g in a.groupby(['st', 'pc']):
        if st in REDRAWN: continue
        h = seats[seats.State_Name == st]
        k = norm(pc); hit = h[h.Constituency_Name.map(norm) == k]
        if len(hit) != 1:
            c = difflib.get_close_matches(k, h.Constituency_Name.map(norm).tolist(), n=1, cutoff=0.75)
            hit = h[h.Constituency_Name.map(norm) == c[0]] if c else hit.iloc[0:0]
        if len(hit) != 1:
            if pc == 'Surat': continue
            sys.exit(f'No 2024 seat for {st} / {pc}')
        no = int(hit.iloc[0].Constituency_No)
        if (st, no) in used: sys.exit(f'Two 2019 seats matched {st} {no}')
        used.add((st, no))
        res = b[(b.State_Name == st) & (b.Constituency_No == no)]
        t = g.sort_values('votes', ascending=False).head(2)
        for me, ot in ((t.iloc[0], t.iloc[1]), (t.iloc[1], t.iloc[0])):
            if me.party in DROP: continue
            p = RENAME.get(me.party, me.party); hp = res[res.Party == p]
            out_rows.append(dict(state=st.replace('_', ' '), pc=hit.iloc[0].Constituency_Name.title(), party_2019=me.party, party_2024=p,
                                 margin_2019=round(me.pv - ot.pv, 4), won_2024=int((hp.rk == 1).any()),
                                 share_2024=round(float(100 * hp.Votes.sum() / res.Votes.sum()), 4)))
    d = pd.DataFrame(out_rows)
    if len(used) != 523: sys.exit(f'Expected 523 seats, matched {len(used)}')
    d.to_csv(out, index=False); print(f'{len(d)} rows from {len(used)} seats written to {out}')

if __name__ == '__main__':
    main(*sys.argv[1:4])
