"""Web copies for the Mediary gallery (assets/showcase/mediary/): the owner's screens, re-encoded only.
  python -I prep_web.py <svg_render_dir> <wireframe_crop_dir>
Desktop exports with drop shadows are trimmed to the opaque screen (common/laptop_screen.py rule)."""
import sys, os
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
SVG, WF = sys.argv[1], sys.argv[2]
A = os.path.join(ROOT, 'assets/mediary'); O = os.path.join(ROOT, 'assets/showcase/mediary'); os.makedirs(O + '/ui', exist_ok=True); os.makedirs(O + '/wf', exist_ok=True)
def trim(im):
    if im.mode == 'RGBA':
        a = im.getchannel('A').point(lambda v: 255 if v >= 250 else 0); x0, y0, x1, y1 = a.getbbox()
        i = round((x1 - x0) * .004); im = im.crop((x0 + i, y0, x1 - i, y1 - i))
    return im.convert('RGB')
def save(im, name, w, q=88):
    im = trim(im); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS); p = os.path.join(O, name)
    im.save(p, 'WEBP', quality=q, method=6); print(name, im.size, os.path.getsize(p) // 1024, 'KB')
L = {'recording': A + '/workspace-hd.png', 'recorded': A + '/screens/stage-recorded.webp', 'generating': A + '/screens/stage-generating.webp',
     'review': A + '/screens/stage-review.webp', 'ready': A + '/screens/stage-ready.webp', 'note': A + '/note-hd.png', 'coding': A + '/encounter-hd.png'}
for k, p in L.items(): save(Image.open(p), f'ui/l-{k}.webp', 2000)
Pm = {'recording': SVG + '/New Encounter - Recording.png', 'building': A + '/screens/building-phone.webp', 'summary': A + '/screens/summary-phone.webp',
      'coding': SVG + '/Summary - New Encounter.png', 'ready': SVG + '/2.png'}
for k, p in Pm.items(): save(Image.open(p), f'ui/p-{k}.webp', 780)
for k in ('list', 'summary', 'coding'): save(Image.open(f'{WF}/wf-{k}.png'), f'wf/wf-{k}.webp', 640)
save(Image.open(f'{WF}/wf-desktop.png'), 'wf/wf-desktop.webp', 1800)
save(Image.open(A + '/screens/list-phone.webp'), 'wf/f-list.webp', 700); save(Image.open(A + '/screens/summary-phone.webp'), 'wf/f-summary.webp', 700)
save(Image.open(SVG + '/Summary - New Encounter.png'), 'wf/f-coding.webp', 700); save(Image.open(A + '/encounter-hd.png'), 'wf/f-desktop.webp', 1800)
