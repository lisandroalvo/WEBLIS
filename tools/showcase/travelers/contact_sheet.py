"""Contact sheet of every file in the owner's Travelers export, grouped, with what each is used for.
Usage: python contact_sheet.py <zip_src_dir> <out.jpg>"""
import os, sys, re
from PIL import Image, ImageDraw, ImageFont
SRC, OUT = sys.argv[1], sys.argv[2]
FONT = os.path.expanduser('~/Projects/.weblis-prod/fonts/Outfit.ttf')
def F(s, w=400):
    f = ImageFont.truetype(FONT, s)
    try: f.set_variation_by_axes([w])
    except Exception: pass
    return f
files = {re.sub(r'\.[a-z]+$', '', n): n for n in os.listdir(SRC) if os.path.isfile(os.path.join(SRC, n))}
num = lambda p: sorted([k for k in files if k.startswith(p + ' ') and k[len(p) + 1:].isdigit()], key=lambda k: int(k.split()[-1]))
LIVE = {'App 1', 'App 4', 'App 14', 'App 15', 'App 22', 'App 33'}            # on the live Travelers case study
C = {'App 1', 'App 2', 'App 3', 'App 4', 'App 5', 'App 6', 'App 7', 'App 8', 'App 10', 'App 12', 'App 13', 'App 14', 'App 15'}
groups = [
  ('1  Original wireframes', [], 'None in the export, the old portfolio folders or the repository.'),
  ('2  Research and UX documentation', [], 'None found: no research, personas, flows or test notes.'),
  ('3  Final screens: Travelers social app', ['App 1', 'App 7', 'App 13', 'App 14', 'App 15', 'App 33', 'App 32', 'App 36'], 'Feed, world map, Miami map, map with places, place page, feed with a new post, loading, empty story.'),
  ('4  Interface states and flows', num('App')[1:6] + ['App 8', 'App 9', 'App 10', 'App 11', 'App 12'] + [f'App {i}' for i in range(16, 32)] + ['App 34', 'App 35'],
   'Stories (2-6), map search typing "Miami" (8-12), upload a video and post it with a location (16-31), the new post in the feed (34-35).'),
  ('4b Travelers Agents: hotel booking for agents', num('HOME')[9:] + ['Booking', 'Searching , filter'], 'Hotel search, dates, guests, results, chat with clients, payment link, voucher. Real flows, not yet in the portfolio.'),
  ('4c Onboarding / lock screen', num('Intro'), 'iOS notification and App Clip intro.'),
  ('5  Branding', num('HOME')[:9] + ['Frame 3', 'Frame-1', 'Frame'], 'Splash screens, the 244x100 wordmark (largest logo source, raster only) and the globe mark.'),
  ('6  Components', [k for k in sorted(files) if k.startswith('Component')], 'Icons, pins, progress and form parts.'),
]
TH = 210; PAD = 26; COLS = 14
def thumb(k):
    im = Image.open(os.path.join(SRC, files[k])).convert('RGBA')
    bg = Image.new('RGBA', im.size, (236, 233, 228, 255)); bg.alpha_composite(im); im = bg.convert('RGB')
    im.thumbnail((int(TH * .62) if im.height > im.width else TH, TH)); return im
rows = []
for title, keys, note in groups:
    ims = [(k, thumb(k)) for k in keys if k in files]
    rows.append((title, note, ims))
Wd = 2 * PAD + COLS * (TH * .62 + 14)
Wd = int(max(Wd, 2400)); y = 120
layout = []
for title, note, ims in rows:
    layout.append(('h', y, title, note)); y += 78
    x = PAD
    if not ims: y += 40
    for k, im in ims:
        if x + im.width > Wd - PAD: x = PAD; y += TH + 46
        layout.append(('i', x, y, k, im)); x += im.width + 14
    if ims: y += TH + 46
    y += 18
sheet = Image.new('RGB', (Wd, y + 80), (14, 13, 12)); d = ImageDraw.Draw(sheet)
d.text((PAD, 34), 'Travelers: every file in the Figma export (Travelers.zip, 98 files)', font=F(40, 400), fill=(246, 239, 230))
d.text((PAD + 1450, 46), 'LIVE = on the current case study    C = used in Version C    no tag = not used yet', font=F(22, 400), fill=(185, 171, 152))
for it in layout:
    if it[0] == 'h':
        _, yy, title, note = it
        d.text((PAD, yy), title, font=F(30, 500), fill=(255, 178, 30)); d.text((PAD, yy + 40), note, font=F(21, 300), fill=(220, 210, 196))
    else:
        _, x, yy, k, im = it
        sheet.paste(im, (x, yy)); d.text((x, yy + im.height + 6), k, font=F(17, 400), fill=(200, 190, 176))
        tag = ' '.join(t for t, s in (('LIVE', LIVE), ('C', C)) if k in s)
        if tag:
            tw = d.textlength(tag, font=F(15, 500)); d.rounded_rectangle((x + 4, yy + 4, x + 14 + tw, yy + 26), 6, fill=(248, 168, 0))
            d.text((x + 9, yy + 6), tag, font=F(15, 500), fill=(20, 14, 6))
sheet.save(OUT, quality=86)
print(sheet.size, sum(1 for t in layout if t[0] == 'i'), 'thumbnails')
