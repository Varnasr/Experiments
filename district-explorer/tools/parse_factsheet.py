"""Read NFHS fact sheet text into rows.

    pdftotext -layout compendium.pdf compendium.txt
    python3 parse_factsheet.py compendium.txt 2 out.json

District pages carry two value columns (this round, earlier round). State and
India pages carry four (urban, rural, total, earlier total). NFHS-5 pages for
districts created between rounds carry one. The output is
{area: {indicator number: {label, vals, section, group, page}}}.
"""
import json
import re
import sys

VAL = r'(?:\(\d[\d,]*(?:\.\d+)?\)|\*|na|n/a|\d[\d,]*(?:\.\d+)?)'
HEAD = re.compile(r'^\s*(?:(.+?), )?([A-Z][A-Za-z&\'\. ]+?)\s*-\s*Key Indicators\s*$')
START = re.compile(r'^\s{0,12}(\d{1,3})\.\s+(.*)$')
STOP = re.compile(
    r'^\s*(Note:|\( \) Based|\* Percentage|na |Indicators\b|Population and Household Profile|'
    r'Characteristics of Adults|Marriage and Fertility|Current Use|Unmet Need|Maternal and Child Health|'
    r'Antenatal Care \(|Delivery Care \(|Postnatal Care \(|Child Vaccinations|Treatment of Childhood|'
    r'Child Feeding|Nutritional Status|Anaemia|Blood Sugar|Hypertension|Women\'s Empowerment|'
    r'Gender Based|Tobacco Use|Screening for|Knowledge of|Quality of|Women\s*$|Men\s*$|Fertility\s*$|'
    r'Infant and Child Mortality|Contraceptive|[\x0c])')
SECTION = re.compile(
    r'^\s*(Population and Household Profile|Characteristics of Adults|Characteristics of Women|'
    r'Marriage and Fertility|Current Use of Family Planning|Unmet Need for Family Planning|'
    r'Quality of Family Planning|Antenatal Care|Delivery Care|Postnatal Care|'
    r'Child Vaccinations and Vitamin A|Treatment of Childhood Diseases|Child Feeding Practices|'
    r'Nutritional Status|Anaemia among|Blood Sugar Level|Hypertension among|Screening for Cancer|'
    r'Knowledge of HIV|Women\'s Empowerment|Gender Based Violence|Tobacco Use and Alcohol|'
    r'Infant and Child Mortality|Fertility)')


def parse(path, ncols):
    text = open(path, encoding='utf-8').read()
    out = {}
    tail = re.compile(r'(?:^|\s{2,}|\s(?=\S+\s*$))' + r'\s+'.join(['(' + VAL + ')'] * ncols) + r'\s*$')
    three = re.compile(r'\s{2,}' + r'\s+'.join(['(' + VAL + ')'] * 3) + r'\s*$')
    one = re.compile(r'^\s{20,}(' + VAL + r')\s*$')
    for pno, page in enumerate(text.split('\f'), 1):
        lines = page.split('\n')
        area = None
        for ln in lines[:6]:
            m = HEAD.match(ln)
            if m:
                area = (m.group(1) or m.group(2)).strip()
                break
        if not area:
            continue
        rows = out.setdefault(area, {})
        section = group = cur = None

        def close():
            nonlocal cur
            if cur is None:
                return
            num, chunk = cur['n'], cur['lines']
            vals = None
            parts = []
            for ln in chunk:
                m = tail.search(ln)
                if m and vals is None:
                    vals = list(m.groups())
                    parts.append(ln[:m.start()].strip())
                else:
                    parts.append(ln.strip())
            if vals is None and ncols == 4:
                # The earlier round's value sometimes sits on its own line.
                a = [m for m in (three.search(x) for x in chunk) if m]
                b = [m for m in (one.search(x) for x in chunk) if m]
                if len(a) == 1 and len(b) == 1:
                    vals = list(a[0].groups()) + list(b[0].groups())
                    parts = [three.sub('', one.sub('', x)).strip() for x in chunk]
            label = re.sub(r'\s+', ' ', ' '.join(p for p in parts if p))
            if vals is None:
                sys.stderr.write(f'NO VALUES p{pno} {area} {num} {label[:80]}\n')
            else:
                rows[num] = {'label': label, 'vals': vals, 'page': pno,
                             'section': cur['section'], 'group': cur['group']}
            cur = None

        for ln in lines:
            s = SECTION.match(ln)
            if s and not START.match(ln):
                close()
                section, group = s.group(1), None
                continue
            if re.match(r'^\s{0,6}(Women|Men)\s*$', ln):
                close()
                group = ln.strip()
                continue
            m = START.match(ln)
            if m and not re.match(r'^\s*\d+\.\s*$', ln):
                close()
                cur = {'n': int(m.group(1)), 'lines': [m.group(2)], 'section': section, 'group': group}
                continue
            if cur is not None:
                if STOP.match(ln) or re.match(r'^\s*\d{1,3}\s*$', ln) or re.match(r'^\+\s*$', ln):
                    close()
                    continue
                if any(tail.search(x) for x in cur['lines']) and not ln.startswith('    '):
                    close()
                    continue
                cur['lines'].append(ln)
        close()
    return out


if __name__ == '__main__':
    source, ncols, dest = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    result = parse(source, ncols)
    with open(dest, 'w', encoding='utf-8') as fh:
        json.dump(result, fh, ensure_ascii=False)
    print(len(result), 'areas;', sorted({len(v) for v in result.values()}), 'indicator counts')
