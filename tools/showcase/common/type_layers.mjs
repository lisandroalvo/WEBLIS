// Render film type as transparent PNGs, one per word, with a web font (no font file needed on disk).
//   node type_layers.mjs <spec.json> <out_dir>
// spec: {"fontsHref": "https://fonts.googleapis.com/css2?family=...", "family": "Roboto",
//        "lines": [{"id": "l1", "text": "Words here", "size": 52, "weight": 500, "color": "#fff", "tracking": 0, "family": optional per-line font}]}
// Writes <out_dir>/<id>_<n>.png per word (cropped to the glyph box with padding) and <out_dir>/index.json with each
// word's advance (x offset from the line start, in px) so a compositor can animate words independently.
// Needs PW_EXE (the Chromium binary) and PW_MODULE (path to playwright's index.mjs, e.g. ~/Projects/.weblis-qa/node_modules/playwright/index.mjs).
import fs from 'fs';
import path from 'path';

const { chromium } = await import(process.env.PW_MODULE || 'playwright');
const [specPath, out] = process.argv.slice(2);
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_EXE });
const page = await browser.newPage({ viewport: { width: 2400, height: 400 }, deviceScaleFactor: 1 });
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const index = {};
for (const ln of spec.lines) {
  const words = ln.spaced ? [ln.text] : ln.text.split(' ');
  const html = `<!doctype html><html><head><link rel="stylesheet" href="${spec.fontsHref}">
  <style>html,body{margin:0;background:transparent}
  #l{position:absolute;left:40px;top:60px;white-space:pre;font-family:'${ln.family || spec.family}';font-size:${ln.size}px;
     font-weight:${ln.weight};color:${ln.color};letter-spacing:${ln.tracking || 0}em;line-height:1.3}
  #l span{display:inline-block;padding:.12em .04em .18em}</style></head>
  <body><div id="l">${words.map((w) => `<span>${esc(w)}</span>`).join(' ')}</div></body></html>`;
  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const spans = await page.$$('#l span');
  const x0 = await page.$eval('#l', (e) => e.getBoundingClientRect().left);
  index[ln.id] = [];
  for (let i = 0; i < spans.length; i++) {
    const f = path.join(out, `${ln.id}_${i}.png`);
    const bb = await spans[i].boundingBox();
    await spans[i].screenshot({ path: f, omitBackground: true });
    index[ln.id].push({ file: path.basename(f), x: Math.round(bb.x - x0), w: Math.round(bb.width), h: Math.round(bb.height) });
  }
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1));
await browser.close();
console.log('type layers', Object.keys(index).length, out);
