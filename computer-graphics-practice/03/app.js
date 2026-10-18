'use strict';

/* =========================================================
   Canvas и putPixel
   ========================================================= */

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const PIXEL_SIZE = 8; // размер "пикселя" в экранных координатах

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

/**
 * Рисует один "пиксель" в логических координатах (px, py).
 * Логическая координата совпадает с индексом клетки сетки.
 */
function putPixel(px, py, color = '#1f2430') {
  if (px < 0 || py < 0) return;
  if (px * PIXEL_SIZE >= canvas.width) return;
  if (py * PIXEL_SIZE >= canvas.height) return;

  ctx.fillStyle = color;
  ctx.fillRect(
    px * PIXEL_SIZE,
    py * PIXEL_SIZE,
    PIXEL_SIZE,
    PIXEL_SIZE
  );
}

/* =========================================================
   Симметрия: одна точка → восемь
   ========================================================= */

function plot8(cx, cy, x, y, color = '#1f2430') {
  putPixel(cx + x, cy + y, color);
  putPixel(cx + y, cy + x, color);
  putPixel(cx - x, cy + y, color);
  putPixel(cx - y, cy + x, color);
  putPixel(cx + x, cy - y, color);
  putPixel(cx + y, cy - x, color);
  putPixel(cx - x, cy - y, color);
  putPixel(cx - y, cy - x, color);
}

/* =========================================================
   Алгоритм средней точки
   ========================================================= */

/**
 * Строит окружность по алгоритму средней точки.
 * Возвращает массив шагов для таблицы:
 *   { step, x, y, dBefore, branch, dAfter }
 */
function circleMidpoint(cx, cy, r, highlightSymmetry = false) {
  const steps = [];

  let x = 0;
  let y = r;
  let d = 1 - r;
  let step = 0;

  while (x <= y) {
    const dBefore = d;

    // Цвет текущего шага
    let color = '#1f2430';
    if (highlightSymmetry) {
      // чередуем оттенки по шагам, чтобы соседние шаги отличались
      const palette = ['#1f2430', '#2563eb', '#dc2626', '#059669', '#7c3aed'];
      color = palette[step % palette.length];
    }

    plot8(cx, cy, x, y, color);

    let branch;
    if (d < 0) {
      branch = 'E';
      d += 2 * x + 3;
    } else {
      branch = 'SE';
      d += 2 * (x - y) + 5;
      y -= 1;
    }

    steps.push({
      step,
      x,
      y: branch === 'SE' ? y + 1 : y, // y до уменьшения — для наглядности
      dBefore,
      branch,
      dAfter: d
    });

    x += 1;
    step += 1;
  }

  return steps;
}

/* =========================================================
   Альтернативный способ: y = round(sqrt(r² - x²))
   ========================================================= */

function circleFormula(cx, cy, r, color = '#dc2626') {
  for (let x = 0; x <= Math.floor(r / Math.SQRT2); x += 1) {
    const y = Math.round(Math.sqrt(r * r - x * x));
    plot8(cx, cy, x, y, color);
  }
}

/* =========================================================
   Таблица шагов
   ========================================================= */

const tableBody = document.querySelector('#steps-table tbody');

function renderStepsTable(steps) {
  tableBody.innerHTML = '';

  const fragment = document.createDocumentFragment();

  steps.forEach(s => {
    const tr = document.createElement('tr');

    const cells = [
      s.step,
      s.x,
      s.y,
      s.dBefore,
      s.branch,
      s.dAfter
    ];

    cells.forEach(value => {
      const td = document.createElement('td');
      td.textContent = value;
      tr.appendChild(td);
    });

    fragment.appendChild(tr);
  });

  tableBody.appendChild(fragment);
}

/* =========================================================
   Валидация
   ========================================================= */

const errorEl = document.getElementById('error-msg');

function showError(message) {
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function hideError() {
  errorEl.textContent = '';
  errorEl.hidden = true;
}

function fitsInCanvas(cx, cy, r) {
  const maxX = Math.floor(canvas.width / PIXEL_SIZE) - 1;
  const maxY = Math.floor(canvas.height / PIXEL_SIZE) - 1;

  return (
    cx - r >= 0 &&
    cy - r >= 0 &&
    cx + r <= maxX &&
    cy + r <= maxY
  );
}

/* =========================================================
   Запуск построения
   ========================================================= */

const cxInput = document.getElementById('cx-input');
const cyInput = document.getElementById('cy-input');
const rInput = document.getElementById('r-input');
const symmetryCheckbox = document.getElementById('symmetry-mode');

function build() {
  hideError();

  const cx = Number(cxInput.value);
  const cy = Number(cyInput.value);
  const r = Number(rInput.value);

  if (!Number.isInteger(cx) || !Number.isInteger(cy) || !Number.isInteger(r)) {
    showError('cx, cy и r должны быть целыми числами.');
    return;
  }

  if (r <= 0) {
    showError('Радиус должен быть больше нуля.');
    return;
  }

  if (!fitsInCanvas(cx, cy, r)) {
    showError(
      'Окружность выходит за границы логического Canvas. ' +
      'Уменьшите радиус или сдвиньте центр.'
    );
    return;
  }

  clearCanvas();

  const highlight = symmetryCheckbox.checked;
  const steps = circleMidpoint(cx, cy, r, highlight);

  // Отмечаем центр
  putPixel(cx, cy, '#9ca3af');

  renderStepsTable(steps);
}

/* =========================================================
   Обработчики
   ========================================================= */

document.getElementById('build-btn').addEventListener('click', build);

document.getElementById('clear-btn').addEventListener('click', () => {
  hideError();
  tableBody.innerHTML = '';
  clearCanvas();
});

/* =========================================================
   Старт
   ========================================================= */

clearCanvas();
build();