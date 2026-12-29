// Renders spec.html frame by frame (window.render(t)).
//   node capture_spec.mjs <src_dir> <out_dir> [frames=240] [scale=1] [car=3] [first=1]
// Needs PW_EXE and PW_MODULE (as common/type_layers.mjs). scale 1 -> 1600x1080 PNGs (final), .5 -> 800x540 (preview). Frames are s_0001.png ... at 25 fps.
const { chromium } = await import(process.env.PW_MODULE || 'playwright');
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const [, , src, out, nArg = '240', scArg = '1', car = '3', firstArg = '1'] = process.argv;
const N = +nArg, SC = +scArg, FIRST = +firstArg;
fs.mkdirSync(out, { recursive: true });
const here = path.dirname(fileURLToPath(import.meta.url));
const b = await chromium.launch({ ...(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {}) });
const p = await b.newPage({ viewport: { width: 1600, height: 1080 }, deviceScaleFactor: SC });
await p.goto('file://' + path.join(here, 'spec.html') + '?src=' + encodeURIComponent('file://' + path.resolve(src)) + '&car=' + car);
await p.evaluate(() => window.ready);
for (let f = FIRST; f <= N; f++) {
  await p.evaluate((t) => window.render(t), (f - 1) / 25);
  await p.screenshot({ path: path.join(out, `s_${String(f).padStart(4, '0')}.png`), clip: { x: 0, y: 0, width: 1600, height: 1080 } });
}
await b.close();
console.log('spec', N, 'frames ->', out);
