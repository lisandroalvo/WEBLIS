// Icosphere whose vertices are appended level by level: the first 10·4^k+2 vertices of any
// finer sphere are exactly level k. One set of baked radii therefore serves every level of detail.
export const vertsAt = (k) => 10 * Math.pow(4, k) + 2;

export function icosphere(level) {
  const t = (1 + Math.sqrt(5)) / 2;
  const P = [];
  const push = (x, y, z) => { const l = Math.hypot(x, y, z); P.push(x / l, y / l, z / l); return P.length / 3 - 1; };
  [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].forEach((v) => push(...v));
  let F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
    3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  const faces = [Uint32Array.from(F)];
  for (let l = 0; l < level; l++) {
    const cache = new Map();
    const mid = (a, b) => {
      const k = a < b ? a * 4194304 + b : b * 4194304 + a;
      let i = cache.get(k);
      if (i === undefined) { i = push(P[a * 3] + P[b * 3], P[a * 3 + 1] + P[b * 3 + 1], P[a * 3 + 2] + P[b * 3 + 2]); cache.set(k, i); }
      return i;
    };
    const N = new Uint32Array(F.length * 4);
    for (let f = 0, o = 0; f < F.length; f += 3) {
      const a = F[f], b = F[f + 1], c = F[f + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      N.set([a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca], o); o += 12;
    }
    F = N; faces.push(N);
  }
  return { P: Float32Array.from(P), faces };
}
