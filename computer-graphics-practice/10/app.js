'use strict';

/* =========================================================
   Модели (вершины + грани)
   ========================================================= */
const MODELS = {
  cube: {
    vertices: [
      { x: -1, y: -1, z: -1 }, { x: 1, y: -1, z: -1 },
      { x: 1, y: 1, z: -1 },  { x: -1, y: 1, z: -1 },
      { x: -1, y: -1, z: 1 },  { x: 1, y: -1, z: 1 },
      { x: 1, y: 1, z: 1 },   { x: -1, y: 1, z: 1 }
    ],
    edges: [
      [0,1],[1,2],[2,3],[3,0],
      [4,5],[5,6],[6,7],[7,4],
      [0,4],[1,5],[2,6],[3,7]
    ],
    quads: [
      [0, 3, 2, 1], [4, 5, 6, 7],
      [0, 1, 5, 4], [3, 7, 6, 2],
      [0, 4, 7, 3], [1, 2, 6, 5]
    ],
    colors: [
      [0, 255, 0], [0, 255, 0], [0, 255, 0],
      [0, 255, 0], [0, 255, 0], [0, 255, 0]
    ]
  },
  box: {
    vertices: [
      { x: -1.5, y: -0.7, z: -0.5 }, { x: 1.5, y: -0.7, z: -0.5 },
      { x: 1.5, y: 0.7, z: -0.5 },   { x: -1.5, y: 0.7, z: -0.5 },
      { x: -1.5, y: -0.7, z: 0.5 },  { x: 1.5, y: -0.7, z: 0.5 },
      { x: 1.5, y: 0.7, z: 0.5 },    { x: -1.5, y: 0.7, z: 0.5 }
    ],
    edges: [
      [0,1],[1,2],[2,3],[3,0],
      [4,5],[5,6],[6,7],[7,4],
      [0,4],[1,5],[2,6],[3,7]
    ],
    quads: [
      [0, 3, 2, 1], [4, 5, 6, 7],
      [0, 1, 5, 4], [3, 7, 6, 2],
      [0, 4, 7, 3], [1, 2, 6, 5]
    ],
    colors: [
      [0, 255, 0], [0, 255, 0], [0, 255, 0],
      [0, 255, 0], [0, 255, 0], [0, 255, 0]
    ]
  },
  pyramid: {
    vertices: [
      { x: -1, y: -1, z: -1 }, { x: 1, y: -1, z: -1 },
      { x: 1, y: -1, z: 1 },   { x: -1, y: -1, z: 1 },
      { x: 0, y: 1.2, z: 0 }
    ],
    edges: [
      [0,1],[1,2],[2,3],[3,0],
      [0,4],[1,4],[2,4],[3,4]
    ],
    quads: [[0, 1, 2, 3]],
    triangles: [
      [0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0]
    ],
    colors: [
      [220, 100, 100], // основание
      [100, 220, 100], [100, 100, 220], [220, 220, 100], [220, 100, 220]
    ]
  }
};

/* =========================================================
   Векторная математика
   ========================================================= */
function sub(a, b) { return { x: a.x-b.x, y: a.y-b.y, z: a.z-b.z }; }
function add(a, b) { return { x: a.x+b.x, y: a.y+b.y, z: a.z+b.z }; }
function scaleV(v, k) { return { x: v.x*k, y: v.y*k, z: v.z*k }; }
function dot(a, b) { return a.x*b.x + a.y*b.y + a.z*b.z; }
function cross(a, b) {
  return {
    x: a.y*b.z - a.z*b.y,
    y: a.z*b.x - a.x*b.z,
    z: a.x*b.y - a.y*b.x
  };
}
function len(v) { return Math.hypot(v.x, v.y, v.z); }
function normalize(v) {
  const d = len(v);
  return d < 1e-12 ? null : { x: v.x/d, y: v.y/d, z: v.z/d };
}
function faceNormal(a, b, c) {
  return normalize(cross(sub(b, a), sub(c, a)));
}

// Усреднение нормалей для сглаженного Gouraud
function averagedNormals(vertices, triangles) {
  const sums = vertices.map(() => ({ x:0, y:0, z:0 }));
  for (const [ia, ib, ic] of triangles) {
    const n = cross(sub(vertices[ib], vertices[ia]), sub(vertices[ic], vertices[ia]));
    for (const id of [ia, ib, ic]) {
      sums[id].x += n.x; sums[id].y += n.y; sums[id].z += n.z;
    }
  }
  return sums.map(normalize);
}

/* =========================================================
   Матрицы
   ========================================================= */
function translation3D(tx, ty, tz) {
  return [[1,0,0,tx],[0,1,0,ty],[0,0,1,tz],[0,0,0,1]];
}
function scaling3D(sx, sy, sz) {
  return [[sx,0,0,0],[0,sy,0,0],[0,0,sz,0],[0,0,0,1]];
}
function rotationX(d) {
  const r=d*Math.PI/180, c=Math.cos(r), s=Math.sin(r);
  return [[1,0,0,0],[0,c,-s,0],[0,s,c,0],[0,0,0,1]];
}
function rotationY(d) {
  const r=d*Math.PI/180, c=Math.cos(r), s=Math.sin(r);
  return [[c,0,s,0],[0,1,0,0],[-s,0,c,0],[0,0,0,1]];
}
function rotationZ(d) {
  const r=d*Math.PI/180, c=Math.cos(r), s=Math.sin(r);
  return [[c,-s,0,0],[s,c,0,0],[0,0,1,0],[0,0,0,1]];
}
function multiply4(a, b) {
  const r = Array.from({length:4},()=>[0,0,0,0]);
  for (let i=0;i<4;i++) for (let j=0;j<4;j++) for (let k=0;k<4;k++) r[i][j] += a[i][k]*b[k][j];
  return r;
}
function transform3D(m, p) {
  const v=[p.x,p.y,p.z,1], r=[0,0,0,0];
  for (let i=0;i<4;i++) for (let j=0;j<4;j++) r[i] += m[i][j]*v[j];
  return { x:r[0], y:r[1], z:r[2], w:r[3] };
}
function buildModelMatrix(s) {
  const T=translation3D(0,0,s.tz);
  const Rz=rotationZ(s.rz);
  const Ry=rotationY(s.ry);
  const Rx=rotationX(s.rx);
  const S=scaling3D(s.scale,s.scale,s.scale);
  return multiply4(T, multiply4(Rz, multiply4(Ry, multiply4(Rx, S))));
}

/* =========================================================
   Проекции и отсечение
   ========================================================= */
function projectPerspective(p, W, H, focal) {
  if (p.z <= 0) return null;
  return { x: W/2 + focal*p.x/p.z, y: H/2 - focal*p.y/p.z, z: p.z };
}
function projectOrtho(p, W, H, orthoScale) {
  return { x: W/2 + p.x*orthoScale, y: H/2 - p.y*orthoScale, z: p.z };
}

function cutNearWithAttr(a, b, near) {
  const t = (near - a.z) / (b.z - a.z);
  return {
    x: a.x + t*(b.x - a.x), y: a.y + t*(b.y - a.y), z: near,
    intensity: (a.intensity !== undefined && b.intensity !== undefined)
      ? a.intensity + t*(b.intensity - a.intensity) : undefined
  };
}
function clipPolygonNear(vertices, near = 0.1) {
  const out = [];
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    const a = vertices[i], b = vertices[(i+1)%n];
    const inA = a.z >= near, inB = b.z >= near;
    if (inA && inB) out.push(b);
    else if (inA && !inB) out.push(cutNearWithAttr(a, b, near));
    else if (!inA && inB) out.push(cutNearWithAttr(a, b, near), b);
  }
  return out;
}
function triangulateFan(pts) {
  const r = [];
  for (let i = 1; i + 1 < pts.length; i++) r.push([pts[0], pts[i], pts[i+1]]);
  return r;
}

/* =========================================================
   Освещение и закраска
   ========================================================= */
function lambert(n, l, ambient, strength) {
  const nn = normalize(n), ll = normalize(l);
  if (!nn || !ll) return ambient;
  const d = Math.max(0, dot(nn, ll));
  return Math.max(0, Math.min(1, ambient + strength*d));
}
function shadeColor(rgb, intensity) {
  return rgb.map(v => Math.round(Math.max(0, Math.min(255, v*intensity))));
}

function getModelTriangles(model) {
  if (model.triangles) return model.triangles;
  return model.quads.flatMap(([a,b,c,d]) => [[a,b,c],[a,c,d]]);
}

/* =========================================================
   Растеризация
   ========================================================= */
function putPixel(pixels, width, x, y, color) {
  const o = 4*(y*width + x);
  pixels[o] = color[0]; pixels[o+1] = color[1]; pixels[o+2] = color[2]; pixels[o+3] = 255;
}
function edgeFn(a, b, p) {
  return (b.x-a.x)*(p.y-a.y) - (b.y-a.y)*(p.x-a.x);
}
function barycentric(a, b, c, p) {
  const area = edgeFn(a, b, c);
  if (Math.abs(area) < 1e-12) return null;
  return { wa: edgeFn(b, c, p)/area, wb: edgeFn(c, a, p)/area, wc: edgeFn(a, b, p)/area };
}
function depthAt(w, a, b, c, perspective) {
  if (!perspective) return w.wa*a.z + w.wb*b.z + w.wc*c.z;
  const invZ = w.wa/a.z + w.wb/b.z + w.wc/c.z;
  return 1/invZ;
}
function intensityAt(w, a, b, c, perspective) {
  if (!perspective) return w.wa*a.intensity + w.wb*b.intensity + w.wc*c.intensity;
  const den = w.wa/a.z + w.wb/b.z + w.wc/c.z;
  if (den <= 0) return null;
  return (w.wa*a.intensity/a.z + w.wb*b.intensity/b.z + w.wc*c.intensity/c.z) / den;
}

function rasterTriangle(a, b, c, shading, perspective, image, depth, stats) {
  const W = image.width, H = image.height;
  const left = Math.max(0, Math.floor(Math.min(a.x,b.x,c.x)));
  const right = Math.min(W-1, Math.ceil(Math.max(a.x,b.x,c.x)));
  const top = Math.max(0, Math.floor(Math.min(a.y,b.y,c.y)));
  const bottom = Math.min(H-1, Math.ceil(Math.max(a.y,b.y,c.y)));
  const eps = 1e-9;

  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const w = barycentric(a, b, c, { x: x+0.5, y: y+0.5 });
      if (!w) return;
      if (w.wa < -eps || w.wb < -eps || w.wc < -eps) continue;

      const z = depthAt(w, a, b, c, perspective);
      if (!Number.isFinite(z) || z <= 0) continue;
      const idx = y*W + x;
      if (z >= depth[idx]) continue;

      let color;
      if (shading.mode === 'flat') {
        color = shading.color; 
      } else {
        const I = intensityAt(w, a, b, c, perspective);
        if (I === null) continue;
        color = shadeColor(shading.baseRgb, I);
      }
      depth[idx] = z;
      putPixel(image.data, W, x, y, color);
      stats.pixelsPassed++;
    }
  }
}

/* =========================================================
   Инициализация и UI
   ========================================================= */
const canvas = document.querySelector('#canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const image = ctx.createImageData(W, H);
const depthBuffer = new Float64Array(W*H);

const els = {
  model: document.querySelector('#model'),
  mode: document.querySelector('#mode'),
  proj: document.querySelector('#proj'),
  shading: document.querySelector('#shading'),
  normals: document.querySelector('#normals'),
  rx: document.querySelector('#rx'), ry: document.querySelector('#ry'), rz: document.querySelector('#rz'),
  scale: document.querySelector('#scale'), tz: document.querySelector('#tz'),
  focal: document.querySelector('#focal'), orthoScale: document.querySelector('#orthoScale'),
  baseColor: document.querySelector('#baseColor'),
  lx: document.querySelector('#lx'), ly: document.querySelector('#ly'), lz: document.querySelector('#lz'),
  ambient: document.querySelector('#ambient'), strength: document.querySelector('#strength'),
  play: document.querySelector('#play'), reset: document.querySelector('#reset'),
  stats: document.querySelector('#stats'),
  lightInfo: document.querySelector('#lightInfo')
};

const DEFAULTS = {
  model: 'cube', mode: 'filled', proj: 'persp',
  shading: 'flat', normals: 'hard',
  rx: 25, ry: 35, rz: 0, scale: 1, tz: 6,
  focal: 300, orthoScale: 120,
  baseColor: '#00FF00',
  lx: 0.5, ly: 0.7, lz: 0.5,
  ambient: 0.15, strength: 0.85
};

let state = { ...DEFAULTS };
let playing = false, lastTime = null;

function clearBuffers() {
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    px[i] = 245; px[i+1] = 245; px[i+2] = 245; px[i+3] = 255;
  }
  depthBuffer.fill(Infinity);
}

function drawScene() {
  clearBuffers();

  const model = MODELS[state.model];
  const M = buildModelMatrix(state);
  const points3D = model.vertices.map(v => transform3D(M, v));

  const projectFn = (p) => state.proj === 'persp'
    ? projectPerspective(p, W, H, state.focal)
    : projectOrtho(p, W, H, state.orthoScale);
  const perspective = state.proj === 'persp';
  const lightDir = { x: state.lx, y: state.ly, z: state.lz };
  const stats = { trianglesAfterClip: 0, pixelsPassed: 0 };

  // Предрасчет усредненных нормалей для Gouraud
  let vertexNormals = null;
  if (state.shading === 'gouraud' && state.normals === 'smooth') {
    const trisIndices = getModelTriangles(model);
    const localNormals = averagedNormals(model.vertices, trisIndices);
    const M3 = M.map(row => row.slice(0,3));
    vertexNormals = localNormals.map(n => {
      if (!n) return null;
      const tn = {
        x: M3[0][0]*n.x + M3[0][1]*n.y + M3[0][2]*n.z,
        y: M3[1][0]*n.x + M3[1][1]*n.y + M3[1][2]*n.z,
        z: M3[2][0]*n.x + M3[2][1]*n.y + M3[2][2]*n.z
      };
      return normalize(tn);
    });
  }

  if (state.mode === 'filled') {
    // Сначала рисуем грани (quads), чтобы у куба не было диагональных швов
    if (model.quads) {
      for (let q = 0; q < model.quads.length; q++) {
        const quad = model.quads[q];
        const baseColor = model.colors ? model.colors[q] : [200, 200, 200];

        const vA = points3D[quad[0]], vB = points3D[quad[1]], vC = points3D[quad[2]];
        const fn = faceNormal(vA, vB, vC);
        
        let shading;
        if (state.shading === 'flat') {
          const I = fn ? lambert(fn, lightDir, state.ambient, state.strength) : state.ambient;
          shading = { mode: 'flat', color: shadeColor(baseColor, I) };
          if (q === 0) updateLightInfo(fn, lightDir, I, shading.color, state);
        } else {
          // Gouraud для quads (разбиваем на треугольники с интенсивностями вершин)
          const triIndices = [[quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]];
          for (const tri of triIndices) {
            const t3 = tri.map(i => ({ ...points3D[i] }));
            if (state.normals === 'smooth' && vertexNormals) {
              t3[0].intensity = lambert(vertexNormals[tri[0]], lightDir, state.ambient, state.strength);
              t3[1].intensity = lambert(vertexNormals[tri[1]], lightDir, state.ambient, state.strength);
              t3[2].intensity = lambert(vertexNormals[tri[2]], lightDir, state.ambient, state.strength);
            } else {
              const I = lambert(fn, lightDir, state.ambient, state.strength);
              t3[0].intensity = I; t3[1].intensity = I; t3[2].intensity = I;
            }
            const clipped = clipPolygonNear(t3, 0.1);
            if (clipped.length < 3) continue;
            const subTris = triangulateFan(clipped);
            for (const [a3, b3, c3] of subTris) {
              const pa = projectFn(a3), pb = projectFn(b3), pc = projectFn(c3);
              if (!pa || !pb || !pc) continue;
              pa.intensity = a3.intensity; pb.intensity = b3.intensity; pc.intensity = c3.intensity;
              rasterTriangle(pa, pb, pc, { mode: 'gouraud', baseRgb: baseColor }, perspective, image, depthBuffer, stats);
              stats.trianglesAfterClip++;
            }
          }
          continue; // Пропускаем логику Flat для этой грани
        }

        // Flat: разбиваем quad на 2 треугольника
        const subTris = [[quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]];
        for (const tri of subTris) {
          const t3 = tri.map(i => ({ ...points3D[i] }));
          const clipped = clipPolygonNear(t3, 0.1);
          if (clipped.length < 3) continue;
          const fanTris = triangulateFan(clipped);
          for (const [a3, b3, c3] of fanTris) {
            const pa = projectFn(a3), pb = projectFn(b3), pc = projectFn(c3);
            if (!pa || !pb || !pc) continue;
            rasterTriangle(pa, pb, pc, shading, perspective, image, depthBuffer, stats);
            stats.trianglesAfterClip++;
          }
        }
      }
    }

    // Обрабатываем треугольники (для пирамиды)
    if (model.triangles) {
      for (let t = 0; t < model.triangles.length; t++) {
        const tri = model.triangles[t];
        const baseColor = model.colors ? model.colors[t + (model.quads ? model.quads.length : 0)] : [200, 200, 200];
        const vA = points3D[tri[0]], vB = points3D[tri[1]], vC = points3D[tri[2]];
        const fn = faceNormal(vA, vB, vC);
        
        const t3 = [{...vA}, {...vB}, {...vC}];
        let shading;

        if (state.shading === 'flat') {
          const I = fn ? lambert(fn, lightDir, state.ambient, state.strength) : state.ambient;
          shading = { mode: 'flat', color: shadeColor(baseColor, I) };
        } else {
          if (state.normals === 'smooth' && vertexNormals) {
            t3[0].intensity = lambert(vertexNormals[tri[0]], lightDir, state.ambient, state.strength);
            t3[1].intensity = lambert(vertexNormals[tri[1]], lightDir, state.ambient, state.strength);
            t3[2].intensity = lambert(vertexNormals[tri[2]], lightDir, state.ambient, state.strength);
          } else {
            const I = fn ? lambert(fn, lightDir, state.ambient, state.strength) : state.ambient;
            t3[0].intensity = I; t3[1].intensity = I; t3[2].intensity = I;
          }
          shading = { mode: 'gouraud', baseRgb: baseColor };
        }

        const clipped = clipPolygonNear(t3, 0.1);
        if (clipped.length < 3) continue;
        const subTris = triangulateFan(clipped);
        for (const [a3, b3, c3] of subTris) {
          const pa = projectFn(a3), pb = projectFn(b3), pc = projectFn(c3);
          if (!pa || !pb || !pc) continue;
          pa.intensity = a3.intensity; pb.intensity = b3.intensity; pc.intensity = c3.intensity;
          rasterTriangle(pa, pb, pc, shading, perspective, image, depthBuffer, stats);
          stats.trianglesAfterClip++;
        }
      }
    }
  }

  ctx.putImageData(image, 0, 0);

  if (state.mode === 'wire') {
    ctx.strokeStyle = '#1a5fb4';
    ctx.lineWidth = 1.5;
    for (const [i, j] of model.edges) {
      const cl = clipEdgeNear(points3D[i], points3D[j], 0.1);
      if (!cl) continue;
      const pa = projectFn(cl[0]), pb = projectFn(cl[1]);
      if (!pa || !pb) continue;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    }
    stats.trianglesAfterClip = 0;
    stats.pixelsPassed = 0;
  }

  els.stats.textContent =
    `Модель: ${state.model}   Режим: ${state.mode}   Проекция: ${state.proj}\n` +
    `Закраска: ${state.shading}   Нормали: ${state.normals}\n` +
    `Треугольников после отсечения: ${stats.trianglesAfterClip}\n` +
    `Пикселей прошло Z-тест: ${stats.pixelsPassed}`;
}

function clipEdgeNear(a, b, near = 0.1) {
  const inA = a.z >= near, inB = b.z >= near;
  if (!inA && !inB) return null;
  if (inA && inB) return [a, b];
  const t = (near - a.z) / (b.z - a.z);
  const cut = { x: a.x + t*(b.x-a.x), y: a.y + t*(b.y-a.y), z: near };
  return inA ? [a, cut] : [cut, b];
}

function updateLightInfo(n, L, intensity, rgb, s) {
  const nn = n ? normalize(n) : null;
  const ll = normalize(L);
  const ndotl = nn && ll ? Math.max(0, dot(nn, ll)) : 0;
  const lines = [
    `Нормаль грани N: ${nn ? `(${nn.x.toFixed(3)}, ${nn.y.toFixed(3)}, ${nn.z.toFixed(3)})` : '—'}`,
    `Направление света L: (${ll.x.toFixed(3)}, ${ll.y.toFixed(3)}, ${ll.z.toFixed(3)})`,
    `N · L: ${ndotl.toFixed(3)}`,
    `ambient = ${s.ambient}, strength = ${s.strength}`,
    `intensity = clamp(ambient + strength·N·L) = ${intensity.toFixed(3)}`,
    `RGB = (${rgb[0]}, ${rgb[1]}, ${rgb[2]})`
  ];
  els.lightInfo.textContent = lines.join('\n');
}

function readUI() {
  state.model = els.model.value;
  state.mode = els.mode.value;
  state.proj = els.proj.value;
  state.shading = els.shading.value;
  state.normals = els.normals.value;
  state.rx = +els.rx.value || 0;
  state.ry = +els.ry.value || 0;
  state.rz = +els.rz.value || 0;
  state.scale = Math.max(0.01, +els.scale.value || 1);
  state.tz = Math.max(0.5, +els.tz.value || 6);
  state.focal = Math.max(1, +els.focal.value || 300);
  state.orthoScale = Math.max(1, +els.orthoScale.value || 120);
  state.baseColor = els.baseColor.value;
  state.lx = +els.lx.value || 0;
  state.ly = +els.ly.value || 0;
  state.lz = +els.lz.value || 0;
  state.ambient = Math.max(0, Math.min(1, +els.ambient.value || 0));
  state.strength = Math.max(0, Math.min(1, +els.strength.value || 0));
}
function writeUI() {
  els.model.value = state.model; els.mode.value = state.mode; els.proj.value = state.proj;
  els.shading.value = state.shading; els.normals.value = state.normals;
  els.rx.value = state.rx; els.ry.value = state.ry; els.rz.value = state.rz;
  els.scale.value = state.scale; els.tz.value = state.tz;
  els.focal.value = state.focal; els.orthoScale.value = state.orthoScale;
  els.baseColor.value = state.baseColor;
  els.lx.value = state.lx; els.ly.value = state.ly; els.lz.value = state.lz;
  els.ambient.value = state.ambient; els.strength.value = state.strength;
}

const allInputs = [els.model, els.mode, els.proj, els.shading, els.normals,
  els.rx, els.ry, els.rz, els.scale, els.tz, els.focal, els.orthoScale,
  els.baseColor, els.lx, els.ly, els.lz, els.ambient, els.strength];

allInputs.forEach(el => {
  el.addEventListener('input', () => { readUI(); drawScene(); });
  el.addEventListener('change', () => { readUI(); drawScene(); });
});

els.reset.addEventListener('click', () => {
  state = { ...DEFAULTS };
  playing = false; lastTime = null;
  els.play.textContent = 'Вращение';
  writeUI(); drawScene();
});
els.play.addEventListener('click', () => {
  playing = !playing;
  els.play.textContent = playing ? 'Пауза' : 'Вращение';
  lastTime = null;
  if (playing) requestAnimationFrame(frame);
});
function frame(ts) {
  if (!playing) return;
  if (lastTime !== null) {
    const dt = (ts - lastTime) / 1000;
    state.ry += 30 * dt;
    els.ry.value = state.ry;
  }
  lastTime = ts;
  drawScene();
  requestAnimationFrame(frame);
}

writeUI();
drawScene();