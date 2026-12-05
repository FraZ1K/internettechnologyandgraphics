'use strict';

/* =========================================================
   Canvas
   ========================================================= */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const els = {
  polySelect: document.getElementById('poly-select'),
  buildBtn: document.getElementById('build-btn'),
  xmin: document.getElementById('xmin'),
  xmax: document.getElementById('xmax'),
  ymin: document.getElementById('ymin'),
  ymax: document.getElementById('ymax'),
  rectError: document.getElementById('rect-error'),
  stageSelect: document.getElementById('stage-select'),
  stageBody: document.querySelector('#stage-table tbody')
};

let sourcePolygon = [];
let stages = {}; // { source, left, right, top, bottom }

/* =========================================================
   Многоугольники
   ========================================================= */
const POLYGONS = {
  inside: [
    { x: 150, y: 150 }, { x: 400, y: 150 },
    { x: 400, y: 350 }, { x: 150, y: 350 }
  ],
  outside: [
    { x: 600, y: 20 }, { x: 680, y: 20 },
    { x: 680, y: 60 }, { x: 600, y: 60 }
  ],
  one: [
    { x: 20, y: 200 }, { x: 300, y: 150 },
    { x: 300, y: 300 }, { x: 20, y: 300 }
  ],
  two: [
    { x: 20, y: 150 }, { x: 650, y: 150 },
    { x: 650, y: 350 }, { x: 20, y: 350 }
  ],
  four: [
    { x: 20, y: 20 }, { x: 650, y: 20 },
    { x: 650, y: 480 }, { x: 20, y: 480 }
  ],
  vertex: [
    { x: 100, y: 80 }, { x: 300, y: 40 },
    { x: 400, y: 200 }, { x: 200, y: 300 }
  ],
  along: [
    { x: 100, y: 80 }, { x: 500, y: 80 },
    { x: 500, y: 200 }, { x: 100, y: 200 }
  ],
  concave: [
    { x: 20, y: 40 }, { x: 650, y: 40 },
    { x: 650, y: 250 }, { x: 300, y: 250 },
    { x: 300, y: 460 }, { x: 20, y: 460 }
  ],
  empty: [
    { x: 10, y: 10 }, { x: 80, y: 10 },
    { x: 80, y: 60 }, { x: 10, y: 60 }
  ]
};

/* =========================================================
   Пересечения
   ========================================================= */
function intersectVertical(a, b, xBoundary) {
  const t = (xBoundary - a.x) / (b.x - a.x);
  return {
    x: xBoundary,
    y: a.y + t * (b.y - a.y)
  };
}

function intersectHorizontal(a, b, yBoundary) {
  const t = (yBoundary - a.y) / (b.y - a.y);
  return {
    x: a.x + t * (b.x - a.x),
    y: yBoundary
  };
}

/* =========================================================
   Одна граница
   ========================================================= */
function clipAgainstBoundary(polygon, isInside, getIntersection) {
  const output = [];
  if (polygon.length === 0) return output;

  let s = polygon[polygon.length - 1];

  for (const p of polygon) {
    const sInside = isInside(s);
    const pInside = isInside(p);

    if (sInside && pInside) {
      output.push(p);
    } else if (sInside && !pInside) {
      output.push(getIntersection(s, p));
    } else if (!sInside && pInside) {
      output.push(getIntersection(s, p));
      output.push(p);
    }

    s = p;
  }

  return output;
}

/* =========================================================
   Полный алгоритм
   ========================================================= */
function clipPolygon(polygon, rect) {
  const result = {};

  let current = polygon.map(p => ({ ...p }));
  result.source = current.map(p => ({ ...p }));

  current = clipAgainstBoundary(
    current,
    p => p.x >= rect.xmin,
    (a, b) => intersectVertical(a, b, rect.xmin)
  );
  result.left = current.map(p => ({ ...p }));

  current = clipAgainstBoundary(
    current,
    p => p.x <= rect.xmax,
    (a, b) => intersectVertical(a, b, rect.xmax)
  );
  result.right = current.map(p => ({ ...p }));

  current = clipAgainstBoundary(
    current,
    p => p.y >= rect.ymin,
    (a, b) => intersectHorizontal(a, b, rect.ymin)
  );
  result.top = current.map(p => ({ ...p }));

  current = clipAgainstBoundary(
    current,
    p => p.y <= rect.ymax,
    (a, b) => intersectHorizontal(a, b, rect.ymax)
  );
  result.bottom = current.map(p => ({ ...p }));

  return result;
}

/* =========================================================
   Рисование
   ========================================================= */
function drawPolygon(points, color, width, dash, closed = true) {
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
  if (closed) ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawRect(rect) {
  ctx.save();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(
    rect.xmin, rect.ymin,
    rect.xmax - rect.xmin,
    rect.ymax - rect.ymin
  );
  ctx.restore();
}

function drawPoints(points, color, labelPrefix) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = '12px system-ui';
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.fillText(`${labelPrefix}${i}`, p.x + 5, p.y - 5);
    ctx.fillStyle = color;
  }
  ctx.restore();
}

/* =========================================================
   Чтение параметров
   ========================================================= */
function readRect() {
  const rect = {
    xmin: +els.xmin.value,
    xmax: +els.xmax.value,
    ymin: +els.ymin.value,
    ymax: +els.ymax.value
  };
  if (!(rect.xmin < rect.xmax && rect.ymin < rect.ymax)) {
    els.rectError.hidden = false;
    els.rectError.textContent = 'Нужно xmin < xmax и ymin < ymax';
    return null;
  }
  els.rectError.hidden = true;
  return rect;
}

/* =========================================================
   Таблица этапов
   ========================================================= */
function renderStageTable(stages) {
  els.stageBody.innerHTML = '';
  const order = [
    ['source', 'исходный'],
    ['left', 'LEFT'],
    ['right', 'RIGHT'],
    ['top', 'TOP'],
    ['bottom', 'BOTTOM']
  ];
  for (const [key, title] of order) {
    const pts = stages[key] || [];
    const tr = document.createElement('tr');
    const coords = pts.map(p =>
      `(${p.x.toFixed(2)}, ${p.y.toFixed(2)})`
    ).join(', ') || '—';
    tr.innerHTML = `
      <td>${title}</td>
      <td>${pts.length}</td>
      <td class="mono">${coords}</td>
    `;
    els.stageBody.appendChild(tr);
  }
}

/* =========================================================
   Основная отрисовка
   ========================================================= */
function render() {
  const rect = readRect();
  if (!rect) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawRect(rect);

  // исходный — серый пунктир
  drawPolygon(sourcePolygon, '#9ca3af', 2, [6, 4]);
  drawPoints(sourcePolygon, '#9ca3af', 'S');

  // выбранный этап — синий
  const stageKey = els.stageSelect.value;
  const stagePoly = stages[stageKey] || [];

  if (stageKey === 'source') {
    // уже нарисован
  } else {
    drawPolygon(stagePoly, '#2563eb', 3, null);
    drawPoints(stagePoly, '#2563eb', 'P');
  }

  renderStageTable(stages);
}

/* =========================================================
   Обработчики
   ========================================================= */
els.buildBtn.addEventListener('click', () => {
  const rect = readRect();
  if (!rect) return;

  const type = els.polySelect.value;
  sourcePolygon = (POLYGONS[type] || POLYGONS.four).map(p => ({ ...p }));
  stages = clipPolygon(sourcePolygon, rect);

  // синхронизируем селект этапа с максимальным доступным
  els.stageSelect.value = 'source';
  render();
});

els.stageSelect.addEventListener('change', render);

/* старт */
sourcePolygon = POLYGONS.four.map(p => ({ ...p }));
stages = clipPolygon(sourcePolygon, {
  xmin: 100, xmax: 500, ymin: 80, ymax: 400
});
render();