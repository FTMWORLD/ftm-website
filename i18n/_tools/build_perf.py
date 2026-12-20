"""Merges a file of `id|translation` lines into i18n/perf/<code>.json.

The ids are the line numbers of i18n/_tools/numbered_perf.txt, which holds the English
keys of the trust engine exactly as legal-i18n.js looks them up. A line whose HTML tags
or {} slots differ from the English original is refused, so a translation can never
break the page's markup.

  python3 i18n/_tools/build_perf.py de de.txt
"""
import json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'i18n/_tools/numbered_perf.txt')

def tags(s): return re.findall(r'<[^>]+>', s)
def slots(s): return s.count('{}')

def main():
    code, path = sys.argv[1], sys.argv[2]
    en = [l.rstrip('\n').split('|', 1)[1] for l in open(SRC, encoding='utf-8') if l.strip()]
    out = os.path.join(ROOT, 'i18n/perf', code + '.json')
    d = json.load(open(out, encoding='utf-8')) if os.path.exists(out) else {}
    bad = 0
    for line in open(path, encoding='utf-8'):
        line = line.rstrip('\n')
        if not line.strip() or '|' not in line: continue
        i, t = line.split('|', 1)
        if not i.strip().isdigit(): continue
        k = en[int(i)]
        if tags(k) != tags(t):
            print('TAGS   %s: %s' % (i, t[:70])); bad += 1; continue
        if slots(k) != slots(t):
            print('SLOTS  %s: %s' % (i, t[:70])); bad += 1; continue
        if not t.strip():
            print('EMPTY  %s' % i); bad += 1; continue
        d[k] = t
    json.dump(d, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    open(out, 'a', encoding='utf-8').write('\n')
    print('%s: %d of %d strings, %d refused' % (code, len(d), len(en), bad))
    sys.exit(1 if bad else 0)

if __name__ == '__main__': main()
