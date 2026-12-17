#!/usr/bin/env python3
"""Builds data/ads.json: every finished FTM video anyone can download and use for advertising.

The FTM Community has an Ads tab (owner 16 December 2026: "all these ad videos that we make that can be
used to make ads, they are posted there that anyone can download for marketing"). This tool writes the
list it reads, so the tab never goes out of date: every video built from a plan file in social/plan/auto
and present in social/posts/v2 is listed, newest first, with its title, who it speaks to, its cover and
the caption it went out with.

Run after the evening batch:  python3 social/tools/adslist.py
"""
import json, os, glob, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PLANS = os.path.join(ROOT, 'social', 'plan', 'auto')
POSTS = os.path.join(ROOT, 'social', 'posts', 'v2')
OUT = os.path.join(ROOT, 'data', 'ads.json')

SLOT = {'09:30': 'Education', '18:00': 'Proof', '18:12': 'Proof', '20:30': 'Short clip', 'ad': 'Advertisement'}


def captions():
    """The caption each video went out with, from the post plan and the Community feed schedule."""
    out = {}
    for p in (os.path.join(PLANS, 'posts.json'), os.path.join(ROOT, 'data', 'community-schedule.json')):
        try:
            d = json.load(open(p, encoding='utf-8'))
        except Exception:
            continue
        rows = d if isinstance(d, list) else d.get('posts', [])
        for r in rows if isinstance(rows, list) else []:
            if not isinstance(r, dict):
                continue
            i = str(r.get('id') or '').replace('vid-', '')
            t = r.get('text') or r.get('caption') or ''
            if i and t and i not in out:
                out[i] = t.strip()
    return out


def date_of(i):
    m = re.search(r'(20\d\d)-(\d\d)-(\d\d)', i)
    return m.group(0) if m else ''


def made_on(path):
    """The day a cut with no plan file of its own was made, so every ad carries a date."""
    try:
        import datetime
        return datetime.datetime.fromtimestamp(os.path.getmtime(path), datetime.timezone.utc).strftime('%Y-%m-%d')
    except Exception:
        return ''


PLACE = {'ng': 'Nigeria', 'ke': 'Kenya', 'za': 'South Africa', 'gh': 'Ghana', 'in': 'India',
         'ph': 'Philippines', 'uk': 'United Kingdom', 'us': 'United States', 'ca': 'Canada'}


def name_of(i):
    """A name a person can read, from the file's own id (ad-ng-3 -> Nigeria 3)."""
    parts = [x for x in i.replace('ad-', '', 1).split('-') if x]
    if parts and parts[0] in PLACE:
        parts[0] = PLACE[parts[0]]
    elif parts:
        parts[0] = parts[0][:1].upper() + parts[0][1:]
    return ' '.join(parts) if parts else 'Advertisement'


def build():
    have = set(os.listdir(POSTS)) if os.path.isdir(POSTS) else set()
    caps, rows = captions(), []
    for f in sorted(glob.glob(os.path.join(PLANS, '*.json'))):
        if os.path.basename(f) == 'posts.json':
            continue
        try:
            d = json.load(open(f, encoding='utf-8'))
        except Exception:
            continue
        i = str(d.get('id') or '')
        if not i:
            continue
        vid = next((v for v in ('vid-' + i + '.mp4', i + '.mp4') if v in have), None)
        if not vid:
            continue
        cover = next((c for c in (vid[:-4] + '-cover.jpg', vid[:-4] + '-thumb.jpg') if c in have), None)
        rows.append({
            'id': i,
    'title': d.get('title') or name_of(i),
            'kind': SLOT.get(str(d.get('slot') or ''), 'Video'),
            'for': d.get('audience') or '',
            'date': date_of(i) or made_on(os.path.join(POSTS, vid)),
            'video': '/social/posts/v2/' + vid,
            'cover': ('/social/posts/v2/' + cover) if cover else '',
            'caption': caps.get(i, ''),
        })
    seen = set(r['video'] for r in rows)
    # an advertisement cut that has no plan file of its own is still an ad anyone can use
    for v in sorted(have):
        if not v.startswith('vid-ad-') or not v.endswith('.mp4') or v.endswith('-nc.mp4'):
            continue
        path = '/social/posts/v2/' + v
        if path in seen:
            continue
        cover = next((c for c in (v[:-4] + '-cover.jpg', v[:-4] + '-thumb.jpg') if c in have), '')
        i = v[4:-4]
        rows.append({'id': i, 'title': name_of(i), 'kind': 'Advertisement',
                     'for': '', 'date': date_of(i) or made_on(os.path.join(POSTS, v)), 'video': path,
                     'cover': ('/social/posts/v2/' + cover) if cover else '', 'caption': caps.get(i, '')})
    rows.sort(key=lambda r: (r['date'], r['id']), reverse=True)
    return rows


if __name__ == '__main__':
    rows = build()
    json.dump(rows, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    open(OUT, 'a', encoding='utf-8').write('\n')
    print(str(len(rows)) + ' videos in data/ads.json')
