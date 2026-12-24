"""Screens for still_s.py: python -I stills_prep.py <assets/second-servings> <ui_dir>"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sui
SRC, UI = sys.argv[1:3]; META = json.load(open(os.path.join(UI, 'layers', 'meta.json')))['boxes']
sui.init(SRC); d = os.path.join(UI, 'still_screens'); os.makedirs(d, exist_ok=True)
for n, lifted in (('home-6', ('share', 'pick', 'prod')), ('home-13', ('bulb', 'upload', 'camera')), ('home-26', ('check',)),
                  ('pickups', ('row1', 'row2')), ('home-12', ('apples', 'pickcard')), ('home-29', ('qr',))):
    im = sui.scr(n)
    if lifted: im = sui.fill(im, [META[k][1] for k in lifted], col={'home-12': (255, 255, 255), 'home-29': (255, 255, 255), 'home-26': (214, 109, 70)}.get(n, sui.BG))
    im.save(os.path.join(d, n + ('-' + '-'.join(lifted) if lifted else '') + '.png'))
print('ok', d)
