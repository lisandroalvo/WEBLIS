"""BankShift layers: the account cards cut out of the owner's screens (exact rounded-rect alpha, no redrawing),
and the generic sample cheque prop. Usage:
  python -I layers_b.py <assets/bankshift> <out_dir>
Writes out/layers/*.png and out/layers/meta.json (source boxes in 1080 x 2400 screen px).
The cheque is a prop, drawn here: it copies the generic sample cheque shown in the owner's deposit screen (YOUR NAME,
YOUR FINANCIAL INSTITUTION, placeholder numbers), so no real bank, person or account appears."""
import sys, os, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
L = os.path.join(OUT, 'layers'); os.makedirs(L, exist_ok=True)
def scr(n): return Image.open(os.path.join(SRC, n + '-hd.png')).convert('RGB')
RAD = 42

def rr_alpha(w, h, r, ss=4):
    m = Image.new('L', (w * ss, h * ss), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * ss - 1, h * ss - 1), r * ss, fill=255)
    return m.resize((w, h), Image.LANCZOS)

def cut(name, box, r=RAD, pad=0):
    x0, y0, x1, y1 = box; im = scr(name).crop(box).convert('RGBA'); im.putalpha(rr_alpha(x1 - x0, y1 - y0, r)); return im

BOX = {
    'ov_bank': ('overview', (72, 565, 504, 912)),
    'ov_td': ('overview', (576, 565, 1008, 912)),
    'ov_td2': ('overview', (81, 984, 513, 1311)),
    'acc_card': ('accounts', (48, 551, 1032, 1300)),
    'lb_card': ('linked-bank', (48, 551, 1032, 1300)),
    'tr_src': ('transfer', (48, 438, 480, 882)),
    'tr_dst': ('transfer', (600, 438, 1032, 882)),
}
meta = {'screen': [1080, 2400], 'boxes': {}}
for k, (n, b) in BOX.items():
    cut(n, b).save(os.path.join(L, k + '.png')); meta['boxes'][k] = [n, b]

# the expanded BankShift card in four strips (header + three accounts), split on its own divider lines
acc = scr('accounts'); g = np.array(acc.convert('L')).astype(int)
col = g[551:1300, 540]; rows = [551 + i for i in range(5, len(col) - 5) if col[i] > 25 and col[i - 1] <= 25]
cuts = [551] + [y - 1 for y in rows] + [1300]
strips = []
for i in range(len(cuts) - 1):
    y0, y1 = cuts[i], cuts[i + 1]; w = 1032 - 48
    im = acc.crop((48, y0, 1032, y1)).convert('RGBA'); a = Image.new('L', (w, y1 - y0), 255)
    full = rr_alpha(w, 1300 - 551, RAD).crop((0, y0 - 551, w, y1 - 551)); im.putalpha(full)
    im.save(os.path.join(L, 'acc_strip%d.png' % i)); strips.append([48, y0, 1032, y1])
meta['strips'] = strips

# the round arrow control between the transfer cards (white ring, black disc, white arrow): measured, kept whole
tr = np.array(scr('transfer').convert('L')).astype(int)
cy = 660; row = tr[cy, 470:620]
meta['arrow'] = [540, cy]

# ---------- sample cheque prop (2400 x 1050 px, 6 x 2.625 in at 400 dpi) ----------
W, H = 2400, 1050
ch = Image.new('RGB', (W, H), (226, 240, 232)); d = ImageDraw.Draw(ch)
yy, xx = np.mgrid[0:H, 0:W]
pat = (np.sin(xx / 9.0 + np.sin(yy / 31.0) * 3) * np.sin(yy / 11.0 + np.cos(xx / 47.0) * 2.5))
base = np.array(ch).astype(float); tint = np.array([196, 222, 208], float)
k = (pat > .55)[..., None] * .55
base = base * (1 - k) + tint * k
ch = Image.fromarray(base.clip(0, 255).astype('uint8')); d = ImageDraw.Draw(ch)
HB = '/System/Library/Fonts/Helvetica.ttc'
def F(sz, idx=0): return ImageFont.truetype(HB, sz, index=idx)
ink = (28, 40, 34)
d.rectangle((14, 14, W - 15, H - 15), outline=(70, 96, 84), width=5)
d.rectangle((30, 30, W - 31, H - 31), outline=(120, 150, 134), width=2)
d.text((90, 70), 'YOUR NAME', font=F(46, 1), fill=ink)
for i, t in enumerate(('123 YOUR STREET', 'YOUR CITY, STATE, ZIP', '(123) 456-7890')):
    d.text((90, 128 + i * 44), t, font=F(34), fill=ink)
d.text((1290, 90), '9-5678/1234', font=F(30, 1), fill=ink)
d.text((2120, 70), '0301', font=F(52), fill=ink)
d.text((1500, 250), 'DATE', font=F(26), fill=ink); d.line((1590, 276, 2050, 276), fill=ink, width=3)
d.text((90, 390), 'PAY TO THE', font=F(26), fill=ink); d.text((90, 420), 'ORDER OF', font=F(26), fill=ink)
d.line((250, 450, 1880, 450), fill=ink, width=3)
d.text((1905, 400), '$', font=F(52), fill=ink); d.rectangle((1960, 395, 2290, 470), outline=ink, width=3)
d.line((90, 560, 1940, 560), fill=ink, width=3); d.text((1950, 530), 'DOLLARS', font=F(30), fill=ink)
d.text((90, 640), 'YOUR FINANCIAL INSTITUTION', font=F(40, 1), fill=ink)
d.text((90, 690), 'ANYTOWN, USA', font=F(30), fill=ink)
d.text((90, 820), 'MEMO', font=F(26), fill=ink); d.line((190, 845, 1000, 845), fill=ink, width=3)
d.line((1340, 845, 2290, 845), fill=ink, width=3)
d.text((120, 905), ':123456780: 0301 123=456=7"', font=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 58), fill=(20, 24, 22))
ch = ch.filter(ImageFilter.GaussianBlur(.6))
ch.save(os.path.join(L, 'cheque.png'))
json.dump(meta, open(os.path.join(L, 'meta.json'), 'w'), indent=1)
print('layers', L, strips)

# ---------- screens with the lifted cards removed (the page's own vertical gradient continues underneath) ----------
def lifted(name, boxes, xs=20):
    im = scr(name); a = np.array(im).astype(float)
    for x0, y0, x1, y1 in boxes:
        y0p, y1p = max(0, y0 - 40), min(a.shape[0], y1 + 60)          # include the cards' soft shadows
        x0p, x1p = max(0, x0 - 30), min(a.shape[1], x1 + 30)
        a[y0p:y1p, x0p:x1p] = a[y0p:y1p, xs:xs + 1]
    Image.fromarray(a.clip(0, 255).astype('uint8')).save(os.path.join(L, name + '-lifted.png'))
lifted('accounts', [(48, 551, 1032, 1300)])
lifted('overview', [(72, 565, 504, 912), (576, 565, 1008, 912), (81, 984, 513, 1311)])
lifted('transfer', [(48, 438, 1032, 882)])
lifted('transfer-empty', [(48, 438, 1032, 882)])
# the arrow control: a black disc with a white ring (centre 540,660, outer radius 86 px), cut whole
COIN = (540, 660, 86)
for n in ('transfer', 'transfer-empty'):
    cx, cy, r = COIN; im = scr(n).crop((cx - r, cy - r, cx + r, cy + r)).convert('RGBA')
    m = Image.new('L', (8 * r, 8 * r), 0); ImageDraw.Draw(m).ellipse((0, 0, 8 * r - 1, 8 * r - 1), fill=255)
    im.putalpha(m.resize((2 * r, 2 * r), Image.LANCZOS)); im.save(os.path.join(L, 'coin.png'))
meta['coin'] = COIN
json.dump(meta, open(os.path.join(L, 'meta.json'), 'w'), indent=1)
# deposit-entry was exported 1128 px wide: 24 px of canvas either side of the 1080 px screen
scr('deposit-entry').crop((24, 0, 1104, 2400)).save(os.path.join(L, 'deposit-entry.png'))
# the owner's BankShift logo: the raster embedded in the client-strip SVG (466 x 310, white on transparent)
import re, base64
svg = open(os.path.join(SRC, '..', '..', 'Trust by', 'Frame 8948596.svg')).read()
open(os.path.join(L, 'logo.png'), 'wb').write(base64.b64decode(re.search(r'base64,([^"]+)', svg).group(1)))
