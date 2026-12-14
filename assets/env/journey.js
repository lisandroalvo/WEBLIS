// The journey's timeline: one ordered list of segments, each a length of scroll (in viewport heights).
// Dwell segments are places (the camera nearly still, interaction live); the others are flights between them.
// The page and the renderer both read this table, so scroll, camera, text and sound never disagree.
export const SEGMENTS = [
  { id: 'home', len: 110, dwell: true, chapter: 'home' },
  { id: 'depart', len: 320 },
  { id: 'work', len: 240, dwell: true, chapter: 'work' },
  { id: 'beyond', len: 300 },
  { id: 'approach', len: 360 },
  { id: 'about', len: 220, dwell: true, chapter: 'about' },
  { id: 'toEarth', len: 220 },
  { id: 'earth', len: 260, dwell: true, chapter: 'earth' },
  // the reach: open sky on a wide arc round the installation, turning from the planet into deep space
  { id: 'toTrusted', len: 240 },
  { id: 'trusted', len: 220, dwell: true, chapter: 'trusted' },
  { id: 'toReviews', len: 200 },
  { id: 'reviews', len: 240, dwell: true, chapter: 'reviews' },
  { id: 'toEducation', len: 200 },
  { id: 'education', len: 240, dwell: true, chapter: 'education' },
  { id: 'toChannel', len: 200 },
  { id: 'channel', len: 200, dwell: true, chapter: 'channel' },
  { id: 'toLab', len: 320 },
  { id: 'lab', len: 230, dwell: true, chapter: 'lab' },
  { id: 'toContact', len: 260 },
  { id: 'contact', len: 160, dwell: true, chapter: 'contact' },
];
export const TOTAL = SEGMENTS.reduce((s, x) => s + x.len, 0);
{
  let a = 0;
  for (const s of SEGMENTS) { s.j0 = a / TOTAL; a += s.len; s.j1 = a / TOTAL; }
}
export const SEG = Object.fromEntries(SEGMENTS.map((s) => [s.id, s]));
export const CHAPTERS = SEGMENTS.filter((s) => s.chapter);

/** where j falls: the segment, its index, and the progress u (0..1) through it */
export function locate(j) {
  j = Math.max(0, Math.min(1, j));
  for (let i = 0; i < SEGMENTS.length; i++) { const s = SEGMENTS[i]; if (j <= s.j1 || i === SEGMENTS.length - 1) return { seg: s, i, u: (j - s.j0) / (s.j1 - s.j0) }; }
}
/** progress through a span of segments [from, to], clamped 0..1 */
export function span(j, from, to = from) { const a = SEG[from].j0, b = SEG[to].j1; return Math.max(0, Math.min(1, (j - a) / (b - a))); }
export const smoother = (k) => k * k * k * (k * (k * 6 - 15) + 10);
export const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** a flight: slow out of a place, steady through the middle, slow into the next */
export const flight = (u) => { const t = Math.max(0, Math.min(1, u)); return t + (smoother(t) - t) * .75; };
