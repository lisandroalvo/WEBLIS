"""Second Servings Film 01 "Share a food": phone screen frames 1..525 (25 fps).
  python -I ui_s1.py <assets/second-servings> <ui_dir> [SW]
<ui_dir> holds layers/ (layers_s.py). Writes <ui_dir>/f1/screen/s_####.png.
   1- 17 dashboard           18-112 dashboard, share card and both lists lifted (the die-cuts carry them)
 113-120 dashboard   121-126 add button pressed   127-140 push to "Great idea!"
 141-150 Great idea   151-232 bulb, upload and camera lifted   233-235   236-241 Camera pressed
 242-255 push to the capture screen   256-262   263-267 shutter pressed   268-275 flash
 276-299 category, nothing chosen   300-305 Dairy pressed   306-351 Dairy chosen (confirm turns on); Dairy lifted 306-350
 352-357 confirm pressed   358-371 push to pick-up date and time   372-400 pin, calendar and clock lifted
 401-465 "Food listed!" (check disc lifted 410-465, the coin carries it)
 466-490 dashboard, 150 products   491-525 dashboard, 151 products (the count the owner designed after a listing)"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import sui
from sui import scr, seg, tint, push, fill, write_seq, BG, VW, VH

SRC, UI = sys.argv[1], sys.argv[2]; SW = int(sys.argv[3]) if len(sys.argv) > 3 else 540
sui.init(SRC); L = os.path.join(UI, 'layers'); OUT = os.path.join(UI, 'f1')
B = json.load(open(os.path.join(L, 'meta.json')))['boxes']
def bx(*ks): return [B[k][1] for k in ks]
DASH = scr('home-6'); DASHL = fill(DASH, bx('share', 'pick', 'prod'))
IDEA = scr('home-13'); IDEAL = fill(IDEA, bx('bulb', 'upload', 'camera'))
CAP, CE, CA = scr('capture'), scr('category-empty'), scr('categorize')
CAL = fill(CA, [(30, 925, 880, 2100)]); WHEN = scr('home-16'); WHENL = fill(WHEN, bx('pin', 'cal', 'clock'))
DONE = scr('home-26'); DONEL = fill(DONE, bx('check'), (214, 109, 70))
D150, D151 = scr('home-31'), scr('home-32')
ADD = (450, 2110, 720, 2380); CAMB = (622, 2161, 1122, 2333); SHUT = (417, 2133, 761, 2477); CONF = (339, 2319, 839, 2500)
DAIRY = tuple(B['dairy'][1])
def flash(t): return Image.blend(tint(CAP, SHUT, -.25), Image.new('RGB', (VW, VH), (255, 255, 255)), (1 - t) * .9)
def frame(f):
    if f < 18: return 'd', DASH
    if f < 113: return 'dl', DASHL
    if f < 121: return 'd', DASH
    if f < 127: return 'dp', tint(DASH, ADD, -.22)
    if f < 141: return None, push(DASH, IDEA, seg(f, 127, 140))
    if f < 151 or 233 <= f < 236: return 'i', IDEA
    if f < 233: return 'il', IDEAL
    if f < 242: return 'ip', tint(IDEA, CAMB, -.2)
    if f < 256: return None, push(IDEA, CAP, seg(f, 242, 255))
    if f < 263: return 'c', CAP
    if f < 268: return 'cp', tint(CAP, SHUT, -.25)
    if f < 276: return None, flash(seg(f, 268, 275))
    if f < 300: return 'ce', CE
    if f < 306: return 'cep', tint(CE, DAIRY, .14, 50)
    if f < 351: return 'cal', CAL
    if f < 352: return 'ca', CA
    if f < 358: return 'cap', tint(CA, CONF, -.2)
    if f < 372: return None, push(CA, WHEN, seg(f, 358, 371))
    if f < 401: return 'wl', WHENL
    if f < 410: return 'done', DONE
    if f < 466: return 'donel', DONEL
    if f < 491: return 'd150', D150
    return 'd151', D151
write_seq(OUT, 525, frame, SW)
json.dump(dict(VW=VW, VH=VH), open(os.path.join(OUT, 'meta.json'), 'w'))
print('ui s1', OUT, SW)
