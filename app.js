/* Local, dependency-free cube workbench. */
(() => {
  'use strict';
  const C = window.CubeCore;
  const $ = (id) => document.getElementById(id);
  const display = (token) => token.replace("'", '′');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let cube = C.example(),
    baseline = C.clone(cube),
    history = [];
  let algorithm = C.parseAlgorithm($('algorithm').value),
    cursor = 0;
  let algorithmBase = C.clone(cube),
    algorithmHistory = [],
    busy = false,
    playing = false,
    playVersion = 0;
  let yaw = 0.6,
    pitch = 0.46,
    showLabels = true,
    highlight = null;
  const svg = $('cube-svg');
  const announce = (message) => {
    $('status').textContent = message;
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function camera() {
    return {
      right: [Math.cos(yaw), 0, -Math.sin(yaw)],
      up: [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)],
      eye: [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)],
    };
  }
  function renderCube(animation = null) {
    const cam = camera(),
      scale = 70;
    const project = (p) => [330 + C.dot(p, cam.right) * scale, 215 - C.dot(p, cam.up) * scale];
    const shapes = [];
    const transform = (p, cubie) =>
      animation && cubie[animation.axis] === animation.layer
        ? C.rotate(p, animation.axis, animation.angle)
        : p;
    const addQuad = (vertices, normal, center, color, layer, sticker) => {
      if (C.dot(normal, cam.eye) < 0.00001) return;
      const projected = vertices.map(project);
      shapes.push({
        depth: C.dot(center, cam.eye),
        points: projected.map((p) => p.map((v) => v.toFixed(2)).join(',')).join(' '),
        color,
        layer,
        sticker,
      });
    };
    // All six black faces of each cubie keep the moving layer visibly solid.
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++) {
          if (!x && !y && !z) continue;
          const pos = [x, y, z];
          for (const f of Object.values(C.FACES)) {
            const center = C.add(pos, C.mul(f.normal, 0.49));
            const vertices = [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].map(([u, v]) =>
              transform(C.add(center, C.add(C.mul(f.right, u * 0.49), C.mul(f.down, v * 0.49))), pos),
            );
            addQuad(
              vertices,
              transform(f.normal, pos),
              transform(center, pos),
              '#26302b',
              false,
              false,
            );
          }
        }
    for (const s of cube) {
      const f = Object.values(C.FACES).find((f) => C.dot(f.normal, s.n) === 1);
      const center = C.add(s.p, C.mul(s.n, 0.497));
      const vertices = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([u, v]) =>
        transform(C.add(center, C.add(C.mul(f.right, u * 0.441), C.mul(f.down, v * 0.441))), s.p),
      );
      const h = highlight && C.moveInfo(highlight);
      addQuad(
        vertices,
        transform(s.n, s.p),
        transform(center, s.p),
        C.COLORS[s.color].hex,
        h && s.p[h.axis] === h.layer,
        true,
      );
    }
    shapes.sort((a, b) => a.depth - b.depth);
    let markup = '<ellipse cx="330" cy="375" rx="138" ry="17" fill="#eaf0e7"/>';
    markup += shapes
      .map(
        (q) =>
          `<polygon points="${q.points}" fill="${q.color}"${q.layer ? ' stroke="#416946" stroke-width="2.2"' : ''} stroke-linejoin="round"/>`,
      )
      .join('');
    if (showLabels)
      for (const [name, f] of Object.entries(C.FACES)) {
        if (C.dot(f.normal, cam.eye) < 0.03) continue;
        const p = project(C.mul(f.normal, 2.15));
        markup += `<g><rect x="${p[0] - 12}" y="${p[1] - 12}" width="24" height="24" rx="6" fill="#f0f4ed"/><text x="${p[0]}" y="${p[1] + 4}" text-anchor="middle" fill="#415d47" font-size="12" font-weight="650" font-family="Segoe UI,system-ui,sans-serif">${name}</text></g>`;
      }
    svg.innerHTML = markup;
  }
  function setView(view) {
    const values = {
      '3d': [0.6, 0.46],
      U: [0, Math.PI / 2],
      F: [0, 0],
      R: [Math.PI / 2, 0],
      B: [Math.PI, 0],
    };
    [yaw, pitch] = values[view];
    document.querySelectorAll('[data-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === view);
      b.setAttribute('aria-pressed', String(b.dataset.view === view));
    });
    renderCube();
  }
  document.querySelectorAll('[data-view]').forEach((b) =>
    b.addEventListener('click', () => {
      if (!busy) setView(b.dataset.view);
    }),
  );
  $('show-labels').addEventListener('change', (e) => {
    showLabels = e.target.checked;
    renderCube();
  });
  let drag = null;
  $('cube-stage').addEventListener('pointerdown', (e) => {
    if (busy || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, yaw, pitch };
    e.currentTarget.setPointerCapture(e.pointerId);
  });
  $('cube-stage').addEventListener('pointermove', (e) => {
    if (!drag || busy) return;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.009;
    pitch = Math.max(-1.5, Math.min(1.5, drag.pitch + (e.clientY - drag.y) * 0.009));
    document.querySelectorAll('[data-view]').forEach((b) => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    renderCube();
  });
  const endDrag = () => {
    drag = null;
  };
  $('cube-stage').addEventListener('pointerup', endDrag);
  $('cube-stage').addEventListener('pointercancel', endDrag);
  $('cube-stage').addEventListener('keydown', (e) => {
    if (busy || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    yaw += e.key === 'ArrowRight' ? 0.15 : e.key === 'ArrowLeft' ? -0.15 : 0;
    pitch = Math.max(
      -1.5,
      Math.min(1.5, pitch + (e.key === 'ArrowDown' ? 0.15 : e.key === 'ArrowUp' ? -0.15 : 0)),
    );
    renderCube();
  });

  for (const face of ['U', 'R', 'F', 'D', 'L', 'B']) {
    const column = document.createElement('div');
    column.className = 'move-column';
    column.innerHTML = `<span>${C.FACES[face].name}</span>`;
    for (const suffix of ['', "'", '2']) {
      const token = face + suffix,
        b = document.createElement('button');
      b.className = 'move-button' + (suffix ? ' prime' : '');
      b.textContent = display(token);
      b.dataset.move = token;
      b.setAttribute(
        'aria-label',
        `${C.FACES[face].name}: ${suffix === '2' ? 'half turn' : suffix === "'" ? 'counterclockwise quarter turn' : 'clockwise quarter turn'}`,
      );
      b.addEventListener('click', async () => {
        if (busy || playing) return;
        await performMove(token, 'manual');
        anchorAlgorithm();
        refresh();
      });
      b.addEventListener('pointerenter', () => {
        if (!busy) {
          highlight = token;
          renderCube();
        }
      });
      b.addEventListener('pointerleave', () => {
        if (!busy) {
          highlight = null;
          renderCube();
        }
      });
      b.addEventListener('focus', () => {
        if (!busy) {
          highlight = token;
          renderCube();
        }
      });
      b.addEventListener('blur', () => {
        if (!busy) {
          highlight = null;
          renderCube();
        }
      });
      column.append(b);
    }
    $('move-buttons').append(column);
  }
  function anchorAlgorithm() {
    algorithmBase = C.clone(cube);
    algorithmHistory = history.slice();
    cursor = 0;
  }
  function stopPlayback() {
    playing = false;
    playVersion++;
  }
  function lockControls() {
    document
      .querySelectorAll(
        '[data-move],[data-view],.upload-trigger,#reset-cube,#load-example,#load-solved,#load-algorithm,#algorithm,#restart-lesson,.sticker,.sequence button',
      )
      .forEach((el) => {
        el.disabled = busy || playing;
      });
    $('undo').disabled = busy || playing || !history.length;
    $('previous').disabled = busy || playing || !cursor;
    $('next-step').disabled = busy || playing || !algorithm.length;
    $('play').disabled = !algorithm.length;
  }
  async function performMove(token, kind) {
    if (busy) return;
    busy = true;
    highlight = null;
    lockControls();
    const before = C.clone(cube),
      m = C.moveInfo(token),
      duration = reduceMotion.matches ? 0 : Number($('speed').value) * (m.amount === 2 ? 1.4 : 1);
    $('stage-caption').textContent = `${display(token)} · ${m.name.toLowerCase()} layer`;
    if (duration)
      await new Promise((resolve) => {
        let start = null;
        function frame(time) {
          if (start === null) start = time;
          const t = Math.min((time - start) / duration, 1);
          const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          renderCube({ ...m, angle: m.angle * ease });
          if (t < 1) requestAnimationFrame(frame);
          else resolve();
        }
        requestAnimationFrame(frame);
      });
    C.applyMove(cube, token);
    history.push({ token, before, kind, cursorBefore: cursor });
    if (kind === 'lesson') cursor++;
    busy = false;
    renderCube();
    refresh();
    announce(`${display(token)} complete. ${history.length} moves made.`);
    $('stage-caption').textContent = 'Drag to look around';
  }
  function refreshHistory() {
    $('history').innerHTML = history.length
      ? history
          .slice(-40)
          .map((e) => `<span class="history-token">${display(e.token)}</span>`)
          .join('')
      : '<span class="muted">Your moves will appear here</span>';
    $('move-count').textContent = `${history.length} ${history.length === 1 ? 'move' : 'moves'}`;
    $('history').scrollLeft = $('history').scrollWidth;
  }
  function drawDirection(token) {
    const m = C.moveInfo(token),
      face = C.getFace(cube, m.face),
      ccw = m.amount < 0,
      half = m.amount === 2;
    let out =
      '<defs><marker id="arrowhead" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto"><path d="M0 0 6 3 0 6Z" fill="#315c44"/></marker></defs>';
    face.forEach((color, i) => {
      out += `<rect x="${49 + (i % 3) * 21}" y="${40 + Math.floor(i / 3) * 21}" width="18" height="18" rx="2" fill="${C.COLORS[color].hex}" stroke="#294131" stroke-width=".6"/>`;
    });
    // Face-on: positive SVG arc sweep is clockwise.
    const path = half
      ? 'M80 23 A48 48 0 0 1 80 119'
      : ccw
        ? 'M124 71 A45 45 0 0 0 80 26'
        : 'M80 26 A45 45 0 0 1 125 71';
    out += `<path d="${path}" fill="none" stroke="#315c44" stroke-width="3" stroke-linecap="round" marker-end="url(#arrowhead)"/>`;
    out += `<text x="80" y="77" text-anchor="middle" fill="${['B', 'R', 'G'].includes(face[4]) ? '#fff' : '#203424'}" font-size="12" font-weight="700" font-family="Segoe UI,system-ui">${m.face}</text>`;
    $('direction-svg').innerHTML = out;
    $('direction-svg').setAttribute(
      'aria-label',
      `${half ? 'Half turn' : ccw ? 'Counterclockwise quarter turn' : 'Clockwise quarter turn'}, looking straight at the ${m.name.toLowerCase()} face`,
    );
  }
  function refreshLesson() {
    $('sequence').innerHTML = '';
    algorithm.forEach((t, i) => {
      const b = document.createElement('button');
      b.textContent = display(t);
      b.className = i < cursor ? 'done' : i === cursor ? 'current' : '';
      b.setAttribute('aria-label', `Step ${i + 1}: ${display(t)}. Show the cube before this move.`);
      if (i === cursor) b.setAttribute('aria-current', 'step');
      b.addEventListener('click', () => seek(i));
      $('sequence').append(b);
    });
    const done = cursor >= algorithm.length,
      token = algorithm[done ? Math.max(0, algorithm.length - 1) : cursor];
    $('step-counter').textContent = done
      ? 'All moves complete'
      : `Ready for step ${cursor + 1} of ${algorithm.length}`;
    $('next-step').innerHTML = done
      ? 'Replay steps<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/></svg>'
      : `Do ${display(token)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>`;
    $('play').innerHTML = playing
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 10 7-10 7Z"/></svg>';
    $('play').setAttribute(
      'aria-label',
      playing ? 'Pause algorithm playback' : 'Play all algorithm steps',
    );
    if (token) {
      const m = C.moveInfo(token),
        half = m.amount === 2,
        ccw = m.amount < 0;
      $('step-token').textContent = display(token);
      $('step-angle').textContent = half ? '180°' : '90°';
      const solved =
        Object.keys(C.FACES).every((face) => new Set(C.getFace(cube, face)).size === 1) &&
        cube.every((s) => s.color !== 'X') &&
        new Set(cube.map((s) => s.color)).size === 6;
      $('step-title').textContent = done
        ? solved
          ? 'Solved!'
          : 'Sequence complete.'
        : `${m.name}, ${half ? 'half turn' : ccw ? 'counterclockwise' : 'clockwise'}`;
      $('step-description').textContent = done
        ? 'Look around the cube, go back a step, or try a move of your own.'
        : `Look ${m.face === 'U' ? 'down at' : m.face === 'D' ? 'up at' : 'straight at'} the ${m.name.toLowerCase()} face. Turn just that layer ${half ? 'half a turn. Either direction gives the same result.' : `a quarter turn ${ccw ? 'counterclockwise' : 'clockwise'}.`}`;
      $('direction-note').innerHTML =
        `Direction shown looking straight at the <strong>${m.name.toLowerCase()} face</strong>.`;
      drawDirection(token);
    }
    lockControls();
  }
  function refresh() {
    refreshHistory();
    refreshLesson();
    refreshNet();
  }
  function seek(target) {
    if (busy || playing) return;
    cube = C.clone(algorithmBase);
    history = algorithmHistory.slice();
    cursor = 0;
    for (let i = 0; i < target; i++) {
      const before = C.clone(cube);
      C.applyMove(cube, algorithm[i]);
      history.push({ token: algorithm[i], before, kind: 'lesson', cursorBefore: i });
      cursor++;
    }
    renderCube();
    refresh();
    announce(`Showing the cube after ${target} algorithm steps.`);
  }
  $('next-step').addEventListener('click', async () => {
    if (busy || playing) return;
    if (cursor === algorithm.length) seek(0);
    else await performMove(algorithm[cursor], 'lesson');
  });
  $('previous').addEventListener('click', () => seek(cursor - 1));
  $('restart-lesson').addEventListener('click', () => seek(0));
  $('play').addEventListener('click', async () => {
    if (playing) {
      stopPlayback();
      refreshLesson();
      return;
    }
    if (busy || !algorithm.length) return;
    if (cursor === algorithm.length) seek(0);
    playing = true;
    const version = ++playVersion;
    refreshLesson();
    while (playing && version === playVersion && cursor < algorithm.length) {
      await performMove(algorithm[cursor], 'lesson');
      if (playing && version === playVersion && cursor < algorithm.length)
        await wait(reduceMotion.matches ? 250 : 600);
    }
    if (version === playVersion) {
      playing = false;
      refreshLesson();
    }
  });
  function loadAlgorithm() {
    if (busy || playing) return;
    try {
      const next = C.parseAlgorithm($('algorithm').value);
      if (!next.length) throw new Error('Enter at least one move to explore.');
      algorithm = next;
      anchorAlgorithm();
      $('algorithm-error').hidden = true;
      $('algorithm').removeAttribute('aria-invalid');
      refreshLesson();
      announce(`Loaded ${next.length} moves. Start with ${display(next[0])}.`);
    } catch (error) {
      $('algorithm-error').textContent = error.message;
      $('algorithm-error').hidden = false;
      $('algorithm').setAttribute('aria-invalid', 'true');
      $('algorithm').focus();
    }
  }
  $('load-algorithm').addEventListener('click', loadAlgorithm);
  $('algorithm').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadAlgorithm();
  });
  $('undo').addEventListener('click', () => {
    if (busy || playing || !history.length) return;
    const entry = history.pop();
    cube = C.clone(entry.before);
    if (entry.kind === 'lesson' && history.length >= algorithmHistory.length && cursor > 0)
      cursor = entry.cursorBefore;
    else anchorAlgorithm();
    renderCube();
    refresh();
    announce(`Undid ${display(entry.token)}.`);
  });
  $('reset-cube').addEventListener('click', () => {
    if (busy || playing) return;
    cube = C.clone(baseline);
    history = [];
    anchorAlgorithm();
    renderCube();
    refresh();
    announce('Returned to the starting formation.');
  });
  function loadState(state, label) {
    if (referenceURL && referenceURL !== importURL) URL.revokeObjectURL(referenceURL);
    referenceURL = null;
    $('reference-image').removeAttribute('src');
    $('reference-image').closest('figure').hidden = true;
    stopPlayback();
    cube = C.clone(state);
    baseline = C.clone(state);
    history = [];
    anchorAlgorithm();
    $('source-name').textContent = label;
    highlight = null;
    renderCube();
    refresh();
  }
  $('load-example').addEventListener('click', () => {
    if (busy || playing) return;
    $('algorithm').value = "U' R U2 R'";
    loadAlgorithm();
    loadState(C.example(), 'Four moves from solved');
    setView('3d');
  });
  $('load-solved').addEventListener('click', () => {
    if (busy || playing) return;
    loadState(C.createCube(true), 'Solved cube');
    announce('Started with a solved cube.');
  });

  let paint = 'Y';
  for (const [color, info] of Object.entries(C.COLORS)) {
    const b = document.createElement('button');
    b.className = 'swatch';
    b.style.background = info.hex;
    b.setAttribute('aria-label', `Paint ${info.name.toLowerCase()}`);
    b.setAttribute('aria-pressed', String(paint === color));
    b.innerHTML = `<span style="color:${['B', 'R', 'G'].includes(color) ? '#fff' : '#202b25'}">${color === 'X' ? '?' : color}</span>`;
    b.addEventListener('click', () => {
      paint = color;
      document
        .querySelectorAll('.swatch')
        .forEach((el) => el.setAttribute('aria-pressed', String(el === b)));
      refreshNet();
    });
    $('palette').append(b);
  }
  for (const face of ['U', 'L', 'F', 'R', 'B', 'D']) {
    const grid = document.createElement('div');
    grid.className = 'net-face';
    grid.dataset.face = face;
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', C.FACES[face].name + ' face');
    grid.innerHTML = `<span class="face-name" title="${C.FACES[face].name}">${face}</span>`;
    for (let i = 0; i < 9; i++) {
      const b = document.createElement('button');
      b.className = 'sticker';
      b.dataset.face = face;
      b.dataset.index = i;
      b.addEventListener('click', () => {
        if (busy || playing) return;
        C.getSticker(cube, face, i).color = paint;
        baseline = C.clone(cube);
        history = [];
        anchorAlgorithm();
        $('source-name').textContent = 'Custom formation';
        renderCube();
        refresh();
        announce(
          `${C.FACES[face].name} row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${C.COLORS[paint].name}.`,
        );
      });
      grid.append(b);
    }
    $('cube-net').append(grid);
  }
  function refreshNet() {
    document.querySelectorAll('.sticker').forEach((b) => {
      const color = C.getSticker(cube, b.dataset.face, Number(b.dataset.index)).color;
      b.dataset.color = color;
      b.style.background = C.COLORS[color].hex;
      b.textContent = color === 'X' ? '?' : '';
      b.setAttribute(
        'aria-label',
        `${C.FACES[b.dataset.face].name} row ${Math.floor(b.dataset.index / 3) + 1}, column ${(b.dataset.index % 3) + 1}: ${C.COLORS[color].name}. Paint ${C.COLORS[paint].name.toLowerCase()}.`,
      );
      b.disabled = busy || playing;
    });
    const unknown = cube.filter((s) => s.color === 'X').length;
    $('unknown-note').textContent = unknown
      ? `${unknown} gray stickers are unknown or unspecified. Hidden faces cannot be read from one picture.`
      : 'All 54 stickers have colors. You can still change any of them below.';
  }
  // Keyboard turns are active only while the cube stage has focus; text entry stays native.
  $('cube-stage').addEventListener('keydown', async (e) => {
    if (
      busy ||
      playing ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      !/[urfdlb]/i.test(e.key) ||
      e.key.length !== 1
    )
      return;
    e.preventDefault();
    await performMove(e.key.toUpperCase() + (e.shiftKey ? "'" : ''), 'manual');
    anchorAlgorithm();
    refresh();
  });

  // Picture reader: adjustable face quads, center-patch sampling, no remote service.
  const canvas = $('import-canvas'),
    ctx = canvas.getContext('2d', { willReadFrequently: true });
  canvas.width = 700;
  canvas.height = 520;
  let importImage = null,
    importURL = null,
    referenceURL = null,
    importFileName = '',
    imageRect = null,
    points = [],
    sampled = {},
    selectedCorner = 0,
    dragCorner = null;
  const overlay = $('import-overlay');
  const threeNames = [
    '1 · back top',
    '2 · upper right',
    '3 · front top junction',
    '4 · upper left',
    '5 · lower left',
    '6 · front bottom junction',
    '7 · lower right',
  ];
  const singleNames = ['1 · upper left', '2 · upper right', '3 · lower right', '4 · lower left'];
  const singleMode = () => $('import-layout').value === 'single';
  const pointSets = () =>
    singleMode()
      ? { [$('single-face').value]: [0, 1, 2, 3] }
      : { U: [0, 1, 2, 3], F: [3, 2, 5, 4], R: [2, 1, 6, 5] };
  function importError(message) {
    $('import-error').textContent = message;
    $('import-error').hidden = !message;
  }
  function resetOutline() {
    if (!imageRect) return;
    const { x, y, w, h } = imageRect;
    if (singleMode())
      points = [
        [x + w * 0.15, y + h * 0.12],
        [x + w * 0.85, y + h * 0.12],
        [x + w * 0.85, y + h * 0.88],
        [x + w * 0.15, y + h * 0.88],
      ];
    else
      points = [
        [x + w * 0.5, y + h * 0.1],
        [x + w * 0.87, y + h * 0.23],
        [x + w * 0.5, y + h * 0.44],
        [x + w * 0.13, y + h * 0.23],
        [x + w * 0.13, y + h * 0.76],
        [x + w * 0.5, y + h * 0.94],
        [x + w * 0.87, y + h * 0.76],
      ];
    selectedCorner = 0;
    rebuildCornerSelect();
    sampleFaces();
  }
  function rebuildCornerSelect() {
    $('corner-select').innerHTML = (singleMode() ? singleNames : threeNames)
      .map((name, i) => `<option value="${i}">${name}</option>`)
      .join('');
    $('corner-select').value = String(selectedCorner);
  }
  function drawOverlay() {
    const tints = {
      U: '#c19718',
      F: '#2864df',
      R: '#d74635',
      L: '#ca711b',
      B: '#258a56',
      D: '#707b72',
    };
    let out = '';
    for (const [face, indices] of Object.entries(pointSets())) {
      const quad = indices.map((i) => points[i]),
        color = tints[face];
      out += `<polygon points="${quad.map((p) => p.join(',')).join(' ')}" fill="${color}" fill-opacity=".07" stroke="${color}" stroke-width="2.5"/>`;
      for (let i = 1; i < 3; i++) {
        const a = C.quadPoint(quad, i / 3, 0),
          b = C.quadPoint(quad, i / 3, 1),
          c = C.quadPoint(quad, 0, i / 3),
          d = C.quadPoint(quad, 1, i / 3);
        out += `<path d="M${a.join(' ')}L${b.join(' ')}M${c.join(' ')}L${d.join(' ')}" stroke="${color}" stroke-width="1" fill="none"/>`;
      }
      for (let i = 0; i < 9; i++) {
        const p = C.quadPoint(quad, ((i % 3) + 0.5) / 3, (Math.floor(i / 3) + 0.5) / 3);
        out += `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#fff" stroke="${color}" stroke-width="1"/>`;
      }
      const middle = C.quadPoint(quad, 0.5, 0.5);
      out += `<text x="${middle[0]}" y="${middle[1] - 12}" text-anchor="middle" fill="#fff" stroke="#24332b" stroke-width="3" paint-order="stroke" font-size="16" font-weight="700">${face}</text>`;
    }
    points.forEach((p, i) => {
      out += `<g data-corner="${i}" style="cursor:grab"><circle cx="${p[0]}" cy="${p[1]}" r="${i === selectedCorner ? 13 : 11}" fill="${i === selectedCorner ? '#315c44' : '#fff'}" stroke="#315c44" stroke-width="2"/><text x="${p[0]}" y="${p[1] + 4}" text-anchor="middle" fill="${i === selectedCorner ? '#fff' : '#315c44'}" font-size="12" font-weight="700" pointer-events="none">${i + 1}</text></g>`;
    });
    overlay.innerHTML = out;
  }
  function validQuad(q) {
    const cross = q.map((p, i) => {
      const b = q[(i + 1) % 4],
        c = q[(i + 2) % 4];
      return (b[0] - p[0]) * (c[1] - b[1]) - (b[1] - p[1]) * (c[0] - b[0]);
    });
    return cross.every((v) => v > 25) || cross.every((v) => v < -25);
  }
  function sampleFaces() {
    if (!points.length) return;
    sampled = {};
    let valid = true;
    for (const [face, indices] of Object.entries(pointSets())) {
      const q = indices.map((i) => points[i]);
      if (!validQuad(q)) {
        valid = false;
        continue;
      }
      sampled[face] = Array.from({ length: 9 }, (_, i) => {
        const channels = [[], [], []];
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const p = C.quadPoint(
              q,
              ((i % 3) + 0.5 + dx * 0.12) / 3,
              (Math.floor(i / 3) + 0.5 + dy * 0.12) / 3,
            );
            const pixel = ctx.getImageData(
              Math.max(0, Math.min(699, Math.round(p[0]))),
              Math.max(0, Math.min(519, Math.round(p[1]))),
              1,
              1,
            ).data;
            channels.forEach((c, j) => c.push(pixel[j]));
          }
        return C.classifyRGB(...channels.map((c) => c.sort((a, b) => a - b)[4]));
      });
    }
    $('sample-preview').innerHTML = Object.entries(sampled)
      .map(
        ([face, colors]) =>
          `<div class="sample-group"><span class="sample-grid" role="img" aria-label="${C.FACES[face].name} colors: ${colors.map((c) => C.COLORS[c].name).join(', ')}">${colors.map((c) => `<span style="background:${C.COLORS[c].hex}"></span>`).join('')}</span><span>${C.FACES[face].name} (${face})</span></div>`,
      )
      .join('');
    $('apply-import').disabled = !valid;
    importError(
      valid
        ? ''
        : 'Place each face’s four corners in a rectangle or diamond without crossing the edges.',
    );
    drawOverlay();
  }
  function drawImportImage() {
    ctx.fillStyle = '#f2f3f0';
    ctx.fillRect(0, 0, 700, 520);
    const scale = Math.min(644 / importImage.naturalWidth, 464 / importImage.naturalHeight);
    const w = importImage.naturalWidth * scale,
      h = importImage.naturalHeight * scale;
    imageRect = { x: (700 - w) / 2, y: (520 - h) / 2, w, h };
    ctx.drawImage(importImage, imageRect.x, imageRect.y, w, h);
    resetOutline();
  }
  async function openImage(file) {
    if (busy || playing) return;
    if (!file || !['image/png', 'image/jpeg', 'image/webp', 'image/bmp'].includes(file.type)) {
      announce('Choose a PNG, JPEG, WebP or BMP picture.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      announce('Choose a picture smaller than 25 MB.');
      alert('Choose a picture smaller than 25 MB.');
      return;
    }
    const url = URL.createObjectURL(file),
      image = new Image();
    image.onload = () => {
      if (importURL && importURL !== referenceURL) URL.revokeObjectURL(importURL);
      importURL = url;
      importImage = image;
      importFileName = file.name;
      $('import-layout').value = 'three';
      $('single-face-option').hidden = true;
      $('keep-other').checked = false;
      $('import-orientation').textContent =
        'The top is U. The left visible side is F. The right visible side is R.';
      drawImportImage();
      $('import-dialog').showModal();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      announce('This picture could not be opened. Try a PNG, JPG, or WebP image.');
      alert('This picture could not be opened. Try a PNG, JPG, or WebP image.');
    };
    image.src = url;
  }
  document.querySelectorAll('.upload-trigger').forEach((b) =>
    b.addEventListener('click', () => {
      if (!busy && !playing) $('file-input').click();
    }),
  );
  $('file-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) openImage(file);
    e.target.value = '';
  });
  document.addEventListener('paste', (e) => {
    if ($('import-dialog').open || busy || playing) return;
    const item = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith('image/'));
    if (item) {
      e.preventDefault();
      openImage(item.getAsFile());
    }
  });
  const closeImport = () => $('import-dialog').close();
  $('close-import').addEventListener('click', closeImport);
  $('import-dialog').addEventListener('click', (e) => {
    if (e.target === $('import-dialog')) {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        closeImport();
    }
  });
  $('import-layout').addEventListener('change', () => {
    $('single-face-option').hidden = !singleMode();
    $('import-orientation').textContent = singleMode()
      ? 'Align the four corners with the outer edges of one face. Keep the top of that face at the top of the picture.'
      : 'The top is U. The left visible side is F. The right visible side is R.';
    resetOutline();
  });
  $('single-face').addEventListener('change', sampleFaces);
  $('reset-outline').addEventListener('click', resetOutline);
  $('corner-select').addEventListener('change', (e) => {
    selectedCorner = Number(e.target.value);
    drawOverlay();
  });
  function pointerPosition(e) {
    const r = overlay.getBoundingClientRect();
    return [((e.clientX - r.left) * 700) / r.width, ((e.clientY - r.top) * 520) / r.height];
  }
  overlay.addEventListener('pointerdown', (e) => {
    const p = pointerPosition(e);
    let nearest = -1,
      min = 30;
    points.forEach((q, i) => {
      const distance = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (distance < min) {
        min = distance;
        nearest = i;
      }
    });
    if (nearest < 0) return;
    selectedCorner = nearest;
    dragCorner = nearest;
    $('corner-select').value = String(nearest);
    overlay.setPointerCapture(e.pointerId);
    drawOverlay();
    e.preventDefault();
  });
  overlay.addEventListener('pointermove', (e) => {
    if (dragCorner === null) return;
    const p = pointerPosition(e);
    points[dragCorner] = [Math.max(0, Math.min(700, p[0])), Math.max(0, Math.min(520, p[1]))];
    sampleFaces();
  });
  overlay.addEventListener('pointerup', () => {
    dragCorner = null;
  });
  overlay.addEventListener('pointercancel', () => {
    dragCorner = null;
  });
  document.querySelectorAll('[data-nudge]').forEach((b) =>
    b.addEventListener('click', (e) => {
      const d = b.dataset.nudge.split(',').map(Number),
        step = e.shiftKey ? 10 : 2;
      points[selectedCorner] = points[selectedCorner].map((v, i) =>
        Math.max(0, Math.min(i ? 520 : 700, v + d[i] * step)),
      );
      sampleFaces();
    }),
  );
  $('apply-import').addEventListener('click', () => {
    if (!Object.keys(sampled).length) return;
    const state = $('keep-other').checked ? C.clone(cube) : C.createCube();
    for (const [face, colors] of Object.entries(sampled)) C.setFace(state, face, colors);
    loadState(state, 'From your picture');
    if (referenceURL && referenceURL !== importURL) URL.revokeObjectURL(referenceURL);
    referenceURL = importURL;
    $('reference-image').closest('figure').hidden = false;
    $('reference-image').src = referenceURL;
    $('reference-image').alt = 'Uploaded cube reference';
    $('reference-caption').textContent = importFileName;
    $('import-dialog').close();
    setView('3d');
    announce('Picture colors copied. Review the stickers below; you can correct any color.');
  });
  // Read-only access for meaningful model/UI verification and future local integrations.
  window.cubeLab = {
    getState: () => C.clone(cube),
    getHistory: () => history.map((h) => h.token),
    getCursor: () => cursor,
    isBusy: () => busy,
  };
  renderCube();
  refresh();
})();
