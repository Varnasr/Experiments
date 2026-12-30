"""Write data/*.csv from the fact sheets and the district compilations.

    python3 assemble.py --work DIR --pb6 punjab_nfhs6_district.csv \
        --n5-districts NFHS_5_India_Districts_Factsheet_Data.csv \
        --n5-states NFHS-5-States.csv

DIR holds the output of parse_factsheet.py:
  up6.json    NFHS-6 Uttar Pradesh compendium, 2 columns
  india6.json NFHS-6 India and State/UT fact sheets, 4 columns
  up5.json    NFHS-5 Uttar Pradesh compendium, 2 columns
  up5one.json the same file, 1 column (districts with no NFHS-4 column)
  up.txt      the NFHS-6 compendium text, for the sample sizes

The sources are listed in ../README.md. The script stops if two sources that
should agree do not.
"""
import argparse
import csv
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'data')

# NFHS-5 district indicators that the NFHS-6 district sheets do not carry:
# number on the NFHS-5 district sheet -> (column in the district table,
# number in the state table, theme, unit, direction)
# direction: 1 higher is better, -1 higher is worse, 0 no judgement.
EXTRA = {
    3: (7, 3, 'house', 'per1000f', 0), 4: (8, 4, 'house', 'per1000f', 0),
    5: (9, 5, 'house', 'pct', 1), 6: (10, 6, 'house', 'pct', 1),
    9: (13, 9, 'house', 'pct', 1), 10: (14, 10, 'house', 'pct', 1),
    24: (28, 32, 'family', 'pct', 0), 25: (29, 33, 'family', 'pct', 0),
    26: (30, 34, 'family', 'pct', 0), 27: (31, 35, 'family', 'pct', 0),
    30: (34, 38, 'family', 'pct', 1), 31: (35, 39, 'family', 'pct', 1),
    39: (43, 47, 'birth', 'rupees', -1), 44: (48, 52, 'birth', 'pct', 0),
    62: (66, 70, 'illness', 'pct', 1), 63: (67, 71, 'illness', 'pct', 1),
    64: (68, 72, 'illness', 'pct', 1), 80: (84, 90, 'adult', 'pct', -1),
    81: (85, 92, 'anaemia', 'pct', -1), 82: (86, 93, 'anaemia', 'pct', -1),
    83: (87, 94, 'anaemia', 'pct', -1), 84: (88, 95, 'anaemia', 'pct', -1),
    85: (89, 96, 'anaemia', 'pct', -1), 98: (102, 111, 'screening', 'pct', 1),
    99: (103, 112, 'screening', 'pct', 1), 100: (104, 113, 'screening', 'pct', 1),
}

RENAME = {
    'Jyotiba Phule Nagar': 'Amroha', 'Faizabad': 'Ayodhya',
    'Sant Ravidas Nagar (Bhadohi)': 'Bhadohi', 'Mahamaya Nagar': 'Hathras',
    'Kanshiram Nagar': 'Kasganj', 'Sant Kabeer Nagar': 'Sant Kabir Nagar',
    'Shravasti': 'Shrawasti', 'Siddharthnagar': 'Siddharth Nagar',
    'Muktsar': 'Sri Muktsar Sahib', 'Bara Banki': 'Barabanki',
    'Mahrajganj': 'Maharajganj', 'Allahabad': 'Prayagraj',
}

YOUTH6 = {12, 13, 14, 15, 16, 17, 19, 87, 88, 89}
YOUTH5 = {85}

LOWER_IS_WORSE = -1
DIRECTION6 = {}
for n in list(range(4, 16)) + [21, 28, 29, 30, 31, 32, 33, 34, 35, 37, 41, 42, 43] + \
        list(range(44, 55)) + [59] + list(range(60, 68)) + [87, 88, 89]:
    DIRECTION6[n] = 1
for n in [16, 17, 18, 19, 25, 26, 27, 57, 58] + list(range(68, 87)) + [90, 91, 92, 93]:
    DIRECTION6[n] = -1


def theme6(n):
    for limit, key in [(11, 'house'), (15, 'education'), (27, 'family'), (43, 'birth'),
                       (59, 'illness'), (72, 'child'), (74, 'adult'), (86, 'sugar'),
                       (89, 'women'), (93, 'tobacco')]:
        if n <= limit:
            return key
    raise ValueError(n)


def state_number(n):
    """NFHS-6 district indicator number -> number on the state sheet."""
    if n == 18:
        return None  # the state sheet prints the total fertility rate here
    if n <= 57:
        return n
    if n <= 72:
        return n + 1
    special = {73: 74, 74: 76}
    if n in special:
        return special[n]
    if n <= 86:
        return n + 3
    return {87: 92, 88: 93, 89: 94, 90: 98, 91: 99, 92: 100, 93: 101}[n]


def clean(label):
    label = re.sub(r'\s*\(%\s*\)', '', label)
    label = re.sub(r'\s*\(Rs\.\)', '', label)
    label = re.sub(r'\s+', ' ', label).strip()
    # footnote markers: attached to the word, or trailing at the end
    label = re.sub(r'(?<=[a-z\)])\d{1,2}(?:, ?\d{1,2})?\+?(?=$| )', '', label)
    label = re.sub(r'(?<!age) \d{1,2}(?:, ?\d{1,2})?$', '', label)
    label = re.sub(r'(?<=breastfed|personnel) \d{1,2}(?= )', '', label)
    label = re.sub(r'(?<=diet) \d{1,2}, ?\d{1,2}(?= )', '', label)
    label = re.sub(r'(?<=birth|level) \d{1,2}(?= |$)', '', label)
    label = label.replace('m 2)', 'm2)').replace('delivery+', 'delivery').replace('+ personnel', 'personnel')
    label = re.sub(r'(?<=delivery) ?\+', '', label)
    return re.sub(r'\s+', ' ', label).strip()


def load(path):
    with open(path, encoding='utf-8') as fh:
        return json.load(fh)


def rows(path, **kw):
    with open(path, encoding='utf-8-sig', errors='replace') as fh:
        return list(csv.DictReader(fh, **kw))


def write(name, header, body):
    with open(os.path.join(DATA, name), 'w', encoding='utf-8', newline='') as fh:
        w = csv.writer(fh, lineterminator='\n')
        w.writerow(header)
        w.writerows(body)


def same(a, b):
    def f(v):
        v = v.strip().strip('()').replace(',', '')
        try:
            return float(v)
        except ValueError:
            return v
    return f(a) == f(b)


def norm(s):
    return re.sub(r'[^a-z]+', '', s.lower())


def main():
    ap = argparse.ArgumentParser()
    for a in ('work', 'pb6', 'n5-districts', 'n5-states'):
        ap.add_argument('--' + a, required=True)
    args = ap.parse_args()
    w = args.work
    up6 = load(os.path.join(w, 'up6.json'))
    india6 = load(os.path.join(w, 'india6.json'))
    up5 = load(os.path.join(w, 'up5.json'))
    up5one = load(os.path.join(w, 'up5one.json'))
    up6.pop('Uttar Pradesh')
    up5.pop('Uttar Pradesh', None)
    for k, v in list(up5.items()):
        if len(v) != 104:
            up5[k] = {n: {**x, 'vals': [x['vals'][0], 'na']} for n, x in up5one[k].items()}
    up5 = {RENAME.get(k, k): v for k, v in up5.items()}
    assert len(up6) == 75 and set(up6) == set(up5)

    indicators, bench, up, pb, state_only = [], [], [], [], []

    # NFHS-6
    template = up6['Agra']
    used = set()
    for key in sorted(template, key=int):
        n = int(key)
        t = template[key]
        label = clean(t['label'])
        if t['group']:
            label = f"{t['group']}: {label[0].lower()}{label[1:]}"
        if 20 <= n <= 24:
            label = f'Current family planning use: {label[0].lower()}{label[1:]}'
        code = f'n6-{n}'
        indicators.append([code, 'NFHS-6', theme6(n), label, 'pct', DIRECTION6.get(n, 0),
                           1 if n in YOUTH6 else 0])
        sn = state_number(n)
        if sn is None:
            continue
        used.add(str(sn))
        for area in ('India', 'Uttar Pradesh', 'Punjab'):
            row = india6[area][str(sn)]
            a, b = norm(clean(row['label'])), norm(clean(t['label']))
            assert a[:25] == b[:25], (n, sn, area, row['label'], t['label'])
            bench.append([code, area, row['vals'][2], row['vals'][3]])

    for district in sorted(up6):
        for key in sorted(up6[district], key=int):
            v = up6[district][key]['vals']
            flag = 1 if any(x.startswith('(') or x == '*' for x in v) else 0
            up.append([district, f'n6-{key}', v[0], v[1], flag])

    pbrows = rows(args.pb6)
    for r in sorted(pbrows, key=lambda r: (r['district'], int(r['indicator_no']))):
        pb.append([r['district'], f"n6-{r['indicator_no']}", r['nfhs6_value'], r['nfhs5_value'],
                   1 if r['small_sample_flag'] == 'True' else 0])
    assert len(pb) == 22 * 93

    # NFHS-5 indicators the newer district sheets dropped
    n5d = rows(args.n5_districts)
    cols = list(n5d[0].keys())
    n5s = rows(args.n5_states)
    mismatches = []
    for off, (col, sn, theme, unit, direction) in EXTRA.items():
        code = f'n5-{off}'
        label = clean(up5['Agra'][str(off)]['label'])
        if up5['Agra'][str(off)]['group']:
            label = f"{up5['Agra'][str(off)]['group']}: {label}"
        if 24 <= off <= 27:
            label = f'Current family planning use: {label}'
        indicators.append([code, 'NFHS-5', theme, label, unit, direction, 1 if off in YOUTH5 else 0])
        hits = {r['state']: r for r in n5s if r['indicator'].startswith(f'{sn}. ')}
        for area in ('India', 'Uttar Pradesh', 'Punjab'):
            v = hits[area]['nfhs5_total']
            if v.endswith('.0') and unit != 'pct':
                v = v[:-2]
            bench.append([code, area, v, ''])
    for r in sorted(n5d, key=lambda r: r[cols[0]]):
        state = r[cols[1]].strip()
        if state not in ('Uttar Pradesh', 'Punjab'):
            continue
        district = RENAME.get(r[cols[0]].strip(), r[cols[0]].strip())
        for off, spec in EXTRA.items():
            v = r[cols[spec[0]]].strip()
            if state == 'Uttar Pradesh':
                official = up5[district][str(off)]['vals'][0]
                if not same(official, v) or official.startswith('(') != v.startswith('('):
                    mismatches.append((district, off, official, v))
                v = official
            target = up if state == 'Uttar Pradesh' else pb
            flag = 1 if v.startswith('(') or v == '*' else 0
            target.append([district, f'n5-{off}', v, '', flag])
    assert not mismatches, mismatches[:10]
    assert {r[0] for r in up} == set(up6) and len({r[0] for r in pb}) == 22

    # Indicators printed for the state and India only
    for key, row in sorted(india6['India'].items(), key=lambda kv: int(kv[0])):
        if key in used:
            continue
        for area in ('India', 'Uttar Pradesh', 'Punjab'):
            r = india6[area][key]
            label = clean(r['label'])
            if int(key) == 96:
                label = 'Ever-married women age 18-49 years who have experienced physical violence during any pregnancy'
            state_only.append([key, label, area, r['vals'][2], r['vals'][3]])

    # Survey sample sizes, printed for Uttar Pradesh districts
    text = open(os.path.join(w, 'up.txt'), encoding='utf-8').read()
    appendix = text[text.rindex('Appendix: State and Districtwise Sample Size') - 2000:]
    samples = []
    for m in re.finditer(r'^\s*(\d{1,2})\s+([A-Z][A-Za-z ]+?)\s{2,}([\d,]+)\s+([\d,]+)\s+([\d,]+)\s*$',
                         text[text.find('Appendix: State and Districtwise Sample Size', 20000):], re.M):
        samples.append([m.group(2).strip()] + [m.group(i).replace(',', '') for i in (3, 4, 5)])
    assert {s[0] for s in samples} == set(up6), (len(samples), set(up6) - {s[0] for s in samples})

    write('indicators.csv', ['code', 'survey', 'theme', 'label', 'unit', 'direction', 'youth'], indicators)
    write('benchmarks.csv', ['code', 'area', 'value', 'earlier'], bench)
    write('uttar-pradesh.csv', ['district', 'code', 'value', 'earlier', 'small_sample'], up)
    write('punjab.csv', ['district', 'code', 'value', 'earlier', 'small_sample'], pb)
    write('state-only.csv', ['number', 'label', 'area', 'value', 'earlier'], state_only)
    write('uttar-pradesh-samples.csv', ['district', 'households', 'women', 'men'], sorted(samples))
    print(len(indicators), 'indicators,', len(up), 'UP rows,', len(pb), 'Punjab rows,', len(samples), 'samples')


if __name__ == '__main__':
    main()
