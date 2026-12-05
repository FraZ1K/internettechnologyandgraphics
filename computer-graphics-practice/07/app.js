'use strict';

/* =========================================================
   Canvas
   ========================================================= */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const els = {
  shapeSelect: document.getElementById('shape-select'),
  resetShapeBtn: document.getElementById('reset-shape-btn'),
  tx: document.getElementById('tx'),
  ty: document.getElementById('ty'),
  sx: document.getElementById('sx'),
  sy: document.getElementById('sy'),
  angle: document.getElementById('angle'),
  cx: document.getElementById('cx'),
  cy: document.getElementById('cy'),
  applyBtn: document.getElementById('apply-btn'),
  resetBtn: document.getElementById('reset-btn'),
  matrixOutput: document.getElementById('matrix-output'),
  vertexBody: document.querySelector('#vertex-table tbody')
};

/* =========================================================
   Исходные фигуры (координаты модели)
   ========================================================= */
const SHAPES = {
  quad: [
    { x: 100, y: 100 },
    { x: 300, y: 100 },
    { x: 300, y: 250 },
    { x: 100, y: 250 }
  ],
  pentagon: [
    { x: 200, y: 60 },
    { x: 330, y: 140 },
    { x: 280, y: 280 },
    { x: 120, y: 280 },
    { x: 70, y: 140 }
  ],
  concave: [
    { x: 100, y: 100 },
    { x: 300, y: 100 },
    { x: 300, y: 200 },
    { x: 200, y: 200 },
    { x: 200, y: 320 },
    { x: 100, y: 320 }
  ]
};

let sourcePolygon = [];
let transformedPolygon = [];
let lastMatrix = null;

/* =========================================================
   Матрицы 3×3
   ========================================================= */
function translation(tx, ty) {
  return [
    [1, 0, tx],
    [0, 1, ty],
    [0, 0, 1]
  ];
}

function scaling(sx, sy) {
  return [
    [sx, 0, 0],
    [0, sy, 0],
    [0, 0, 1]
  ];
}

function rotation(degrees) {
  const a = degrees * Math.PI / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    [c, -s, 0],
    [s,  c, 0],
    [0,  0, 1]
  ];
}

function multiplyMatrices(a, b) {
  const r = [[0,0,0],[0,0,0],[0,0,0]];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      for (let k = 0; k < 3; k++) {
        r[i][j] += a[i][k] * b[k][j];
      }
    }
  }
  return r;
}

function transformPoint(m, p) {
  return {
    x: m[0][0] * p.x + m[0][1] * p.y + m[0][2],
    y: m[1][0] * p.x + m[1][1] * p.y + m[1][2]
  };
}

/* =========================================================
   Композиция вокруг центра
   ========================================================= */
function buildMatrix(params, order) {
  const { tx, ty, sx, sy, angle, cx, cy } = params;

  const T  = translation(tx, ty);
  const R  = rotation(angle);
  const S  = scaling(sx, sy);
  const Tc = translation(cx, cy);
  const Tn = translation(-cx, -cy);

  // Вокруг центра C: T(cx,cy) * R * S * T(-cx,-cy)
  const aroundC = multiplyMatrices(Tc, multiplyMatrices(R, multiplyMatrices(S, Tn)));

  let M;
  if (order === 'TR') {
    // сначала поворот (вокруг C), потом перенос
    M = multiplyMatrices(T, aroundC);
  } else {
    // сначала перенос, потом поворот вокруг C
    M = multiplyMatrices(aroundC, T);
  }

  return M;
}

/* =========================================================
   Рисование
   ========================================================= */
function drawPolygon(points, color, width, dash) {
  if (points.length === 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawCenter(cx, cy) {
  ctx.save();
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy);
  ctx.lineTo(cx + 8, cy);
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx, cy + 8);
  ctx.stroke();
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawPolygon(sourcePolygon, '#9ca3af', 2, [6, 4]);
  drawPolygon(transformedPolygon, '#2563eb', 3, null);

  const cx = +els.cx.value;
  const cy = +els.cy.value;
  drawCenter(cx, cy);

  renderMatrix();
  renderTable();
}

/* =========================================================
   Матрица и таблица
   ========================================================= */
function formatMatrix(m) {
  return m.map(row =>
    row.map(v => v.toFixed(3).padStart(10)).join(' ')
  ).join('\n');
}

function renderMatrix() {
  if (!lastMatrix) {
    els.matrixOutput.textContent = '—';
    return;
  }
  els.matrixOutput.textContent = formatMatrix(lastMatrix);
}

function renderTable() {
  els.vertexBody.innerHTML = '';
  for (let i = 0; i < sourcePolygon.length; i++) {
    const s = sourcePolygon[i];
    const t = transformedPolygon[i] || { x: NaN, y: NaN };
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>P${i}</td>
      <td>${s.x.toFixed(2)}</td>
      <td>${s.y.toFixed(2)}</td>
      <td>${t.x.toFixed(2)}</td>
      <td>${t.y.toFixed(2)}</td>
    `;
    els.vertexBody.appendChild(tr);
  }
}

/* =========================================================
   Действия
   ========================================================= */
function loadShape(type) {
  sourcePolygon = (SHAPES[type] || SHAPES.quad).map(p => ({ ...p }));
  transformedPolygon = sourcePolygon.map(p => ({ ...p }));
  lastMatrix = null;
  render();
}

function applyTransform() {
  const params = {
    tx: +els.tx.value,
    ty: +els.ty.value,
    sx: +els.sx.value,
    sy: +els.sy.value,
    angle: +els.angle.value,
    cx: +els.cx.value,
    cy: +els.cy.value
  };
  const order = document.querySelector('input[name="order"]:checked').value;

  const M = buildMatrix(params, order);
  lastMatrix = M;
  transformedPolygon = sourcePolygon.map(p => transformPoint(M, p));
  render();
}

function resetAll() {
  els.tx.value = 0;
  els.ty.value = 0;
  els.sx.value = 1;
  els.sy.value = 1;
  els.angle.value = 0;
  els.cx.value = 200;
  els.cy.value = 150;
  document.querySelector('input[name="order"][value="TR"]').checked = true;

  transformedPolygon = sourcePolygon.map(p => ({ ...p }));
  lastMatrix = null;
  render();
}

/* =========================================================
   Обработчики
   ========================================================= */
els.applyBtn.addEventListener('click', applyTransform);
els.resetBtn.addEventListener('click', resetAll);

els.resetShapeBtn.addEventListener('click', () => {
  loadShape(els.shapeSelect.value);
});

els.shapeSelect.addEventListener('change', () => {
  loadShape(els.shapeSelect.value);
});

/* старт */
loadShape('quad');