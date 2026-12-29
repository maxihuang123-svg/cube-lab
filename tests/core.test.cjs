const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../cube-core.js');
function tagged() {
  const c = C.createCube();
  c.forEach((s, i) => (s.color = String(i)));
  return c;
}
test('all six quarter turns preserve sticker identities and have the correct inverse', () => {
  for (const f of Object.keys(C.FACES)) {
    const cube = tagged(),
      start = C.serialize(cube);
    C.applyMove(cube, f);
    assert.notEqual(C.serialize(cube), start);
    assert.equal(new Set(cube.map((s) => s.color)).size, 54);
    assert.equal(new Set(cube.map((s) => s.p.join(',') + '|' + s.n.join(','))).size, 54);
    C.applyMove(cube, f + "'");
    assert.equal(C.serialize(cube), start);
    for (let i = 0; i < 4; i++) C.applyMove(cube, f);
    assert.equal(C.serialize(cube), start);
    C.applyMove(cube, f + '2');
    C.applyMove(cube, f + '2');
    assert.equal(C.serialize(cube), start);
  }
});
test('R lifts the front right column up onto the top right column', () => {
  const cube = tagged(),
    front = C.getFace(cube, 'F');
  C.applyMove(cube, 'R');
  assert.deepEqual(
    [2, 5, 8].map((i) => C.getFace(cube, 'U')[i]),
    [2, 5, 8].map((i) => front[i]),
  );
});
test('U prime moves the front top row onto the right top row', () => {
  const cube = tagged(),
    front = C.getFace(cube, 'F');
  C.applyMove(cube, "U'");
  assert.deepEqual(C.getFace(cube, 'R').slice(0, 3), front.slice(0, 3));
});
test('face rotation is clockwise as viewed directly at that face', () => {
  for (const face of Object.keys(C.FACES)) {
    const cube = tagged(),
      before = C.getFace(cube, face);
    C.applyMove(cube, face);
    assert.deepEqual(C.getFace(cube, face), [
      before[6],
      before[3],
      before[0],
      before[7],
      before[4],
      before[1],
      before[8],
      before[5],
      before[2],
    ]);
  }
});
test('algorithm parsing normalizes prime marks and rejects unsupported input', () => {
  assert.deepEqual(C.parseAlgorithm('U′ R U2 R’'), ["U'", 'R', 'U2', "R'"]);
  assert.deepEqual(C.parseAlgorithm("rur'u'"), ['R', 'U', "R'", "U'"]);
  for (const s of ['R3', 'hello', '(R U)', "R2'", 'x']) assert.throws(() => C.parseAlgorithm(s));
});
test('example and its algorithm reverse exactly without inventing unknown stickers', () => {
  const cube = C.example();
  C.getSticker(cube, 'B', 1).color = 'X';
  const start = C.serialize(cube),
    unknown = cube.filter((s) => s.color === 'X').length;
  const moves = C.parseAlgorithm("U' R U2 R'");
  moves.forEach((t) => C.applyMove(cube, t));
  assert.equal(cube.filter((s) => s.color === 'X').length, unknown);
  [...moves].reverse().forEach((t) => C.applyMove(cube, C.inverse(t)));
  assert.equal(C.serialize(cube), start);
});
test('projective face sampling interpolates corners and the center', () => {
  const quad = [
    [10, 20],
    [110, 20],
    [110, 120],
    [10, 120],
  ];
  assert.deepEqual(C.quadPoint(quad, 0, 0), quad[0]);
  assert.deepEqual(C.quadPoint(quad, 1, 1), quad[2]);
  assert.deepEqual(C.quadPoint(quad, 0.5, 0.5), [60, 70]);
  const tilted = [
    [70, 20],
    [130, 45],
    [75, 80],
    [10, 50],
  ];
  for (const [i, u, v] of [
    [0, 0, 0],
    [1, 1, 0],
    [2, 1, 1],
    [3, 0, 1],
  ])
    C.quadPoint(tilted, u, v).forEach((n, j) => assert.ok(Math.abs(n - tilted[i][j]) < 1e-8));
});
test('color reader distinguishes all cube colors and unspecified gray', () => {
  const samples = {
    R: [230, 30, 25],
    O: [250, 140, 20],
    Y: [250, 240, 20],
    G: [20, 170, 60],
    B: [25, 40, 220],
    W: [245, 245, 245],
    X: [150, 150, 150],
  };
  for (const [expected, rgb] of Object.entries(samples)) assert.equal(C.classifyRGB(...rgb), expected);
});

test('the first four moves solve the starter puzzle', () => {
  const cube = C.example(),
    goal = C.serialize(C.createCube(true));
  for (const token of C.parseAlgorithm("U' R U2 R'")) {
    assert.notEqual(C.serialize(cube), goal);
    C.applyMove(cube, token);
  }
  assert.equal(C.serialize(cube), goal);
});
