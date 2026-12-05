'use strict';

/* =========================================================
   Canvas и контекст
   ========================================================= */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const width = canvas.width;
const height = canvas.height;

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
  diagInfo: document.getElementById('diag-info')
};

/* =========================================================
   Модели (вершины + треугольники)
   ========================================================= */
const MODELS = {
  cube: {
    vertices: [
      { x: -1, y: -1, z: -1 }, { x:  1, y: -1, z: -1 },
      { x:  1, y:  1, z: -1 }, { x: -1, y:  1, z: -1 },
      { x: -1, y: -1, z:  1 }, { x:  1, y: -1, z:  1 },
      { x:  1, y:  1, z:  1 }, { x: -1, y:  1, z:  1 }
    ],
    quads: [
      [0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4],
      [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]
    ],
    colors: [
      [220, 100, 100], [100, 220, 100], [100, 100, 220],
      [220, 220, 100], [100, 220, 220], [220, 100, 220]
    ],
    edges: [
      [0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]
    ]
  },
  pyramid: {
    vertices: [
      { x:  0, y: -1, z:  0 }, // 0 вершина
      { x: -1, y:  1, z: -1 }, // 1
      { x:  1, y:  1, z: -1 }, // 2
      { x:  1, y:  1, z:  1 }, // 3
      { x: -1, y:  1, z:  1 }  // 4
    ],
    quads: [
      [1, 2, 3, 4] // основание
    ],
    triangles: [
      [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1]
    ],
    colors: [
      [220, 100, 100], // основание - красный
      [100, 220, 100], // грань 1 - зелёный
      [100, 100, 220], // грань 2 - синий
      [220, 220, 100], // грань 3 - жёлтый
      [220, 100, 220]  // грань 4 - фиолетовый
    ],
    edges: [
      [0,1],[0,2],[0,3],[0,4],[1,2],[2,3],[3,4],[4,1]
    ]
  }
};

let model = MODELS.cube;

/* =========================================================
   Матрицы 4×4
   ========================================================= */
function translation3D(tx, ty, tz) {
  return [[1,0,0,tx],[0,1,0,ty],[0,0,1,tz],[0,0,0,1]];
}
function scaling3D(sx, sy, sz) {
  return [[sx,0,0,0],[0,sy,0,0],[0,0,sz,0],[0,0,0,1]];
}
function rotationX(deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[1,0,0,0],[0,c,-s,0],[0,s,c,0],[0,0,0,1]];
}
function rotationY(deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[c,0,s,0],[0,1,0,0],[-s,0,c,0],[0,0,0,1]];
}
function rotationZ(deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[c,-s,0,0],[s,c,0,0],[0,0,1,0],[0,0,0,1]];
}
function multiply4(a, b) {
  const r = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
  for (let i=0; i<4; i++) for (let j=0; j<4; j++) for (let k=0; k<4; k++) r[i][j] += a[i][k]*b[k][j];
  return r;
}
function transform3D(m, p) {
  const v = [p.x, p.y, p.z, 1], r = [0,0,0,0];
  for (let i=0; i<4; i++) for (let j=0; j<4; j++) r[i] += m[i][j]*v[j];
  return { x: r[0], y: r[1], z: r[2], w: r[3] };
}

/* =========================================================
   Проекции и отсечение
   ========================================================= */
function projectOrtho(p, width, height, scale) {
  return { x: width/2 + p.x*scale, y: height/2 - p.y*scale, z: p.z };
}
function projectPerspective(p, width, height, focal) {
  if (p.z <= 0) return null;
  return { x: width/2 + focal*p.x/p.z, y: height/2 - focal*p.y/p.z, z: p.z };
}

function cutNear(a, b, near) {
  const t = (near - a.z) / (b.z - a.z);
  return { x: a.x + t*(b.x-a.x), y: a.y + t*(b.y-a.y), z: near };
}

function clipPolygonNear(vertices, near) {
  const out = [];
  for (let i=0; i<vertices.length; i++) {
    const a = vertices[i], b = vertices[(i+1)%vertices.length];
    const inA = a.z >= near, inB = b.z >= near;
    if (inA && inB) out.push(b);
    else if (inA && !inB) out.push(cutNear(a, b, near));
    else if (!inA && inB) out.push(cutNear(a, b, near), b);
  }
  return out;
}

function triangulateFan(points) {
  const res = [];
  for (let i=1; i+1 < points.length; i++) res.push([points[0], points[i], points[i+1]]);
  return res;
}

/* =========================================================
   Растеризация
   ========================================================= */
function edge(a, b, p) {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
}
function barycentric(a, b, c, p) {
  const area = edge(a, b, c);
  if (Math.abs(area) < 1e-12) return null;
  const wa = edge(b, c, p) / area;
  const wb = edge(c, a, p) / area;
  const wc = edge(a, b, p) / area;
  return { wa, wb, wc };
}

function depthAt(w, a, b, c, persp) {
  if (!persp) return w.wa*a.z + w.wb*b.z + w.wc*c.z;
  const invZ = w.wa/a.z + w.wb/b.z + w.wc/c.z;
  return 1 / invZ;
}

function rasterTriangle(a, b, c, color, image, depthBuffer, isPersp) {
  const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
  const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
  const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
  const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));

  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const w = barycentric(a, b, c, { x: x + 0.5, y: y + 0.5 });
      if (!w) return;
      if (w.wa < -1e-9 || w.wb < -1e-9 || w.wc < -1e-9) continue;

      const z = depthAt(w, a, b, c, isPersp);
      if (!Number.isFinite(z) || z <= 0) continue;

      const idx = y * width + x;
      if (z < depthBuffer[idx]) {
        depthBuffer[idx] = z;
        const offset = 4 * idx;
        image.data[offset]     = color[0];
        image.data[offset + 1] = color[1];
        image.data[offset + 2] = color[2];
        image.data[offset + 3] = 255;
      }
    }
  }
}

/* =========================================================
   Основная логика
   ========================================================= */
function buildModelMatrix() {
  const ax = +els.angleX.value, ay = +els.angleY.value, az = +els.angleZ.value;
  const s = +els.scale.value, tz = +els.tz.value;

  const S = scaling3D(s/100, s/100, s/100);
  const Rx = rotationX(ax), Ry = rotationY(ay), Rz = rotationZ(az);
  const T = translation3D(0, 0, tz);

  return multiply4(T, multiply4(Rz, multiply4(Ry, multiply4(Rx, S))));
}

function drawWireframe(points3D, isPersp, focal, scale) {
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2;

  // Рисуем рёбра, которые уже заданы в модели
  model.edges.forEach(([i1, i2]) => {
    let a = points3D[i1];
    let b = points3D[i2];

    // Отсечение по near для двух точек
    if (a.z < 0.1 && b.z < 0.1) return;
    if (a.z < 0.1) {
      const t = (0.1 - a.z) / (b.z - a.z);
      a = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: 0.1 };
    } else if (b.z < 0.1) {
      const t = (0.1 - b.z) / (a.z - b.z);
      b = { x: b.x + t * (a.x - b.x), y: b.y + t * (a.y - b.y), z: 0.1 };
    }

    const pa = isPersp ? projectPerspective(a, width, height, focal) : projectOrtho(a, width, height, scale);
    const pb = isPersp ? projectPerspective(b, width, height, focal) : projectOrtho(b, width, height, scale);

    if (pa && pb) {
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  });

  els.diagInfo.textContent = 'Режим: Каркас';
}

function drawSolid(points3D, isPersp, focal, scale) {
  const image = ctx.createImageData(width, height);
  const depthBuffer = new Float64Array(width * height);
  depthBuffer.fill(Infinity);
  
  for (let i = 0; i < image.data.length; i += 4) {
    image.data[i] = 250;
    image.data[i+1] = 251;
    image.data[i+2] = 255;
    image.data[i+3] = 255;
  }

  let triCount = 0;
  let allTriangles = [];

  if (model.triangles) {
    model.triangles.forEach((tri, i) => {
      const color = model.colors[i + 1] || [150, 150, 150]; 
      allTriangles.push({ indices: tri, color });
    });
  }

  model.quads.forEach((quad, i) => {
    const tris = [[quad[0],quad[1],quad[2]], [quad[0],quad[2],quad[3]]];
    const color = model.colors[i] || [150, 150, 150];
    tris.forEach(t => allTriangles.push({ indices: t, color }));
  });

  for (const tri of allTriangles) {
    const v0 = points3D[tri.indices[0]];
    const v1 = points3D[tri.indices[1]];
    const v2 = points3D[tri.indices[2]];

    const clipped = clipPolygonNear([v0, v1, v2], 0.1);
    if (clipped.length < 3) continue;

    const tris = triangulateFan(clipped);

    for (const t of tris) {
      const pa = isPersp ? projectPerspective(t[0], width, height, focal) : projectOrtho(t[0], width, height, scale);
      const pb = isPersp ? projectPerspective(t[1], width, height, focal) : projectOrtho(t[1], width, height, scale);
      const pc = isPersp ? projectPerspective(t[2], width, height, focal) : projectOrtho(t[2], width, height, scale);

      if (!pa || !pb || !pc) continue;
      rasterTriangle(pa, pb, pc, tri.color, image, depthBuffer, isPersp);
      triCount++;
    }
  }

  ctx.putImageData(image, 0, 0);
  els.diagInfo.textContent = `Режим: Закраска\nОбработано треугольников: ${triCount}\nРазмер буфера: ${width}x${height}`;
}

/* =========================================================
   Обновление
   ========================================================= */
function render() {
  const M = buildModelMatrix();
  const points3D = model.vertices.map(v => transform3D(M, v));
  const isPersp = document.querySelector('input[name="proj"]:checked').value === 'persp';
  const focal = +els.focal.value;
  const scale = +els.scale.value;
  const mode = document.querySelector('input[name="render-mode"]:checked').value;

  if (mode === 'wireframe') {
    drawWireframe(points3D, isPersp, focal, scale);
  } else {
    drawSolid(points3D, isPersp, focal, scale);
  }
}

/* =========================================================
   Обработчики
   ========================================================= */
function updateLabels() {
  els.angleXVal.textContent = `${els.angleX.value}°`;
  els.angleYVal.textContent = `${els.angleY.value}°`;
  els.angleZVal.textContent = `${els.angleZ.value}°`;
}

els.modelSelect.addEventListener('change', () => {
  model = MODELS[els.modelSelect.value] || MODELS.cube;
  render();
});

document.querySelectorAll('input').forEach(inp => {
  if (inp.type === 'range' || inp.type === 'number') {
    inp.addEventListener('input', () => {
      updateLabels();
      render();
    });
  } else if (inp.type === 'radio') {
    inp.addEventListener('change', render);
  }
});

els.resetBtn.addEventListener('click', () => {
  els.angleX.value = 20; els.angleY.value = 30; els.angleZ.value = 0;
  els.scale.value = 100;
  els.tz.value = 5;
  els.focal.value = 200;
  document.querySelector('input[name="render-mode"][value="solid"]').checked = true;
  document.querySelector('input[name="proj"][value="ortho"]').checked = true;
  updateLabels();
  render();
});

updateLabels();
render();