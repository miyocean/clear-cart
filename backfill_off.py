# backfill_off.py — names.txt → OFF search → verified manifest + review report
# names.txt: one product name per line (paste from our catalog tables)
import json, re, time, urllib.parse, requests

UA = {'User-Agent': 'ClearCart-catalog-backfill/0.1 (open-source project)'}
AUTO_ACCEPT = 0.5   # Jaccard word-overlap; below this → human review

PEANUT_RE  = re.compile(r'peanut', re.I)
NUT_WORDS  = re.compile(r'\b(almond|walnut|cashew|pecan|hazel|filbert|pistachio|macadamia|brazil nut|nut butter|nut granola)\b', re.I)
SESAME_RE  = re.compile(r'\b(sesame|tahini|benne)\b', re.I)
SHELL_RE   = re.compile(r'\b(shrimp|prawn|crab|lobster|crayfish|oyster|mussel|clam|scallop|squid|octopus)\b', re.I)

def search_off(name):
    url = ('https://world.openfoodfacts.org/cgi/search.pl?search_terms='
           + urllib.parse.quote(name) + '&search_simple=1&action=process&json=1'
           + '&page_size=5&fields=code,product_name,brands,quantity,allergens_tags,'
             'ingredients_text,image_front_url,countries_tags')
    try:
        r = requests.get(url, headers=UA, timeout=30)
        if r.status_code == 200:
            return [p for p in r.json().get('products', []) if p.get('code')]
    except Exception as e:
        print('  search error:', e)
    return []

def words(s): return set(re.sub(r'[^a-z0-9 ]', '', (s or '').lower()).split())
def similarity(a, b):
    aw, bw = words(a), words(b)
    return len(aw & bw) / max(1, len(aw | bw))

def derive_states(p):
    tags = set(p.get('allergens_tags') or [])
    ing  = (p.get('ingredients_text') or '').strip()
    def st(tag, rx):
        if tag in tags or rx.search(ing): return 'contains'
        return 'free' if ing else 'unknown'   # no data → unknown, never guessed
    return {'peanut':    st('en:peanuts', PEANUT_RE),
            'treeNut':    st('en:nuts', NUT_WORDS),
            'sesame':     st('en:sesame-seeds', SESAME_RE),
            'shellfish':  st('en:crustaceans', SHELL_RE)}

def slug(name): return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')[:40]

names = [l.strip() for l in open('names.txt') if l.strip()]
items, review = [], []
for name in names:
    cands = search_off(name)
    best, best_sim = None, 0.0
    for p in cands:
        s = similarity(name, (p.get('product_name') or '') + ' ' + (p.get('brands') or ''))
        if s > best_sim: best, best_sim = p, s
    if best and best_sim >= AUTO_ACCEPT and best.get('image_front_url'):
        st = derive_states(best)
        items.append({'id': slug(name), 'name': name, 'barcode': best['code'],
                      'states': st, 'image': f'images/{slug(name)}.jpg'})
        print(f"✓ {name}  →  {best.get('product_name')} ({best.get('brands')})  [{best['code']}]  {st}")
    else:
        review.append({'name': name, 'candidates': [
            {'name': p.get('product_name'), 'brand': p.get('brands'),
             'barcode': p['code'], 'has_image': bool(p.get('image_front_url'))}
            for p in cands[:3]]})
        print(f"?? {name}  —  {len(cands)} candidates, needs review")
    time.sleep(1.0)   # be polite to OFF

json.dump(items, open('backfilled.json', 'w'), indent=1)
json.dump(review, open('review.json', 'w'), indent=1)
print(f"\n{len(items)} verified → backfilled.json · {len(review)} need review → review.json")
