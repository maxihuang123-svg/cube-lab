/* Integer-coordinate sticker model. No guessed colors on unseen faces. */
(function (root) {
  'use strict';
  const FACES = {
    U: { name: 'Top', normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1], axis: 1, layer: 1 },
    R: { name: 'Right', normal: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0], axis: 0, layer: 1 },
    F: { name: 'Front', normal: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0], axis: 2, layer: 1 },
    D: { name: 'Bottom', normal: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1], axis: 1, layer: -1 },
    L: { name: 'Left', normal: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0], axis: 0, layer: -1 },
    B: { name: 'Back', normal: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0], axis: 2, layer: -1 },
  };
  const COLORS = {
    W: { name: 'White', hex: '#f7f7f0' },
    Y: { name: 'Yellow', hex: '#f6d928' },
    R: { name: 'Red', hex: '#e74435' },
    O: { name: 'Orange', hex: '#f58b30' },
    B: { name: 'Blue', hex: '#2864df' },
    G: { name: 'Green', hex: '#29a56b' },
    X: { name: 'Unknown', hex: '#a8ada9' },
  };
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const mul = (a, s) => a.map((v) => v * s);
  const dot = (a, b) => a.reduce((v, x, i) => v + x * b[i], 0);
  function rotate(p, axis, angle) {
    const q = p.slice(),
      a = (axis + 1) % 3,
      b = (axis + 2) % 3;
    q[a] = p[a] * Math.cos(angle) - p[b] * Math.sin(angle);
    q[b] = p[a] * Math.sin(angle) + p[b] * Math.cos(angle);
    return q;
  }
  function createCube(solved = false) {
    const defaults = { U: 'Y', R: 'R', F: 'B', D: 'W', L: 'O', B: 'G' };
    return Object.entries(FACES).flatMap(([face, f]) =>
      Array.from({ length: 9 }, (_, i) => ({
        id: face + i,
        p: add(f.normal, add(mul(f.right, (i % 3) - 1), mul(f.down, Math.floor(i / 3) - 1))),
        n: f.normal.slice(),
        color: solved ? defaults[face] : 'X',
      })),
    );
  }
  function getSticker(cube, face, i) {
    const f = FACES[face],
      p = add(f.normal, add(mul(f.right, (i % 3) - 1), mul(f.down, Math.floor(i / 3) - 1)));
    return cube.find((s) => dot(s.n, f.normal) === 1 && s.p.every((v, j) => v === p[j]));
  }
  function getFace(cube, face) {
    return Array.from({ length: 9 }, (_, i) => getSticker(cube, face, i).color);
  }
  function setFace(cube, face, colors) {
    colors.forEach((c, i) => {
      getSticker(cube, face, i).color = c;
    });
    return cube;
  }
  const clone = (cube) => cube.map((s) => ({ ...s, p: s.p.slice(), n: s.n.slice() }));
  function parseAlgorithm(input) {
    const normalized = input.replace(/[′’`]/g, "'").replace(/\s/g, '');
    if (!normalized) return [];
    const tokens = normalized.match(/[URFDLB](?:2|')?/gi) || [];
    if (tokens.join('').toUpperCase() !== normalized.toUpperCase())
      throw new Error("Use U, R, F, D, L, B, with ' or 2. Example: U' R U2 R'");
    if (tokens.length > 200) throw new Error('Use up to 200 moves at a time.');
    return tokens.map((t) => t.toUpperCase());
  }
  function moveInfo(token) {
    const f = FACES[token[0]],
      amount = token.endsWith('2') ? 2 : token.endsWith("'") ? -1 : 1;
    if (!f) throw new Error('Unknown face');
    return { ...f, face: token[0], amount, angle: (-Math.PI / 2) * f.layer * amount };
  }
  function applyMove(cube, token) {
    const m = moveInfo(token);
    for (const s of cube)
      if (s.p[m.axis] === m.layer) {
        s.p = rotate(s.p, m.axis, m.angle).map((v) => Math.round(v) || 0);
        s.n = rotate(s.n, m.axis, m.angle).map((v) => Math.round(v) || 0);
      }
    return cube;
  }
  const inverse = (t) => (t.endsWith('2') ? t : t.endsWith("'") ? t[0] : t + "'");
  const serialize = (cube) =>
    Object.keys(FACES)
      .map((f) => getFace(cube, f).join(''))
      .join('');
  // Start one inverse sequence away from solved, so every example is legal.
  function example() {
    const cube = createCube(true);
    for (const token of parseAlgorithm("U' R U2 R'").reverse()) applyMove(cube, inverse(token));
    return cube;
  }
  // A projective grid keeps sampling points inside the correct stickers in perspective.
  function quadPoint(quad, u, v) {
    const [p0, p1, p2, p3] = quad;
    const dx1 = p1[0] - p2[0],
      dx2 = p3[0] - p2[0],
      dx3 = p0[0] - p1[0] + p2[0] - p3[0];
    const dy1 = p1[1] - p2[1],
      dy2 = p3[1] - p2[1],
      dy3 = p0[1] - p1[1] + p2[1] - p3[1];
    const det = dx1 * dy2 - dx2 * dy1;
    const g = Math.abs(det) < 1e-9 ? 0 : (dx3 * dy2 - dx2 * dy3) / det;
    const h = Math.abs(det) < 1e-9 ? 0 : (dx1 * dy3 - dx3 * dy1) / det;
    const a = p1[0] - p0[0] + g * p1[0],
      b = p3[0] - p0[0] + h * p3[0];
    const d = p1[1] - p0[1] + g * p1[1],
      e = p3[1] - p0[1] + h * p3[1];
    return [
      (a * u + b * v + p0[0]) / (g * u + h * v + 1),
      (d * u + e * v + p0[1]) / (g * u + h * v + 1),
    ];
  }
  function classifyRGB(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      delta = max - min;
    const saturation = max ? delta / max : 0;
    if (saturation < 0.18) return max > 0.77 ? 'W' : 'X';
    if (max < 0.18) return 'X';
    let hue =
      delta === 0
        ? 0
        : max === r
          ? 60 * (((g - b) / delta) % 6)
          : max === g
            ? 60 * ((b - r) / delta + 2)
            : 60 * ((r - g) / delta + 4);
    hue = (hue + 360) % 360;
    if (hue < 14 || hue >= 340) return 'R';
    if (hue < 43) return 'O';
    if (hue < 77) return 'Y';
    if (hue < 177) return 'G';
    return 'B';
  }
  const api = {
    FACES,
    COLORS,
    add,
    mul,
    dot,
    rotate,
    createCube,
    getSticker,
    getFace,
    setFace,
    clone,
    parseAlgorithm,
    moveInfo,
    applyMove,
    inverse,
    serialize,
    example,
    quadPoint,
    classifyRGB,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CubeCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
