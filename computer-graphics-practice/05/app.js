'use strict';

/* =========================================================
   Логический растр
   ========================================================= */
const COLS = 40;
const ROWS = 30;
const CELL = 14;

const EMPTY = 0;
const BORDER = 1;
const FILLED = 2;

let grid = [];
let visitOrder = [];   // для пошагового режима: { x, y, step }
let maxStep = 0;

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
canvas.width = COLS * CELL;
canvas.height = ROWS * CELL;

const els = {
  polySelect: document.getElementById('poly-select'),
  buildBtn: document.getElementById('build-btn'),
  fillBtn: document.getElementById('fill-btn'),
  clearBtn: document.getElementById('clear-btn'),
  stepRange: document.getElementById('step-range'),
  stepLabel: document.getElementById('step-label'),
  scanY: document.getElementById('scan-y'),
  scanBtn: document.getElementById('scan-btn'),
  scanInfo: document.getElementById('scan-info'),
  compareBtn: document.getElementById('compare-btn'),
  compareResult: document.getElementById('compare-result')
};

let currentPolygon = [];
let lastFillMethod = null;

/* =========================================================
   Инициализация сетки
   ========================================================= */
function initGrid() {
  grid = [];
  for (let y = 0; y < ROWS; y++) {
    const row = [];
    for (let x = 0; x < COLS; x++) row.push(EMPTY);
    grid.push(row);
  }
  visitOrder = [];
  maxStep = 0;
  els.stepRange.max = 0;
  els.stepRange.value = 0;
  els.stepRange.disabled = true;
  els.stepLabel.textContent = '0 / 0';
}

/* =========================================================
   Отрисовка Canvas по grid
   ========================================================= */
function drawGrid(limitStep = Infinity) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // фон
  ctx.fillStyle = '#fafbff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // сетка
  ctx.strokeStyle = '#eef0f4';
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(x * CELL, 0);
    ctx.lineTo(x * CELL, ROWS * CELL);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * CELL);
    ctx.lineTo(COLS * CELL, y * CELL);
    ctx.stroke();
  }

  // клетки
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const v = grid[y][x];
      if (v === BORDER) {
        ctx.fillStyle = '#111827';
      } else if (v === FILLED) {
        ctx.fillStyle = '#93c5fd';
      } else {
        continue;
      }
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
  }

  // пошаговый режим: показываем только посещённые до limitStep
  if (limitStep !== Infinity) {
    ctx.fillStyle = '#f59e0b';
    for (const p of visitOrder) {
      if (p.step > limitStep) break;
      ctx.fillRect(p.x * CELL, p.y * CELL, CELL, CELL);
    }
  }
}

/* =========================================================
   Построение контура
   ========================================================= */
function buildPolygon(type) {
  initGrid();
  currentPolygon = [];

  const shapes = {
    rect: [
      { x: 5, y: 5 }, { x: 25, y: 5 },
      { x: 25, y: 20 }, { x: 5, y: 20 }
    ],
    triangle: [
      { x: 20, y: 3 }, { x: 35, y: 25 }, { x: 5, y: 25 }
    ],
    convex5: [
      { x: 20, y: 3 }, { x: 33, y: 12 }, { x: 28, y: 25 },
      { x: 12, y: 25 }, { x: 7, y: 12 }
    ],
    concave: [
      { x: 5, y: 5 }, { x: 30, y: 5 }, { x: 30, y: 15 },
      { x: 18, y: 15 }, { x: 18, y: 25 }, { x: 5, y: 25 }
    ],
    horizontal: [
      { x: 5, y: 5 }, { x: 30, y: 5 }, { x: 30, y: 10 },
      { x: 15, y: 10 }, { x: 15, y: 22 }, { x: 5, y: 22 }
    ],
    open: [
      { x: 5, y: 5 }, { x: 30, y: 5 }, { x: 30, y: 20 }, { x: 5, y: 20 }
      // нет замыкающего ребра (5,20) -> (5,5)
    ]
  };

  const pts = shapes[type] || shapes.convex5;
  currentPolygon = pts.map(p => ({ ...p }));

  const closed = type === 'open' ? false : true;
  drawEdges(currentPolygon, closed);
  drawGrid();
}

/* =========================================================
   Брезенхем для рёбер (логическая сетка)
   ========================================================= */
function drawEdges(points, closed) {
  const n = points.length;
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    bresenham(a.x, a.y, b.x, b.y);
  }
}

function bresenham(x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0);
  let dy = Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1;
  let sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    if (x0 >= 0 && x0 < COLS && y0 >= 0 && y0 < ROWS) {
      grid[y0][x0] = BORDER;
    }
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
}

/* =========================================================
   Flood Fill (4-связность, stack)
   ========================================================= */
function floodFill(startX, startY) {
  visitOrder = [];
  maxStep = 0;

  if (
    startX < 0 || startX >= COLS ||
    startY < 0 || startY >= ROWS ||
    grid[startY][startX] === BORDER
  ) {
    return 0;
  }

  const stack = [{ x: startX, y: startY }];
  const visited = new Set();
  let count = 0;

  while (stack.length > 0) {
    const { x, y } = stack.pop();

    if (x < 0 || x >= COLS || y < 0 || y >= ROWS) continue;
    const key = y * COLS + x;
    if (visited.has(key)) continue;
    if (grid[y][x] === BORDER) continue;

    visited.add(key);
    grid[y][x] = FILLED;
    count++;
    visitOrder.push({ x, y, step: count });
    maxStep = count;

    stack.push({ x: x + 1, y });
    stack.push({ x: x - 1, y });
    stack.push({ x, y: y + 1 });
    stack.push({ x, y: y - 1 });
  }

  els.stepRange.max = maxStep;
  els.stepRange.value = maxStep;
  els.stepRange.disabled = maxStep === 0;
  els.stepLabel.textContent = `${maxStep} / ${maxStep}`;

  return count;
}

/* =========================================================
   Scanline Fill
   ========================================================= */
function getIntersections(points, y) {
  const xs = [];
  const n = points.length;

  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];

    if (a.y === b.y) continue; // горизонтальное ребро пропускаем

    const yMin = Math.min(a.y, b.y);
    const yMax = Math.max(a.y, b.y);

    if (y < yMin || y >= yMax) continue; // правило: [min, max)

    const x = a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y);
    xs.push(x);
  }

  xs.sort((a, b) => a - b);
  return xs;
}

function scanlineFill(points) {
  let count = 0;

  for (let y = 0; y < ROWS; y++) {
    const xs = getIntersections(points, y);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const xStart = Math.ceil(xs[i]);
      const xEnd = Math.floor(xs[i + 1]);
      for (let x = xStart; x <= xEnd; x++) {
        if (x < 0 || x >= COLS) continue;
        if (grid[y][x] === BORDER) continue;
        if (grid[y][x] !== FILLED) {
          grid[y][x] = FILLED;
          count++;
        }
      }
    }
  }

  return count;
}

/* =========================================================
   Обработчики
   ========================================================= */
els.buildBtn.addEventListener('click', () => {
  buildPolygon(els.polySelect.value);
});

els.clearBtn.addEventListener('click', () => {
  initGrid();
  buildPolygon(els.polySelect.value);
});

els.fillBtn.addEventListener('click', () => {
  const mode = document.querySelector('input[name="mode"]:checked').value;

  if (mode === 'flood') {
    // стартовая точка: клик по Canvas; если не было — берём центр окна
    if (!els.fillBtn.dataset.startX) {
      // ищем внутреннюю точку по центру
      const sx = Math.floor(COLS / 2);
      const sy = Math.floor(ROWS / 2);
      const n = floodFill(sx, sy);
      console.log('Flood fill закрашено:', n);
      drawGrid();
      return;
    }
    const sx = +els.fillBtn.dataset.startX;
    const sy = +els.fillBtn.dataset.startY;
    const n = floodFill(sx, sy);
    console.log('Flood fill закрашено:', n);
    drawGrid();
  } else {
    const n = scanlineFill(currentPolygon);
    console.log('Scanline закрашено:', n);
    drawGrid();
  }
  lastFillMethod = mode;
});

els.scanBtn.addEventListener('click', () => {
  const y = +els.scanY.value;
  if (y < 0 || y >= ROWS) {
    els.scanInfo.textContent = `y должно быть в диапазоне 0..${ROWS - 1}`;
    return;
  }
  const xs = getIntersections(currentPolygon, y);
  const intervals = [];
  for (let i = 0; i + 1 < xs.length; i += 2) {
    intervals.push(`[${Math.ceil(xs[i])}..${Math.floor(xs[i + 1])}]`);
  }
  els.scanInfo.textContent =
    `y = ${y}\n` +
    `X: ${xs.map(v => v.toFixed(1)).join(', ') || '—'}\n` +
    `fill: ${intervals.join(', ') || '—'}`;
});

els.stepRange.addEventListener('input', () => {
  const step = +els.stepRange.value;
  els.stepLabel.textContent = `${step} / ${maxStep}`;
  drawGrid(step);
});

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = Math.floor((e.clientX - rect.left) * scaleX / CELL);
  const y = Math.floor((e.clientY - rect.top) * scaleY / CELL);
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return;

  els.fillBtn.dataset.startX = x;
  els.fillBtn.dataset.startY = y;
  console.log(`Стартовая точка Flood Fill: (${x}, ${y})`);
});

els.compareBtn.addEventListener('click', () => {
  if (!currentPolygon.length) return;

  const RUNS = 10;

  // Flood Fill: ищем внутреннюю точку
  let seed = null;
  for (let y = 0; y < ROWS && !seed; y++) {
    for (let x = 0; x < COLS && !seed; x++) {
      if (grid[y][x] === EMPTY) seed = { x, y };
    }
  }
  if (!seed) {
    els.compareResult.textContent = 'Нет свободной внутренней точки.';
    return;
  }

  // Flood
  let floodPixels = 0;
  let floodSteps = 0;
  const t0 = performance.now();
  for (let i = 0; i < RUNS; i++) {
    // сброс только заливки, контур оставляем
    resetFillOnly();
    floodPixels = floodFill(seed.x, seed.y);
    floodSteps = maxStep;
  }
  const tFlood = (performance.now() - t0) / RUNS;

  // Scanline
  let scanPixels = 0;
  const t1 = performance.now();
  for (let i = 0; i < RUNS; i++) {
    resetFillOnly();
    scanPixels = scanlineFill(currentPolygon);
  }
  const tScan = (performance.now() - t1) / RUNS;

  resetFillOnly();
  drawGrid();

  els.compareResult.textContent =
    `Метод        | Пикселей | Шагов | Среднее время (${RUNS} запусков)\n` +
    `Flood Fill   | ${floodPixels}      | ${floodSteps}    | ${tFlood.toFixed(3)} мс\n` +
    `Scanline     | ${scanPixels}      | —     | ${tScan.toFixed(3)} мс\n` +
    `\nСтартовая точка Flood Fill: (${seed.x}, ${seed.y})`;
});

function resetFillOnly() {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (grid[y][x] === FILLED) grid[y][x] = EMPTY;
    }
  }
}

/* =========================================================
   Старт
   ========================================================= */
buildPolygon('convex5');