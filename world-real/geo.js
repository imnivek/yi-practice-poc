// 乾之境（寫實版）：程式生成的幾何——浮空島、喀斯特石柱、岩塊、松樹、漸細的管
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise3, fbm3 } from './textures.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const col = (hex) => new THREE.Color(hex);
const mixc = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1));

// 沿曲線、半徑可變的管（樹幹、龍角、鬚、繩都用它）
export const tube = (pts, rf, seg = 16, rad = 6, color = null) => {
  const curve = Array.isArray(pts) ? new THREE.CatmullRomCurve3(pts) : pts;
  const fr = curve.computeFrenetFrames(seg, false);
  const pos = [], nor = [], uv = [], idx = [], cols = [];
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg; curve.getPointAt(u, p); const r = rf(u), N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= rad; j++) {
      const a = j / rad * Math.PI * 2; n.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); nor.push(n.x, n.y, n.z); uv.push(j / rad * 2, u * 4);
      if (color) cols.push(color.r, color.g, color.b);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx); return g;
};

// ---------- 浮空島 ----------
// 頂面在 y=0 完全平坦（半徑 r 以內可走），邊緣外擴成不規則岩緣，下方收成倒垂的岩體
const TOPS = {
  stone: [0x8a8474, 0x6c6858, 0x5d6b3c],
  field: [0x66703a, 0x7a6a42, 0x4f6a30],
  dusk: [0x7f7c74, 0x65635e, 0x58643e],
  cliff: [0x7b7c7b, 0x5d6063, 0x55603f],
  summit: [0xa3977a, 0x8a7f66, 0x6f7a44],
};
export const buildIsland = ({ r, seed = 1, kind = 'stone', depth = 1.75, basin = null, seg = 72 }) => {
  const R = rng(seed), ox = R() * 90, oy = R() * 90, oz = R() * 90;
  const nTop = basin ? 20 : 8, prof = [];
  for (let i = 1; i <= nTop; i++) prof.push([i / nTop, 0, 0]);
  prof.push([1.04, -0.04, 0.012], [1.075, -0.42, 0.03], [1.075, -0.42, 0.03, 1], [1.07, -1.3, 0.07], [1.0, -2.8, 0.1], [0.92, -0.3 * r, 0.15], [0.8, -0.56 * r, 0.2], [0.62, -0.88 * r, 0.22], [0.42, -1.2 * r, 0.2], [0.22, -1.52 * r, 0.14], [0.05, -depth * r, 0.05]);
  const rows = prof.length, cols = seg + 1, pos = [0, 0, 0], uv = [0, 0], kindArr = [0], idx = [];
  if (basin) pos[1] = -basin.depth * (1 - smooth(basin.r0, basin.r1, Math.hypot(basin.x, basin.z)));
  const uRep = Math.max(2, Math.round(2 * Math.PI * r * 0.16));
  for (let i = 0; i < rows; i++) {
    const [rho, y0, amp] = prof[i], sideUV = i >= nTop + 2;
    for (let j = 0; j < cols; j++) {
      const a = (j % seg) / seg * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
      let rad = r * rho, y = y0;
      if (amp > 0) {
        const n = fbm3(cx * rad * 0.16 + ox, y * 0.16 + oy, cz * rad * 0.16 + oz, 4) - 0.5;
        const lobe = fbm3(cx * 1.6 + ox, y * 0.04 + oy, cz * 1.6 + oz, 2) - 0.5;
        const strata = noise3(y * 0.55 + oy, ox, 0) - 0.5; // 橫向岩層
        rad += r * amp * (n * 2.2 + lobe * 1.6 + strata * 0.5);
        rad += r * 0.16 * Math.max(0, fbm3(cx * 2.3 + oz, 7, cz * 2.3 + ox, 3) - 0.42) * Math.min(1, 1.6 + y / (r * 0.5)) * (rho > 0.5 ? 1 : 0);
        if (i >= nTop + 5) y += (fbm3(cx * 2 + oz, y * 0.1, cz * 2 + ox, 2) - 0.5) * r * amp * 1.2;
        if (i <= nTop + 3) rad = Math.max(rad, r * 1.012);
        rad = Math.max(rad, r * 0.03);
      }
      let x = cx * rad, z = cz * rad;
      if (basin && amp === 0) {
        const d = Math.hypot(x - basin.x, z - basin.z);
        y = -basin.depth * (1 - smooth(basin.r0, basin.r1, d));
        if (y < -0.05) y += (fbm3(x * 0.5, 3, z * 0.5, 2) - 0.5) * 0.5;
      }
      pos.push(x, y, z);
      if (!sideUV) uv.push(x * 0.21, z * 0.21); else uv.push(j / seg * uRep, y * 0.16);
      kindArr.push(amp === 0 ? 0 : 1);
    }
  }
  for (let j = 0; j < seg; j++) idx.push(0, 1 + j + 1, 1 + j);
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < seg; j++) { const a = 1 + i * cols + j, b = a + cols; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  // 接縫的法線對齊
  const nor = g.attributes.normal;
  for (let i = 0; i < rows; i++) { const a = 1 + i * cols, b = a + seg; const nx = nor.getX(a) + nor.getX(b), ny = nor.getY(a) + nor.getY(b), nz = nor.getZ(a) + nor.getZ(b), m = Math.hypot(nx, ny, nz) || 1; nor.setXYZ(a, nx / m, ny / m, nz / m); nor.setXYZ(b, nx / m, ny / m, nz / m); }
  // 頂點色：頂面的土石與苔、側面的岩層與水痕、底部較暗
  const [tA, tB, tM] = TOPS[kind].map(col), rA = col(0x8c8676), rB = col(0x5e5d58), rC = col(0x403f40), moss = col(0x55663a), wet = col(0x26383a), c = new THREE.Color(), cs = [];
  for (let v = 0; v < pos.length / 3; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], ny = nor.getY(v), d = Math.hypot(x, z) / r;
    if (kindArr[v] === 0) {
      const n1 = fbm3(x * 0.22 + ox, 1, z * 0.22 + oz, 3), n2 = fbm3(x * 0.6 + oz, 5, z * 0.6 + ox, 3);
      c.copy(mixc(tA, tB, (n1 - 0.35) * 2.2)); c.lerp(tM, smooth(0.42, 0.62, n2) * 0.85 + smooth(0.7, 1, d) * 0.55);
      if (y < -0.08) c.lerp(wet, smooth(-0.08, -1.2, y));
    } else {
      const n1 = fbm3(x * 0.12 + ox, y * 0.3 + oy, z * 0.12 + oz, 3), band = noise3(y * 0.9 + oy, 2, 0), streak = fbm3(Math.atan2(z, x) * 7 + ox, y * 0.06, d * 2, 2);
      c.copy(mixc(rA, rB, (n1 - 0.3) * 2)); c.multiplyScalar(0.86 + band * 0.24); c.lerp(rC, smooth(0.5, 0.75, streak) * 0.5);
      if (ny > 0.3 && y > -4) c.lerp(moss, smooth(0.3, 0.7, ny) * 0.8);
      if (ny < -0.2) c.multiplyScalar(0.72);
      c.lerp(rC, smooth(-0.4 * r, -1.6 * r, y) * 0.5);
    }
    cs.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  return g;
};

// ---------- 岩塊（碎石、巨石、懸浮岩） ----------
export const buildRock = (seed, detail = 2, rough = 0.38, tint = [0x8a8474, 0x5e5d58]) => {
  const R = rng(seed), ox = R() * 50, oy = R() * 50, oz = R() * 50;
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, v = new THREE.Vector3(), cs = [], uv = [], a = col(tint[0]), b = col(tint[1]), moss = col(0x55663a), c = new THREE.Color();
  const sx = 0.8 + R() * 0.5, sy = 0.6 + R() * 0.5, sz = 0.8 + R() * 0.5;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm3(v.x * 1.1 + ox, v.y * 1.1 + oy, v.z * 1.1 + oz, 3) - 0.5, k = 1 + n * 2 * rough + (noise3(v.x * 3 + oz, v.y * 3, v.z * 3) - 0.5) * rough * 0.4;
    v.multiplyScalar(k); v.x *= sx; v.y *= sy; v.z *= sz; p.setXYZ(i, v.x, v.y, v.z);
    uv.push((v.x + v.z) * 0.35, v.y * 0.35 + v.z * 0.1);
  }
  g.computeVertexNormals();
  const nor = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = fbm3(v.x * 0.9 + oz, v.y * 0.9, v.z * 0.9 + ox, 2); c.copy(mixc(a, b, (n - 0.3) * 2)); if (nor.getY(i) > 0.55) c.lerp(moss, 0.55); cs.push(c.r, c.g, c.b); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  return g;
};

// ---------- 喀斯特石柱 ----------
// 單位尺寸：半徑約 1、高 H；之後用 InstancedMesh 放大。頂部與岩階長滿植被
export const buildPillar = (seed, H = 7) => {
  const R = rng(seed), ox = R() * 70, oz = R() * 70, seg = 20, rows = 22, cols = seg + 1, pos = [], uv = [], idx = [];
  const flutes = 5 + Math.floor(R() * 4), lean = (R() - 0.5) * 0.5;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, y = t * H;
    // 底部外擴、中段筆直、頂部收成圓丘
    let pr = 1.18 - 0.22 * smooth(0, 0.25, t) - 0.12 * t; pr *= Math.sqrt(Math.max(0.0001, 1 - Math.pow(smooth(0.8, 1, t), 2) * 0.985));
    const ledge = noise3(y * 0.7 + ox, 3, 1) > 0.58 ? 1.13 : 1; // 岩階
    for (let j = 0; j < cols; j++) {
      const a = (j % seg) / seg * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
      const n = fbm3(cx * 1.3 + ox, y * 0.28, cz * 1.3 + oz, 4) - 0.5, fl = Math.sin(a * flutes + noise3(y * 0.2, ox, 0) * 4) * 0.07;
      const rad = pr * ledge * (1 + n * 0.75 + fl);
      pos.push(cx * rad + lean * t * t * H * 0.15, y + (fbm3(cx * 2 + oz, y * 0.2, cz * 2, 2) - 0.5) * 0.5 * t, cz * rad);
      uv.push(j / seg * 9, y * 1.5);
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * cols + j, b = a + cols; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const nor = g.attributes.normal;
  for (let i = 0; i <= rows; i++) { const a = i * cols, b = a + seg; const nx = nor.getX(a) + nor.getX(b), ny = nor.getY(a) + nor.getY(b), nz = nor.getZ(a) + nor.getZ(b), m = Math.hypot(nx, ny, nz) || 1; nor.setXYZ(a, nx / m, ny / m, nz / m); nor.setXYZ(b, nx / m, ny / m, nz / m); }
  const rA = col(0x9a9486), rB = col(0x6a6964), rC = col(0x45464a), vA = col(0x4c6a36), vB = col(0x33502c), c = new THREE.Color(), cs = [];
  for (let v = 0; v < pos.length / 3; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], ny = nor.getY(v), t = y / H;
    const n1 = fbm3(x * 0.6 + ox, y * 0.5, z * 0.6 + oz, 3), streak = fbm3(Math.atan2(z, x) * 6 + ox, y * 0.08, 1, 2);
    c.copy(mixc(rA, rB, (n1 - 0.3) * 2)); c.lerp(rC, smooth(0.5, 0.72, streak) * 0.55);
    const veg = Math.max(smooth(0.25, 0.6, ny), smooth(0.86, 0.97, t)) * smooth(0.25, 0.5, fbm3(x * 1.4 + oz, y * 1.4, z * 1.4, 2) + ny * 0.4 + t * 0.3);
    c.lerp(mixc(vA, vB, n1 * 1.4), veg);
    cs.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  return g;
};

// ---------- 松樹（黃山松：彎幹、平展的針葉層） ----------
export const buildPine = (seed, h = 5) => {
  const R = rng(seed), bark = col(0x4a3828), parts = [], pads = [];
  const lean = (R() - 0.3) * 1.6, tw = (R() - 0.5) * 1.2;
  const spine = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(lean * 0.2, h * 0.3, tw * 0.3), new THREE.Vector3(lean * 0.75, h * 0.62, tw * -0.2), new THREE.Vector3(lean * 1.2, h * 0.88, tw * 0.3), new THREE.Vector3(lean * 1.35, h, tw * 0.5)]);
  parts.push(tube(spine, (u) => h * (0.052 - 0.038 * u), 14, 8, bark));
  const pad = (center, sx, sy, sz, rot) => {
    let g = new THREE.IcosahedronGeometry(1, 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
    const p = g.attributes.position, v = new THREE.Vector3(), o = R() * 40, cs = [], uv = [], c = new THREE.Color(), gA = col(0x2f4d2a), gB = col(0x4f6e36), gC = col(0x1f3622);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = fbm3(v.x * 2.2 + o, v.y * 2.2, v.z * 2.2 + o, 3) - 0.5; const top = v.y;
      v.multiplyScalar(1 + n * 1.25); v.x *= sx; v.z *= sz; v.y *= sy * (v.y > 0 ? 1.5 : 0.6);
      v.applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).add(center); p.setXYZ(i, v.x, v.y, v.z);
      c.copy(mixc(gC, gA, top + 0.9)).lerp(gB, clamp(top * 0.9 + n * 1.5, 0, 1)); cs.push(c.r, c.g, c.b); uv.push(v.x * 2.6, v.z * 2.6);
    }
    g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pads.push(g);
  };
  const nb = 5 + Math.floor(R() * 3);
  for (let i = 0; i < nb; i++) {
    const u = 0.42 + (i / nb) * 0.55, s = spine.getPointAt(u), a = i * 2.4 + R() * 0.8, len = h * (0.5 - u * 0.28) * (0.8 + R() * 0.5);
    const e = s.clone().add(new THREE.Vector3(Math.cos(a) * len, len * 0.12, Math.sin(a) * len)), m = s.clone().lerp(e, 0.5).add(new THREE.Vector3(0, len * 0.14, 0));
    parts.push(tube([s, m, e], (t) => h * (0.022 - 0.014 * t), 6, 5, bark));
    pad(e, len * 0.46, len * 0.17, len * 0.4, -a);
    for (let q = 0; q < 3; q++) { const f = 0.45 + R() * 0.5, sz = len * (0.2 + R() * 0.16); pad(s.clone().lerp(e, f).add(new THREE.Vector3((R() - 0.5) * len * 0.45, len * (0.1 + R() * 0.12), (R() - 0.5) * len * 0.45)), sz * 1.3, sz * 0.5, sz * 1.1, R() * 3); }
  }
  pad(spine.getPointAt(1).add(new THREE.Vector3(0, h * 0.03, 0)), h * 0.26, h * 0.085, h * 0.22, R() * 3);
  return { trunk: mergeGeometries(parts), leaves: mergeGeometries(pads) };
};

// ---------- 披掛的布（斗篷、外袍）：前方開口、下襬有皺褶 ----------
// prof: [[半徑, y], ...] 由上到下；gap 是正面開口的角度（弧度）
export const buildDrape = (prof, { gap = 1.2, cols = 26, sub = 3, folds = 9, foldAmp = 0.04, flat = 0.86 } = {}) => {
  const rowsP = [];
  for (let i = 0; i < prof.length - 1; i++) for (let s = 0; s < sub; s++) { const t = s / sub; rowsP.push([prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t]); }
  rowsP.push(prof[prof.length - 1]);
  const rows = rowsP.length, pos = [], uv = [], idx = [], meta = [];
  const yTop = rowsP[0][1], yBot = rowsP[rows - 1][1];
  for (let i = 0; i < rows; i++) {
    const k = (yTop - rowsP[i][1]) / (yTop - yBot);
    for (let j = 0; j <= cols; j++) {
      const th = gap / 2 + (j / cols) * (Math.PI * 2 - gap); // 0 = 正前方（+z）
      const rad = rowsP[i][0] * (1 + foldAmp * k * Math.sin(th * folds) + foldAmp * 0.5 * k * Math.sin(th * folds * 2.3 + 1));
      pos.push(Math.sin(th) * rad, rowsP[i][1], Math.cos(th) * rad * flat); uv.push(j / cols * 3, 1 - k); meta.push(k, th);
    }
  }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // 確保法線朝外
  const mid = Math.floor(rows / 2) * (cols + 1) + Math.floor(cols / 2), n = g.attributes.normal;
  if (n.getX(mid) * pos[mid * 3] + n.getZ(mid) * pos[mid * 3 + 2] < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  g.userData = { base: Float32Array.from(pos), meta };
  return g;
};
// 每幀讓布往後飄：lag 是往後甩的量、t 是時間
export const swayDrape = (g, lag, t, amp = 1) => {
  const { base, meta } = g.userData, p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = meta[i * 2], th = meta[i * 2 + 1], k2 = k * k;
    const w = Math.sin(t * 5 + th * 3 + k * 4) * 0.035 * k2 * amp;
    p.setXYZ(i, base[i * 3] + Math.sin(th) * w, base[i * 3 + 1] + lag * k2 * 0.12, base[i * 3 + 2] - lag * k2 * 0.42 + Math.cos(th) * w);
  }
  p.needsUpdate = true; g.computeVertexNormals();
};
