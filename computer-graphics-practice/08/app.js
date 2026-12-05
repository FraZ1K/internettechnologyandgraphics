'use strict';

/* =========================================================
   Canvas
   ========================================================= */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const els = {
  modelSelect: document.getElementById('model-select'),
  focal: document.getElementById('focal'),
  angleX: document.getElementById('angle-x'),
  angleY: document.getElementById('angle-y'),
  angleZ: document.getElementById('angle-z'),
  angleXVal: document.getElementById('angle-x-val'),
  angleYVal: document.getElementById('angle-y-val'),
  angleZVal: document.getElementById('angle-z-val'),
  scale: document.getElementById('scale'),
  tz: document.getElementById('tz'),
  resetBtn: document.getElementById('reset-btn'),
  toggleAnimBtn: document.getElementById('toggle-anim-btn'),
  vertexInfo: document.getElementById('vertex-info'),
  matrixOutput: document.getElementById('matrix-output')
};

/* =========================================================
   Модели
   ========================================================= */
const MODELS = {
  cube: {
    vertices: [
      { x: -1, y: -1, z: -1 }, { x:  1, y: -1, z: -1 },
      { x:  1, y:  1, z: -1 }, { x: -1, y:  1, z: -1 },
      { x: -1, y: -1, z:  1 }, { x:  1, y: -1, z:  1 },
      { x:  1, y:  1, z:  1 }, { x: -1, y:  1, z:  1 }
    ],
    edges: [
      [0,1],[1,2],[2,3],[3,0],
      [4,5],[5,6],[6,7],[7,4],
      [0,4],[1,5],[2,6],[3,7]
    ]
  },
  pyramid: {
    vertices: [
      { x:  0, y: -1, z:  0 }, // 0 — вершина
      { x: -1, y:  1, z: -1 }, // 1
      { x:  1, y:  1, z: -1 }, // 2
      { x:  1, y:  1, z:  1 }, // 3
      { x: -1, y:  1, z:  1 }  // 4
    ],
    edges: [
      [0,1],[0,2],[0,3],[0,4],
      [1,2],[2,3],[3,4],[4,1]
    ]
  },
  box: {
    vertices: [
      { x: -1.5, y: -1, z: -0.5 }, { x:  1.5, y: -1, z: -0.5 },
      { x:  1.5, y:  1, z: -0.5 }, { x: -1.5, y:  1, z: -0.5 },
      { x: -1.5, y: -1, z:  0.5 }, { x:  1.5, y: -1, z:  0.5 },
      { x:  1.5, y:  1, z:  0.5 }, { x: -1.5, y:  1, z:  0.5 }
    ],
    edges: [
      [0,1],[1,2],[2,3],[3,0],
      [4,5],[5,6],[6,7],[7,4],
      [0,4],[1,5],[2,6],[3,7]
    ]
  }
};

let model = MODELS.cube;
let playing = false;
let lastTime = null;

/* =========================================================
   Матрицы 4×4
   ========================================================= */
function translation3D(tx, ty, tz) {
  return [
    [1, 0, 0, tx],
    [0, 1, 0, ty],
    [0, 0, 1, tz],
    [0, 0, 0, 1]
  ];
}

function scaling3D(sx, sy, sz) {
  return [
    [sx, 0, 0, 0],
    [0, sy, 0, 0],
    [0, 0, sz, 0],
    [0, 0, 0, 1]
  ];
}

function rotationX(deg) {
  const a = deg * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return [
    [1, 0, 0, 0],
    [0, c, -s, 0],
    [0, s,  c, 0],
    [0, 0, 0, 1]
  ];
}

function rotationY(deg) {
  const a = deg * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return [
    [ c, 0, s, 0],
    [ 0, 1, 0, 0],
    [-s, 0, c, 0],
    [ 0, 0, 0, 1]
  ];
}

function rotationZ(deg) {
  const a = deg * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return [
    [c, -s, 0, 0],
    [s,  c, 0, 0],
    [0,  0, 1, 0],
    [0,  0, 0, 1]
  ];
}

function multiply4(a, b) {
  const r = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      for (let k = 0; k < 4; k++) {
        r[i][j] += a[i][k] * b[k][j];
      }
    }
  }
  return r;
}

function transform3D(m, p) {
  const v = [p.x, p.y, p.z, 1];
  const r = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      r[i] += m[i][j] * v[j];
    }
  }
  return { x: r[0], y: r[1], z: r[2], w: r[3] };
}

/* =========================================================
   Проекции
   ========================================================= */
function projectOrtho(p, width, height, scale) {
  return {
    x: width / 2 + p.x * scale,
    y: height / 2 - p.y * scale
  };
}

function projectPerspective(p, width, height, focal) {
  if (p.z <= 0) return null;
  return {
    x: width / 2 + focal * p.x / p.z,
    y: height / 2 - focal * p.y / p.z
  };
}

/* =========================================================
   Отсечение по ближней плоскости
   ========================================================= */
function clipEdgeNear(a, b, near = 0.1) {
  const inA = a.z >= near;
  const inB = b.z >= near;

  if (!inA && !inB) return null;
  if (inA && inB) return [a, b];

  const t = (near - a.z) / (b.z - a.z);
  const cut = {
    x: a.x + t * (b.x - a.x),
    y: a.y + t * (b.y - a.y),
    z: near
  };
  return inA ? [a, cut] : [cut, b];
}

/* =========================================================
   Матрица модели
   ========================================================= */
function buildModelMatrix() {
  const ax = +els.angleX.value;
  const ay = +els.angleY.value;
  const az = +els.angleZ.value;
  const s  = +els.scale.value;
  const tz = +els.tz.value;

  const S = scaling3D(s, s, s);
  const Rx = rotationX(ax);
  const Ry = rotationY(ay);
  const Rz = rotationZ(az);
  const T = translation3D(0, 0, tz);

  // P_world = T * Rz * Ry * Rx * S * P_local
  return multiply4(T, multiply4(Rz, multiply4(Ry, multiply4(Rx, S))));
}

/* =========================================================
   Рисование
   ========================================================= */
function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const M = buildModelMatrix();

  // 3D-вершины в координатах камеры
  const points3D = model.vertices.map(v => transform3D(M, v));

  const isPersp = document.querySelector('input[name="proj"]:checked').value === 'persp';
  const focal = +els.focal.value;
  const scale = +els.scale.value;

  // Рисуем рёбра
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2;

  let drawn = 0;

  for (const [i, j] of model.edges) {
    const clipped = clipEdgeNear(points3D[i], points3D[j], 0.1);
    if (!clipped) continue;

    const [a, b] = clipped;
    const pa = isPersp
      ? projectPerspective(a, canvas.width, canvas.height, focal)
      : projectOrtho(a, canvas.width, canvas.height, scale);
    const pb = isPersp
      ? projectPerspective(b, canvas.width, canvas.height, focal)
      : projectOrtho(b, canvas.width, canvas.height, scale);

    if (!pa || !pb) continue;

    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    drawn++;
  }

  renderDiagnostics(points3D, M, isPersp, focal, scale);
}

/* =========================================================
   Диагностика
   ========================================================= */
function renderDiagnostics(points3D, M, isPersp, focal, scale) {
  const idx = 0; // выбранная вершина — V0
  const local = model.vertices[idx];
  const world = points3D[idx];

  const scr = isPersp
    ? projectPerspective(world, canvas.width, canvas.height, focal)
    : projectOrtho(world, canvas.width, canvas.height, scale);

  els.vertexInfo.textContent =
    `Вершина V${idx}\n` +
    `Локальные:  (${local.x.toFixed(2)}, ${local.y.toFixed(2)}, ${local.z.toFixed(2)})\n` +
    `В камере:   (${world.x.toFixed(2)}, ${world.y.toFixed(2)}, ${world.z.toFixed(2)})\n` +
    `Экран:      ${scr ? `(${scr.x.toFixed(1)}, ${scr.y.toFixed(1)})` : 'невидима (за near)'}`;

  els.matrixOutput.textContent = M
    .map(row => row.map(v => v.toFixed(2).padStart(7)).join(' '))
    .join('\n');
}

/* =========================================================
   Анимация
   ========================================================= */
function frame(timestamp) {
  if (lastTime === null) lastTime = timestamp;
  const dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;

  if (playing) {
    let ay = +els.angleY.value;
    ay += 30 * dt;
    if (ay > 180) ay -= 360;
    els.angleY.value = ay;
    els.angleYVal.textContent = `${ay.toFixed(0)}°`;
    drawScene();
  }

  requestAnimationFrame(frame);
}

/* =========================================================
   Обновление подписей ползунков
   ========================================================= */
function updateLabels() {
  els.angleXVal.textContent = `${els.angleX.value}°`;
  els.angleYVal.textContent = `${els.angleY.value}°`;
  els.angleZVal.textContent = `${els.angleZ.value}°`;
}

/* =========================================================
   Сброс
   ========================================================= */
function reset() {
  els.angleX.value = 0;
  els.angleY.value = 0;
  els.angleZ.value = 0;
  els.scale.value = 1;
  els.tz.value = 5;
  els.focal.value = 200;
  document.querySelector('input[name="proj"][value="ortho"]').checked = true;
  playing = false;
  els.toggleAnimBtn.textContent = 'Вращать';
  updateLabels();
  drawScene();
}

/* =========================================================
   Обработчики
   ========================================================= */
els.modelSelect.addEventListener('change', () => {
  model = MODELS[els.modelSelect.value] || MODELS.cube;
  drawScene();
});

document.querySelectorAll('input[name="proj"]').forEach(r => {
  r.addEventListener('change', drawScene);
});

[els.focal, els.scale, els.tz].forEach(inp => {
  inp.addEventListener('input', drawScene);
});

[els.angleX, els.angleY, els.angleZ].forEach(inp => {
  inp.addEventListener('input', () => {
    updateLabels();
    drawScene();
  });
});

els.resetBtn.addEventListener('click', reset);

els.toggleAnimBtn.addEventListener('click', () => {
  playing = !playing;
  els.toggleAnimBtn.textContent = playing ? 'Пауза' : 'Вращать';
  if (playing) lastTime = null;
});

/* старт */
updateLabels();
drawScene();
requestAnimationFrame(frame);