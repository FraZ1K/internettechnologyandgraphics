'use strict';

/* =========================================================
   Константы кодов
   ========================================================= */
const INSIDE = 0; // 0000
const LEFT   = 1; // 0001
const RIGHT  = 2; // 0010
const BOTTOM = 4; // 0100
const TOP    = 8; // 1000

/* =========================================================
   Ссылки на DOM
   ========================================================= */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const els = {
  xmin: document.getElementById('xmin'),
  xmax: document.getElementById('xmax'),
  ymin: document.getElementById('ymin'),
  ymax: document.getElementById('ymax'),
  x1: document.getElementById('x1'),
  y1: document.getElementById('y1'),
  x2: document.getElementById('x2'),
  y2: document.getElementById('y2'),
  rectError: document.getElementById('rect-error'),
  codeA: document.getElementById('code-a'),
  codeB: document.getElementById('code-b'),
  iterBody: document.querySelector('#iter-table tbody'),
  experiment: document.getElementById('experiment-result'),
  applyBtn: document.getElementById('apply-btn'),
  randomBtn: document.getElementById('random-btn')
};

let mode = 'single';
let randomSegments = [];

/* =========================================================
   Код точки
   ========================================================= */
function getCode(x, y, rect) {
  let code = INSIDE;
  if (x < rect.xmin) code |= LEFT;
  else if (x > rect.xmax) code |= RIGHT;
  if (y < rect.ymin) code |= TOP;
  else if (y > rect.ymax) code |= BOTTOM;
  return code;
}

function toBin(code) {
  return code.toString(2).padStart(4, '0');
}

/* =========================================================
   Алгоритм Коэна–Сазерленда с логом
   ========================================================= */
function clipLine(x1, y1, x2, y2, rect, log) {
  let code1 = getCode(x1, y1, rect);
  let code2 = getCode(x2, y2, rect);

  let step = 0;
  const pushLog = (action) => {
    if (!log) return;
    log.push({
      step: step++,
      a: `(${x1.toFixed(1)}, ${y1.toFixed(1)})`,
      codeA: toBin(code1),
      b: `(${x2.toFixed(1)}, ${y2.toFixed(1)})`,
      codeB: toBin(code2),
      action
    });
  };

  pushLog('начало');

  while (true) {
    if ((code1 | code2) === 0) {
      pushLog('ACCEPT');
      return { x1, y1, x2, y2 };
    }
    if ((code1 & code2) !== 0) {
      pushLog('REJECT');
      return null;
    }

    const codeOut = code1 !== 0 ? code1 : code2;
    let x, y;

    if (codeOut & TOP) {
      const t = (rect.ymin - y1) / (y2 - y1);
      x = x1 + t * (x2 - x1);
      y = rect.ymin;
    } else if (codeOut & BOTTOM) {
      const t = (rect.ymax - y1) / (y2 - y1);
      x = x1 + t * (x2 - x1);
      y = rect.ymax;
    } else if (codeOut & RIGHT) {
      const t = (rect.xmax - x1) / (x2 - x1);
      x = rect.xmax;
      y = y1 + t * (y2 - y1);
    } else {
      const t = (rect.xmin - x1) / (x2 - x1);
      x = rect.xmin;
      y = y1 + t * (y2 - y1);
    }

    const boundary =
      codeOut & TOP ? 'TOP' :
      codeOut & BOTTOM ? 'BOTTOM' :
      codeOut & RIGHT ? 'RIGHT' : 'LEFT';

    if (codeOut === code1) {
      x1 = x; y1 = y;
      code1 = getCode(x1, y1, rect);
      pushLog(`пересечение ${boundary} (A)`);
    } else {
      x2 = x; y2 = y;
      code2 = getCode(x2, y2, rect);
      pushLog(`пересечение ${boundary} (B)`);
    }
  }
}

/* =========================================================
   Рисование
   ========================================================= */
function drawLine(x1, y1, x2, y2, color, width, dash) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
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

function drawPoint(x, y, label, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = '12px system-ui';
  ctx.fillText(label, x + 6, y - 6);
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
   Отрисовка таблицы
   ========================================================= */
function renderLog(log) {
  els.iterBody.innerHTML = '';
  if (!log) return;
  for (const row of log) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${row.step}</td>
      <td class="mono">${row.a}</td>
      <td class="mono">${row.codeA}</td>
      <td class="mono">${row.b}</td>
      <td class="mono">${row.codeB}</td>
      <td>${row.action}</td>
    `;
    els.iterBody.appendChild(tr);
  }
}

/* =========================================================
   Основная отрисовка — одиночный отрезок
   ========================================================= */
function drawSingle() {
  const rect = readRect();
  if (!rect) return;

  const x1 = +els.x1.value, y1 = +els.y1.value;
  const x2 = +els.x2.value, y2 = +els.y2.value;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawRect(rect);

  // исходный — серый пунктир
  drawLine(x1, y1, x2, y2, '#9ca3af', 2, [6, 4]);
  drawPoint(x1, y1, 'A', '#9ca3af');
  drawPoint(x2, y2, 'B', '#9ca3af');

  // коды
  const cA = getCode(x1, y1, rect);
  const cB = getCode(x2, y2, rect);
  els.codeA.textContent = toBin(cA);
  els.codeB.textContent = toBin(cB);

  // отсечение
  const log = [];
  const clipped = clipLine(x1, y1, x2, y2, rect, log);

  if (clipped) {
    drawLine(clipped.x1, clipped.y1, clipped.x2, clipped.y2, '#2563eb', 3, null);
    drawPoint(clipped.x1, clipped.y1, "A'", '#2563eb');
    drawPoint(clipped.x2, clipped.y2, "B'", '#2563eb');
  }

  renderLog(log);
}

/* =========================================================
   Ломаная
   ========================================================= */
function drawPolyline() {
  const rect = readRect();
  if (!rect) return;

  const points = [
    { x: 20,  y: 50 },
    { x: 150, y: 20 },
    { x: 300, y: 300 },
    { x: 450, y: 480 },
    { x: 650, y: 200 }
  ];

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawRect(rect);
  els.iterBody.innerHTML = '';

  const log = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    drawLine(a.x, a.y, b.x, b.y, '#9ca3af', 2, [6, 4]);
    const clipped = clipLine(a.x, a.y, b.x, b.y, rect, log);
    if (clipped) {
      drawLine(clipped.x1, clipped.y1, clipped.x2, clipped.y2, '#2563eb', 3, null);
    }
    drawPoint(a.x, a.y, `P${i}`, '#9ca3af');
    if (i === points.length - 2) drawPoint(b.x, b.y, `P${i + 1}`, '#9ca3af');
  }

  renderLog(log);
  els.codeA.textContent = '----';
  els.codeB.textContent = '----';
}

/* =========================================================
   Случайные отрезки (эксперимент)
   ========================================================= */
function drawRandom() {
  const rect = readRect();
  if (!rect) return;

  randomSegments = [];
  const N = 40;
  let accepted = 0, clipped = 0, rejected = 0;

  for (let i = 0; i < N; i++) {
    const x1 = Math.random() * canvas.width;
    const y1 = Math.random() * canvas.height;
    const x2 = Math.random() * canvas.width;
    const y2 = Math.random() * canvas.height;
    randomSegments.push({ x1, y1, x2, y2 });

    const c1 = getCode(x1, y1, rect);
    const c2 = getCode(x2, y2, rect);
    if ((c1 | c2) === 0) accepted++;
    else if ((c1 & c2) !== 0) rejected++;
    else clipped++;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawRect(rect);

  for (const s of randomSegments) {
    const clippedSeg = clipLine(s.x1, s.y1, s.x2, s.y2, rect, null);
    drawLine(s.x1, s.y1, s.x2, s.y2, '#e5e7eb', 1, null);
    if (clippedSeg) {
      drawLine(clippedSeg.x1, clippedSeg.y1, clippedSeg.x2, clippedSeg.y2, '#2563eb', 2, null);
    }
  }

  els.iterBody.innerHTML = '';
  els.codeA.textContent = '----';
  els.codeB.textContent = '----';
  els.experiment.textContent =
    `Всего: ${N} · принято без изменения: ${accepted} · ` +
    `отсечено: ${clipped} · полностью отброшено: ${rejected}`;
}

/* =========================================================
   Переключение режима
   ========================================================= */
function render() {
  if (mode === 'polyline') drawPolyline();
  else drawSingle();
}

/* =========================================================
   Обработчики
   ========================================================= */
els.applyBtn.addEventListener('click', () => {
  render();
});

els.randomBtn.addEventListener('click', () => {
  drawRandom();
});

document.querySelectorAll('input[name="mode"]').forEach(r => {
  r.addEventListener('change', e => {
    mode = e.target.value;
    render();
  });
});

/* старт */
render();