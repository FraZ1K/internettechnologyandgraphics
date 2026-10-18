'use strict';

/* =========================================================
   Canvas и putPixel
   ========================================================= */

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const PIXEL_SIZE = 10;

const GRID_W = Math.floor(canvas.width / PIXEL_SIZE);
const GRID_H = Math.floor(canvas.height / PIXEL_SIZE);

function clearCanvas() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
}

function drawGrid() {
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += PIXEL_SIZE) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += PIXEL_SIZE) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(canvas.width, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function putPixel(px, py, color = '#1f2430') {
  if (px < 0 || py < 0 || px >= GRID_W || py >= GRID_H) return;
  ctx.fillStyle = color;
  ctx.fillRect(
    px * PIXEL_SIZE,
    py * PIXEL_SIZE,
    PIXEL_SIZE,
    PIXEL_SIZE
  );
}

/* =========================================================
   Растеризация отрезка (Брезенхем) — для отображения
   ========================================================= */

function drawLine(x1, y1, x2, y2, color = '#1f2430') {
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  x2 = Math.round(x2);
  y2 = Math.round(y2);

  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);
  const sx = x1 < x2 ? 1 : -1;
  const sy = y1 < y2 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    putPixel(x1, y1, color);
    if (x1 === x2 && y1 === y2) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x1 += sx; }
    if (e2 < dx) { err += dx; y1 += sy; }
  }
}

/* =========================================================
   Константы кодов
   ========================================================= */

const INSIDE = 0;
const LEFT   = 1;
const RIGHT  = 2;
const BOTTOM = 4;
const TOP    = 8;

function getCode(x, y, rect) {
  let code = INSIDE;

  if (x < rect.xmin)      code |= LEFT;
  else if (x > rect.xmax) code |= RIGHT;

  if (y < rect.ymin)      code |= TOP;
  else if (y > rect.ymax) code |= BOTTOM;

  return code;
}

function codeToBinary(code) {
  return code.toString(2).padStart(4, '0');
}

/* =========================================================
   Коэн–Сазерленд с трассировкой
   ========================================================= */

function clipLine(x1, y1, x2, y2, rect) {
  let code1 = getCode(x1, y1, rect);
  let code2 = getCode(x2, y2, rect);

  const steps = [];
  let accepted = false;

  while (true) {
    const before = {
      step: steps.length,
      x1, y1, code1,
      x2, y2, code2
    };

    if ((code1 | code2) === 0) {
      accepted = true;
      steps.push({ ...before, action: 'ACCEPT' });
      break;
    }

    if ((code1 & code2) !== 0) {
      steps.push({ ...before, action: 'REJECT' });
      break;
    }

    const codeOut = code1 !== 0 ? code1 : code2;
    let x;
    let y;
    let action;

    if (codeOut & TOP) {
      const t = (rect.ymin - y1) / (y2 - y1);
      x = x1 + t * (x2 - x1);
      y = rect.ymin;
      action = 'пересечение TOP';
    } else if (codeOut & BOTTOM) {
      const t = (rect.ymax - y1) / (y2 - y1);
      x = x1 + t * (x2 - x1);
      y = rect.ymax;
      action = 'пересечение BOTTOM';
    } else if (codeOut & RIGHT) {
      const t = (rect.xmax - x1) / (x2 - x1);
      x = rect.xmax;
      y = y1 + t * (y2 - y1);
      action = 'пересечение RIGHT';
    } else {
      const t = (rect.xmin - x1) / (x2 - x1);
      x = rect.xmin;
      y = y1 + t * (y2 - y1);
      action = 'пересечение LEFT';
    }

    if (codeOut === code1) {
      x1 = x;
      y1 = y;
      code1 = getCode(x1, y1, rect);
      action += ' (A)';
    } else {
      x2 = x;
      y2 = y;
      code2 = getCode(x2, y2, rect);
      action += ' (B)';
    }

    steps.push({ ...before, action });
  }

  if (!accepted) return null;

  return { x1, y1, x2, y2 };
}

/* =========================================================
   Отрисовка окна
   ========================================================= */

function drawRect(rect, color = '#2563eb') {
  for (let x = rect.xmin; x <= rect.xmax; x += 1) {
    putPixel(x, rect.ymin, color);
    putPixel(x, rect.ymax, color);
  }
  for (let y = rect.ymin; y <= rect.ymax; y += 1) {
    putPixel(rect.xmin, y, color);
    putPixel(rect.xmax, y, color);
  }
}

/* =========================================================
   DOM
   ========================================================= */

const elements = {
  xmin: document.getElementById('xmin'),
  xmax: document.getElementById('xmax'),
  ymin: document.getElementById('ymin'),
  ymax: document.getElementById('ymax'),
  x1: document.getElementById('x1'),
  y1: document.getElementById('y1'),
  x2: document.getElementById('x2'),
  y2: document.getElementById('y2'),
  codeA: document.getElementById('code-a'),
  codeB: document.getElementById('code-b'),
  tableBody: document.querySelector('#steps-table tbody'),
  summary: document.getElementById('summary'),
  errorMsg: document.getElementById('error-msg')
};

function showError(msg) {
  elements.errorMsg.textContent = msg;
  elements.errorMsg.hidden = false;
}

function hideError() {
  elements.errorMsg.textContent = '';
  elements.errorMsg.hidden = true;
}

function readInt(input) {
  const v = Number(input.value);
  return Number.isFinite(v) ? Math.round(v) : NaN;
}

function readRect() {
  const rect = {
    xmin: readInt(elements.xmin),
    xmax: readInt(elements.xmax),
    ymin: readInt(elements.ymin),
    ymax: readInt(elements.ymax)
  };

  if (
    !Number.isFinite(rect.xmin) ||
    !Number.isFinite(rect.xmax) ||
    !Number.isFinite(rect.ymin) ||
    !Number.isFinite(rect.ymax)
  ) {
    return { ok: false, reason: 'Все границы окна должны быть числами.' };
  }

  if (rect.xmin >= rect.xmax || rect.ymin >= rect.ymax) {
    return { ok: false, reason: 'Нужно xmin < xmax и ymin < ymax.' };
  }

  if (
    rect.xmin < 0 || rect.ymin < 0 ||
    rect.xmax >= GRID_W || rect.ymax >= GRID_H
  ) {
    return { ok: false, reason: 'Окно должно помещаться в Canvas.' };
  }

  return { ok: true, rect };
}

function readLine() {
  const line = {
    x1: readInt(elements.x1),
    y1: readInt(elements.y1),
    x2: readInt(elements.x2),
    y2: readInt(elements.y2)
  };

  if (
    !Number.isFinite(line.x1) || !Number.isFinite(line.y1) ||
    !Number.isFinite(line.x2) || !Number.isFinite(line.y2)
  ) {
    return { ok: false, reason: 'Координаты отрезка должны быть числами.' };
  }

  return { ok: true, line };
}

/* =========================================================
   Таблица и коды
   ========================================================= */

function renderCodes(x1, y1, x2, y2, rect) {
  const codeA = getCode(x1, y1, rect);
  const codeB = getCode(x2, y2, rect);
  elements.codeA.textContent = codeToBinary(codeA);
  elements.codeB.textContent = codeToBinary(codeB);
}

function renderSteps(steps) {
  elements.tableBody.innerHTML = '';
  const fragment = document.createDocumentFragment();

  steps.forEach(s => {
    const tr = document.createElement('tr');
    const cells = [
      s.step,
      `(${fmt(s.x1)}, ${fmt(s.y1)})`,
      codeToBinary(s.code1),
      `(${fmt(s.x2)}, ${fmt(s.y2)})`,
      codeToBinary(s.code2),
      s.action
    ];
    cells.forEach(v => {
      const td = document.createElement('td');
      td.textContent = v;
      tr.appendChild(td);
    });
    fragment.appendChild(tr);
  });

  elements.tableBody.appendChild(fragment);
}

function fmt(v) {
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

/* =========================================================
   Основное действие: отсечь один отрезок
   ========================================================= */

function handleClip() {
  hideError();
  const rectRes = readRect();
  if (!rectRes.ok) return showError(rectRes.reason);

  const lineRes = readLine();
  if (!lineRes.ok) return showError(lineRes.reason);

  const rect = rectRes.rect;
  const { x1, y1, x2, y2 } = lineRes.line;

  clearCanvas();
  drawRect(rect);

  // исходный отрезок — серый
  drawLine(x1, y1, x2, y2, '#9ca3af');

  renderCodes(x1, y1, x2, y2, rect);

  const result = clipLine(x1, y1, x2, y2, rect);

  const steps = [];
  // повторный вызов для получения шагов (clipLine возвращает и результат, и шаги внутри)
  // проще: вынести трассировку в отдельную функцию
  // здесь используем тот же clipLine, но с сохранением шагов
  // → см. ниже

  // Чтобы не дублировать код, мы уже получили steps внутри clipLine —
  // для отрисовки достаточно вызвать трассировку ещё раз без вычисления.
  // Упростим: используем вторую функцию clipLineWithSteps().

  const traced = clipLineWithSteps(x1, y1, x2, y2, rect);
  renderSteps(traced.steps);

  if (traced.result) {
    drawLine(
      traced.result.x1, traced.result.y1,
      traced.result.x2, traced.result.y2,
      '#dc2626'
    );
    elements.summary.innerHTML =
      `<strong>Результат:</strong> отсечённый отрезок ` +
      `(${fmt(traced.result.x1)}, ${fmt(traced.result.y1)}) → ` +
      `(${fmt(traced.result.x2)}, ${fmt(traced.result.y2)})`;
  } else {
    elements.summary.innerHTML =
      '<strong>Результат:</strong> отрезок полностью отброшен.';
  }
}

/* Та же логика, но возвращает и шаги, и результат — для таблицы */
function clipLineWithSteps(x1, y1, x2, y2, rect) {
  let code1 = getCode(x1, y1, rect);
  let code2 = getCode(x2, y2, rect);
  const steps = [];
  let accepted = false;

  while (true) {
    const before = {
      step: steps.length,
      x1, y1, code1,
      x2, y2, code2
    };

    if ((code1 | code2) === 0) {
      accepted = true;
      steps.push({ ...before, action: 'ACCEPT' });
      break;
    }

    if ((code1 & code2) !== 0) {
      steps.push({ ...before, action: 'REJECT' });
      break;
    }

    const codeOut = code1 !== 0 ? code1 : code2;
    let x, y, action;

    if (codeOut & TOP) {
      const t = (rect.ymin - y1) / (y2 - y1);
      x = x1 + t * (x2 - x1);
      y = rect.ymin;
      action = 'пересечение TOP';
    } else if (codeOut & BOTTOM) {
      const t = (rect.ymax - y1) / (y2 - y1);
      x = x1 + t * (x2 - x1);
      y = rect.ymax;
      action = 'пересечение BOTTOM';
    } else if (codeOut & RIGHT) {
      const t = (rect.xmax - x1) / (x2 - x1);
      x = rect.xmax;
      y = y1 + t * (y2 - y1);
      action = 'пересечение RIGHT';
    } else {
      const t = (rect.xmin - x1) / (x2 - x1);
      x = rect.xmin;
      y = y1 + t * (y2 - y1);
      action = 'пересечение LEFT';
    }

    if (codeOut === code1) {
      x1 = x; y1 = y;
      code1 = getCode(x1, y1, rect);
      action += ' (A)';
    } else {
      x2 = x; y2 = y;
      code2 = getCode(x2, y2, rect);
      action += ' (B)';
    }

    steps.push({ ...before, action });
  }

  return {
    result: accepted ? { x1, y1, x2, y2 } : null,
    steps
  };
}

/* =========================================================
   Ломаная
   ========================================================= */

const POLYLINE = [
  { x: 2, y: 5 },
  { x: 12, y: 2 },
  { x: 20, y: 18 },
  { x: 30, y: 8 },
  { x: 36, y: 22 }
];

function handlePolyline() {
  hideError();
  const rectRes = readRect();
  if (!rectRes.ok) return showError(rectRes.reason);

  const rect = rectRes.rect;
  clearCanvas();
  drawRect(rect);

  // исходная ломаная — серая
  for (let i = 0; i < POLYLINE.length - 1; i++) {
    const a = POLYLINE[i];
    const b = POLYLINE[i + 1];
    drawLine(a.x, a.y, b.x, b.y, '#9ca3af');
  }

  // отсечение каждого сегмента
  let visibleSegments = 0;
  for (let i = 0; i < POLYLINE.length - 1; i++) {
    const a = POLYLINE[i];
    const b = POLYLINE[i + 1];
    const res = clipLine(a.x, a.y, b.x, b.y, rect);
    if (res) {
      visibleSegments += 1;
      drawLine(res.x1, res.y1, res.x2, res.y2, '#dc2626');
    }
  }

  elements.codeA.textContent = '—';
  elements.codeB.textContent = '—';
  elements.tableBody.innerHTML = '';
  elements.summary.innerHTML =
    `<strong>Ломаная:</strong> ${POLYLINE.length} точек, ` +
    `${POLYLINE.length - 1} сегментов, ` +
    `видимых сегментов после отсечения: ${visibleSegments}.`;
}

/* =========================================================
   Случайные отрезки
   ========================================================= */

function handleRandom() {
  hideError();
  const rectRes = readRect();
  if (!rectRes.ok) return showError(rectRes.reason);

  const rect = rectRes.rect;
  clearCanvas();
  drawRect(rect);

  let accepted = 0;
  let clipped = 0;
  let rejected = 0;

  const N = 100;
  const pad = 4;

  for (let i = 0; i < N; i++) {
    const x1 = randInt(-pad, GRID_W + pad);
    const y1 = randInt(-pad, GRID_H + pad);
    const x2 = randInt(-pad, GRID_W + pad);
    const y2 = randInt(-pad, GRID_H + pad);

    const code1 = getCode(x1, y1, rect);
    const code2 = getCode(x2, y2, rect);

    const res = clipLine(x1, y1, x2, y2, rect);

    if ((code1 | code2) === 0) {
      accepted += 1;
      drawLine(x1, y1, x2, y2, '#059669');
    } else if (!res) {
      rejected += 1;
      drawLine(x1, y1, x2, y2, '#d1d5db');
    } else {
      clipped += 1;
      drawLine(x1, y1, x2, y2, '#9ca3af');
      drawLine(res.x1, res.y1, res.x2, res.y2, '#dc2626');
    }
  }

  elements.codeA.textContent = '—';
  elements.codeB.textContent = '—';
  elements.tableBody.innerHTML = '';
  elements.summary.innerHTML =
    `<strong>Случайные ${N} отрезков:</strong> ` +
    `принято без изменения — ${accepted}, ` +
    `отсечено — ${clipped}, ` +
    `отброшено — ${rejected}.`;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/* =========================================================
   Обработчики
   ========================================================= */

document.getElementById('clip-btn').addEventListener('click', handleClip);
document.getElementById('polyline-btn').addEventListener('click', handlePolyline);
document.getElementById('random-btn').addEventListener('click', handleRandom);

document.getElementById('clear-btn').addEventListener('click', () => {
  hideError();
  elements.codeA.textContent = '0000';
  elements.codeB.textContent = '0000';
  elements.tableBody.innerHTML = '';
  elements.summary.textContent = '';
  clearCanvas();
});

/* =========================================================
   Старт
   ========================================================= */

clearCanvas();
handleClip();