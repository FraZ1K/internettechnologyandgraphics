// ===== Утилиты =====

function makePixelList() {
  return {
    pixels: [],
    add(x, y) { this.pixels.push([x, y]); }
  };
}

// ===== Часть 1: два алгоритма =====

function lineDDA(x1, y1, x2, y2, out) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));

  if (steps === 0) { out.add(x1, y1); return; }

  const xStep = dx / steps;
  const yStep = dy / steps;

  let x = x1, y = y1;
  for (let i = 0; i <= steps; i++) {
    out.add(Math.round(x), Math.round(y));
    x += xStep;
    y += yStep;
  }
}

function lineBresenham(x1, y1, x2, y2, out, trace) {
  let x = x1, y = y1;
  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);
  const sx = x1 < x2 ? 1 : -1;
  const sy = y1 < y2 ? 1 : -1;
  let error = dx - dy;
  let step = 0;

  while (true) {
    out.add(x, y);

    if (trace) {
      trace.push({
        step: ++step, x, y,
        error, error2: 2 * error,
        dx: 0, dy: 0, errorAfter: error
      });
    }

    if (x === x2 && y === y2) break;

    const error2 = 2 * error;
    let changedX = 0, changedY = 0;

    if (error2 > -dy) { error -= dy; x += sx; changedX = sx; }
    if (error2 <  dx) { error += dx; y += sy; changedY = sy; }

    if (trace) {
      const last = trace[trace.length - 1];
      last.dx = changedX;
      last.dy = changedY;
      last.errorAfter = error;
    }
  }
}

// ===== DOM =====

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const pixelsEl = document.getElementById('pixels');
const traceBody = document.querySelector('#trace tbody');
const compareEl = document.getElementById('compareResult');
const benchEl = document.getElementById('benchResult');

let scale = 20, originX = 0, originY = 0;

function setupGrid(v) {
  scale = v;
  originX = Math.floor(canvas.width / scale / 2);
  originY = Math.floor(canvas.height / scale / 2);
}

function toCanvas(cx, cy) {
  return {
    px: (cx + originX) * scale,
    py: canvas.height - (cy + originY) * scale
  };
}

function clearCanvas() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#eee';
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += scale) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += scale) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
  }

  const o = toCanvas(0, 0);
  ctx.strokeStyle = '#bbb';
  ctx.beginPath();
  ctx.moveTo(0, o.py); ctx.lineTo(canvas.width, o.py);
  ctx.moveTo(o.px, 0); ctx.lineTo(o.px, canvas.height);
  ctx.stroke();
}

function drawPixels(pixels, color = '#1e6fd9') {
  ctx.fillStyle = color;
  for (const [x, y] of pixels) {
    const { px, py } = toCanvas(x, y);
    ctx.fillRect(px + 1, py + 1, scale - 2, scale - 2);
  }
}

function renderPixelList(pixels) {
  pixelsEl.innerHTML = '';
  for (const [x, y] of pixels) {
    const li = document.createElement('li');
    li.textContent = `(${x}, ${y})`;
    pixelsEl.appendChild(li);
  }
}

function renderTrace(trace) {
  traceBody.innerHTML = '';
  if (!trace || !trace.length) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td colspan="8">—</td>';
    traceBody.appendChild(tr);
    return;
  }
  for (const row of trace) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${row.step}</td>
      <td>${row.x}</td>
      <td>${row.y}</td>
      <td>${row.error}</td>
      <td>${row.error2}</td>
      <td>${row.dx === 0 ? '—' : (row.dx > 0 ? '+1' : '−1')}</td>
      <td>${row.dy === 0 ? '—' : (row.dy > 0 ? '+1' : '−1')}</td>
      <td>${row.errorAfter}</td>
    `;
    traceBody.appendChild(tr);
  }
}

// ===== Основное построение =====

function readInputs() {
  return {
    x1: parseInt(document.getElementById('x1').value, 10),
    y1: parseInt(document.getElementById('y1').value, 10),
    x2: parseInt(document.getElementById('x2').value, 10),
    y2: parseInt(document.getElementById('y2').value, 10),
    algo: document.getElementById('algo').value,
    scale: parseInt(document.getElementById('scale').value, 10)
  };
}

function draw() {
  const { x1, y1, x2, y2, algo, scale: s } = readInputs();
  setupGrid(s);

  const out = makePixelList();
  let trace = null;

  if (algo === 'bresenham') {
    trace = [];
    lineBresenham(x1, y1, x2, y2, out, trace);
  } else {
    lineDDA(x1, y1, x2, y2, out);
  }

  clearCanvas();
  drawPixels(out.pixels);
  renderPixelList(out.pixels);
  renderTrace(trace);
}

// ===== Часть 5: сравнение =====

function compare() {
  const { x1, y1, x2, y2 } = readInputs();

  const a = makePixelList();
  const b = makePixelList();
  lineDDA(x1, y1, x2, y2, a);
  lineBresenham(x1, y1, x2, y2, b);

  const setA = new Set(a.pixels.map(p => p.join(',')));
  const setB = new Set(b.pixels.map(p => p.join(',')));

  const onlyA = a.pixels.filter(p => !setB.has(p.join(',')));
  const onlyB = b.pixels.filter(p => !setA.has(p.join(',')));

  let text = `ЦДА:       ${a.pixels.length} пикселей\n`;
  text += `Брезенхем: ${b.pixels.length} пикселей\n\n`;

  if (!onlyA.length && !onlyB.length) {
    text += 'Наборы пикселей совпадают.';
  } else {
    text += 'Отличия:\n';
    if (onlyA.length) text += `  только в ЦДА:       ${onlyA.map(p => `(${p[0]},${p[1]})`).join(' ')}\n`;
    if (onlyB.length) text += `  только в Брезенхеме: ${onlyB.map(p => `(${p[0]},${p[1]})`).join(' ')}\n`;
  }

  compareEl.textContent = text;
}

// ===== Часть 6: бенчмарк =====

function bench() {
  const RUNS = 10;
  const LINES = 5000;

  const lines = [];
  for (let i = 0; i < LINES; i++) {
    lines.push([
      Math.floor(Math.random() * 200) - 100,
      Math.floor(Math.random() * 200) - 100,
      Math.floor(Math.random() * 200) - 100,
      Math.floor(Math.random() * 200) - 100
    ]);
  }

  function measure(fn) {
    const times = [];
    for (let r = 0; r < RUNS; r++) {
      const out = makePixelList();
      const t0 = performance.now();
      for (const [x1, y1, x2, y2] of lines) fn(x1, y1, x2, y2, out);
      const t1 = performance.now();
      times.push(t1 - t0);
    }
    return {
      avg: times.reduce((s, v) => s + v, 0) / times.length,
      min: Math.min(...times),
      max: Math.max(...times),
      times
    };
  }

  const dda = measure(lineDDA);
  const bre = measure(lineBresenham);

  benchEl.textContent =
    `Отрезков за прогон: ${LINES}, прогонов: ${RUNS}\n\n` +
    `ЦДА:\n` +
    `  среднее: ${dda.avg.toFixed(2)} мс\n` +
    `  мин/макс: ${dda.min.toFixed(2)} / ${dda.max.toFixed(2)} мс\n\n` +
    `Брезенхем:\n` +
    `  среднее: ${bre.avg.toFixed(2)} мс\n` +
    `  мин/макс: ${bre.min.toFixed(2)} / ${bre.max.toFixed(2)} мс\n\n` +
    `Все прогоны ЦДА:        ${dda.times.map(v => v.toFixed(2)).join(', ')}\n` +
    `Все прогоны Брезенхема: ${bre.times.map(v => v.toFixed(2)).join(', ')}`;
}

// ===== События и запуск =====

document.getElementById('draw').addEventListener('click', draw);
document.getElementById('compare').addEventListener('click', compare);
document.getElementById('bench').addEventListener('click', bench);

document.getElementById('random').addEventListener('click', () => {
  const r = (n) => Math.floor(Math.random() * (2 * n + 1)) - n;
  document.getElementById('x1').value = r(15);
  document.getElementById('y1').value = r(12);
  document.getElementById('x2').value = r(15);
  document.getElementById('y2').value = r(12);
  draw();
});

draw();