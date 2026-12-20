// 乾之境（寫實版）：龍——頭帶身，一條連續的鱗身沿著頭走過的軌跡每幀重建
import * as THREE from 'three';
import { TX } from './textures.js';
import { tube } from './geo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

let bodyMat, finMat, hornMat, eyeMat, pupilMat, toothMat, maneMat;
const headMats = new Map();
const ensureMats = () => {
  if (bodyMat) return;
  const sc = TX.scale;
  bodyMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, map: sc.map, normalMap: sc.normal, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.42, metalness: 0.18, clearcoat: 0.55, clearcoatRoughness: 0.35, envMapIntensity: 1.15 });
  finMat = new THREE.MeshStandardMaterial({ color: 0xcfa85a, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x6b4a12, emissiveIntensity: 0.3 });
  hornMat = new THREE.MeshStandardMaterial({ color: 0xd8c08c, roughness: 0.45, metalness: 0.1 });
  maneMat = new THREE.MeshStandardMaterial({ color: 0xf1e3bb, roughness: 0.7, emissive: 0x5a4416, emissiveIntensity: 0.25 });
  eyeMat = new THREE.MeshStandardMaterial({ color: 0xffe28a, emissive: 0xffc94a, emissiveIntensity: 3.2, roughness: 0.2 });
  pupilMat = new THREE.MeshBasicMaterial({ color: 0x0c1218 });
  toothMat = new THREE.MeshStandardMaterial({ color: 0xf6f1e2, roughness: 0.35 });
};
const headMat = (color) => {
  if (!headMats.has(color)) headMats.set(color, new THREE.MeshPhysicalMaterial({ color, map: TX.scale.map, normalMap: TX.scale.normal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.45, metalness: 0.18, clearcoat: 0.5, clearcoatRoughness: 0.4 }));
  return headMats.get(color);
};

export class Dragon {
  static all = [];
  static updateAll(t) { for (const d of Dragon.all) if (d.g.visible) d.skin(t); }

  constructor(scene, s = 1, color = 0x1f7a6c, { radial = 12 } = {}) {
    ensureMats();
    this.s = s; this.n = 36; this.sp = 0.44 * s; this.g = new THREE.Group(); this.trail = [];
    // segs 只留位置，遊戲邏輯（騎乘點、頭的朝向）沿用
    this.segs = Array.from({ length: this.n }, () => ({ position: V(0, 0, 0) }));
    this.pos = V(0, 0, 0); this.prev = V(0, 0, 0);
    this.NR = this.n * 2; this.M = radial;
    this.c = Array.from({ length: this.NR + 1 }, () => V(0, 0, 0));
    this.fr = Array.from({ length: this.NR + 1 }, () => ({ F: V(0, 0, 1), S: V(1, 0, 0), U: V(0, 1, 0) }));

    // 身體
    const NR = this.NR, M = this.M, vc = (NR + 1) * (M + 1);
    const base = new THREE.Color(color), belly = new THREE.Color(0xe2c476), back = base.clone().multiplyScalar(0.62), c = new THREE.Color();
    const cols = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), idx = [];
    for (let k = 0; k <= NR; k++) for (let j = 0; j <= M; j++) {
      const a = j / M * Math.PI * 2, i = k * (M + 1) + j, down = -Math.cos(a);
      c.copy(base).lerp(back, smooth(0.55, 1, -down)).lerp(belly, smooth(0.5, 0.86, down));
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; uv[i * 2] = j / M * 3; uv[i * 2 + 1] = k / NR * 13;
    }
    for (let k = 0; k < NR; k++) for (let j = 0; j < M; j++) { const a = k * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vc * 3), 3)); bg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vc * 3), 3));
    bg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); bg.setAttribute('color', new THREE.BufferAttribute(cols, 3)); bg.setIndex(idx);
    this.body = new THREE.Mesh(bg, bodyMat); this.body.frustumCulled = false; this.body.castShadow = true; this.body.receiveShadow = true; this.g.add(this.body);

    // 背鰭：沿脊線的鋸齒帶
    const fg = new THREE.BufferGeometry(), fi = [];
    fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NR + 1) * 6), 3)); fg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((NR + 1) * 6), 3));
    for (let k = 0; k < NR; k++) { const a = k * 2; fi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    fg.setIndex(fi); this.fin = new THREE.Mesh(fg, finMat); this.fin.frustumCulled = false; this.fin.castShadow = true; this.g.add(this.fin);

    // 四肢
    this.legs = [[0.2, 1], [0.2, -1], [0.56, 1], [0.56, -1]].map(([u, side]) => {
      const lg = new THREE.Group(), hm = headMat(color);
      const up = new THREE.Mesh(tube([V(0, 0, 0), V(0.34, -0.2, 0.12), V(0.5, -0.66, 0.02)].map((p) => p.multiplyScalar(s)), (t) => s * (0.21 - 0.09 * t), 6, 7), hm);
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 8, 6), hm); paw.position.set(0.5 * s, -0.7 * s, 0.06 * s); paw.scale.set(1, 0.7, 1.3);
      lg.add(up, paw);
      [-0.35, 0, 0.35].forEach((a) => { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.04 * s, 0.26 * s, 5), hornMat); cl.position.set((0.5 + Math.sin(a) * 0.16) * s, -0.78 * s, (0.2 + Math.cos(a) * 0.08) * s); cl.rotation.set(2.1, 0, -a); lg.add(cl); });
      lg.scale.x = side; lg.traverse((o) => { o.castShadow = true; });
      this.g.add(lg); return { g: lg, k: Math.round(u * NR), side };
    });

    this.head = this.buildHead(color); this.g.add(this.head);
    scene.add(this.g); Dragon.all.push(this);
  }

  buildHead(color) {
    const s = this.s, head = new THREE.Group(), hm = headMat(color);
    const add = (geo, mat, p, r, sc, parent = head) => { const m = new THREE.Mesh(geo, mat); if (p) m.position.set(p[0] * s, p[1] * s, p[2] * s); if (r) m.rotation.set(r[0], r[1], r[2]); if (sc) m.scale.set(sc[0], sc[1], sc[2]); m.castShadow = true; parent.add(m); return m; };
    add(new THREE.SphereGeometry(0.62 * s, 20, 16), hm, [0, 0.02, -0.05], null, [1, 0.86, 1.18]);
    add(new THREE.CylinderGeometry(0.27 * s, 0.44 * s, 1.0 * s, 14, 3), hm, [0, -0.02, 0.78], [Math.PI / 2, 0, 0], [1, 1, 0.7]);
    add(new THREE.SphereGeometry(0.3 * s, 14, 10), hm, [0, 0.0, 1.27], null, [1.05, 0.72, 0.85]);
    [-1, 1].forEach((k) => {
      add(new THREE.SphereGeometry(0.045 * s, 6, 5), pupilMat, [k * 0.12, 0.1, 1.5]); // 鼻孔
      add(new THREE.SphereGeometry(0.17 * s, 10, 8), hm, [k * 0.3, 0.33, 0.3], [0, 0, k * -0.3], [1, 0.55, 1.7]); // 眉骨
      add(new THREE.SphereGeometry(0.115 * s, 12, 10), eyeMat, [k * 0.36, 0.2, 0.42]);
      add(new THREE.SphereGeometry(0.06 * s, 8, 6), pupilMat, [k * 0.43, 0.2, 0.47], null, [0.5, 1.2, 0.8]);
      // 鹿角：主幹加一支分岔
      const hp = [V(k * 0.26, 0.44, -0.2), V(k * 0.36, 0.86, -0.55), V(k * 0.5, 1.12, -1.05), V(k * 0.46, 1.42, -1.42)].map((p) => p.multiplyScalar(s));
      add(tube(hp, (t) => s * (0.085 - 0.065 * t), 10, 6), hornMat);
      add(tube([hp[1].clone(), V(k * 0.62, 1.06, -0.5).multiplyScalar(s), V(k * 0.78, 1.34, -0.62).multiplyScalar(s)], (t) => s * (0.055 - 0.04 * t), 6, 5), hornMat);
      add(new THREE.ConeGeometry(0.1 * s, 0.34 * s, 5), hm, [k * 0.52, 0.34, -0.3], [-0.9, 0, k * -0.9]); // 耳
      add(new THREE.ConeGeometry(0.035 * s, 0.2 * s, 5), toothMat, [k * 0.17, -0.27, 1.22], [Math.PI, 0, 0]); // 獠牙
    });
    // 下顎
    const jaw = new THREE.Group(); jaw.position.set(0, -0.2 * s, -0.05 * s); head.add(jaw);
    add(new THREE.CylinderGeometry(0.2 * s, 0.38 * s, 1.15 * s, 12, 2), hm, [0, -0.06, 0.62], [Math.PI / 2, 0, 0], [1, 1, 0.36], jaw);
    [-0.14, 0, 0.14].forEach((x, i) => add(tube([V(x, -0.12, 0.3), V(x * 1.3, -0.5 - (i === 1 ? 0.2 : 0), 0.12), V(x * 1.5, -0.8 - (i === 1 ? 0.3 : 0), -0.2)].map((p) => p.multiplyScalar(s)), (t) => s * (0.05 - 0.045 * t), 6, 5), maneMat, null, null, null, jaw));
    // 鬃毛：從後腦往後飄
    const mane = new THREE.Group(); head.add(mane);
    for (let i = 0; i < 11; i++) {
      const a = (i / 10 - 0.5) * 2.6, len = 1.1 + (i % 3) * 0.35;
      add(tube([V(Math.sin(a) * 0.5, 0.1 + Math.cos(a) * 0.42, -0.5), V(Math.sin(a) * 0.72, 0.2 + Math.cos(a) * 0.62, -0.5 - len * 0.5), V(Math.sin(a) * 0.6, 0.05 + Math.cos(a) * 0.72, -0.5 - len)].map((p) => p.multiplyScalar(s)), (t) => s * (0.11 * (1 - t) + 0.008), 6, 5), maneMat, null, null, null, mane);
    }
    // 長鬚
    this.whiskers = [-1, 1].map((k) => {
      const w = new THREE.Group(); w.position.set(k * 0.3 * s, -0.05 * s, 1.18 * s); head.add(w);
      add(tube([V(0, 0, 0), V(k * 0.55, 0.12, 0.25), V(k * 1.15, -0.1, -0.35), V(k * 1.5, -0.45, -1.2), V(k * 1.55, -0.3, -1.9)].map((p) => p.multiplyScalar(s)), (t) => s * (0.04 - 0.034 * t), 16, 5), maneMat, null, null, null, w);
      return w;
    });
    this.jaw = jaw; this.mane = mane;
    return head;
  }

  place(p, back = V(0, 0, -1)) {
    this.trail = []; for (let i = 0; i <= this.n * this.sp / 0.12 + 4; i++) this.trail.push(p.clone().add(back.clone().multiplyScalar(i * 0.12)));
    this.pos.copy(p); this.prev.copy(p).add(back.clone().multiplyScalar(-0.1)); this.layout();
  }
  to(p) {
    this.prev.copy(this.pos); this.pos.copy(p);
    // trail[0] 是即時的頭，trail[1] 起是已經走過、固定下來的點
    const anchor = this.trail[1] || this.trail[0];
    const d = anchor.distanceTo(p);
    if (d > 0.12) { const k = Math.min(40, Math.floor(d / 0.12)); const pts = []; for (let i = 1; i <= k; i++) pts.unshift(anchor.clone().lerp(p, i / k)); this.trail.splice(1, 0, ...pts); }
    this.trail[0] = p.clone();
    const max = Math.ceil(this.n * this.sp / 0.12) + 8; if (this.trail.length > max) this.trail.length = max;
    this.layout();
  }
  layout() {
    let acc = 0, j = 0;
    for (let i = 0; i < this.n; i++) {
      const want = (i + 1) * this.sp;
      while (j < this.trail.length - 1 && acc + this.trail[j].distanceTo(this.trail[j + 1]) < want) { acc += this.trail[j].distanceTo(this.trail[j + 1]); j++; }
      const a = this.trail[j], b = this.trail[Math.min(j + 1, this.trail.length - 1)], seg = a.distanceTo(b) || 1;
      this.segs[i].position.copy(a).lerp(b, clamp((want - acc) / seg, 0, 1));
    }
    this.head.position.copy(this.pos);
    const look = this.pos.clone().add(this.pos.clone().sub(this.segs[1].position));
    this.head.lookAt(look);
  }

  // 每幀：由控制點重建龍身的頂點
  skin(t) {
    const { NR, M, s, c, fr } = this, P = (i) => (i <= 0 ? this.pos : this.segs[Math.min(i, this.n) - 1].position);
    for (let k = 0; k <= NR; k++) {
      const i = k >> 1;
      if (k & 1) { const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2); c[k].set((-p0.x + 9 * p1.x + 9 * p2.x - p3.x) / 16, (-p0.y + 9 * p1.y + 9 * p2.y - p3.y) / 16, (-p0.z + 9 * p1.z + 9 * p2.z - p3.z) / 16); }
      else c[k].copy(P(i));
    }
    // 座標架：平行傳遞，再往「肚子朝下」拉一點，避免扭轉
    const tmp = V(0, 0, 0);
    for (let k = 0; k <= NR; k++) {
      const f = fr[k], a = c[Math.max(0, k - 1)], b = c[Math.min(NR, k + 1)];
      f.F.copy(a).sub(b); if (f.F.lengthSq() < 1e-10) f.F.copy(k ? fr[k - 1].F : V(0, 0, 1)); f.F.normalize();
      tmp.crossVectors(UP, f.F); const ok = tmp.lengthSq() > 0.06;
      if (k === 0) { if (ok) f.S.copy(tmp).normalize(); else f.S.set(1, 0, 0); }
      else { f.S.copy(fr[k - 1].S).addScaledVector(f.F, -fr[k - 1].S.dot(f.F)); if (f.S.lengthSq() < 1e-8) f.S.copy(fr[k - 1].S); f.S.normalize(); if (ok) { tmp.normalize(); f.S.lerp(tmp, 0.18).addScaledVector(f.F, -f.S.dot(f.F)).normalize(); } }
      f.U.crossVectors(f.F, f.S).normalize();
    }
    // 游動的波
    for (let k = 1; k <= NR; k++) {
      const u = k / NR, amp = s * 0.13 * smooth(0.04, 0.3, u) * (1 - u * 0.2);
      c[k].addScaledVector(fr[k].S, Math.sin(t * 2.6 - k * 0.2) * amp).addScaledVector(fr[k].U, Math.sin(t * 1.9 - k * 0.13) * amp * 0.35);
    }
    const pos = this.body.geometry.attributes.position, nor = this.body.geometry.attributes.normal, pa = pos.array, na = nor.array;
    const rad = (u) => s * 0.62 * (0.7 + 0.3 * smooth(0, 0.12, u)) * (1 - Math.pow(u, 2.4) * 0.95) * (1 + Math.sin(t * 3 - u * 18) * 0.02);
    let o = 0;
    for (let k = 0; k <= NR; k++) {
      const f = fr[k], r = rad(k / NR), p = c[k];
      for (let j = 0; j <= M; j++) {
        const a = j / M * Math.PI * 2, sx = Math.sin(a), cy = Math.cos(a), wy = cy < 0 ? 0.92 : 1.1;
        const nx = f.S.x * sx + f.U.x * cy, ny = f.S.y * sx + f.U.y * cy, nz = f.S.z * sx + f.U.z * cy;
        pa[o] = p.x + (f.S.x * sx + f.U.x * cy * wy) * r; pa[o + 1] = p.y + (f.S.y * sx + f.U.y * cy * wy) * r; pa[o + 2] = p.z + (f.S.z * sx + f.U.z * cy * wy) * r;
        na[o] = nx; na[o + 1] = ny; na[o + 2] = nz; o += 3;
      }
    }
    pos.needsUpdate = true; nor.needsUpdate = true;
    // 背鰭
    const fp = this.fin.geometry.attributes.position, fn = this.fin.geometry.attributes.normal, fa = fp.array, fna = fn.array;
    for (let k = 0; k <= NR; k++) {
      const u = k / NR, f = fr[k], r = rad(u) * 1.06, p = c[k];
      const env = (0.2 + 0.3 * (1 - smooth(0.05, 0.22, u)) + 0.42 * smooth(0.86, 0.95, u)) * (1 - smooth(0.965, 1, u)) * smooth(0, 0.03, u);
      const h = s * env * (k & 1 ? 0.6 : 1), q = k * 6;
      fa[q] = p.x + f.U.x * r * 0.9; fa[q + 1] = p.y + f.U.y * r * 0.9; fa[q + 2] = p.z + f.U.z * r * 0.9;
      fa[q + 3] = p.x + f.U.x * (r + h) - f.F.x * h * 0.45; fa[q + 4] = p.y + f.U.y * (r + h) - f.F.y * h * 0.45; fa[q + 5] = p.z + f.U.z * (r + h) - f.F.z * h * 0.45;
      fna[q] = fna[q + 3] = f.S.x; fna[q + 1] = fna[q + 4] = f.S.y + 0.4; fna[q + 2] = fna[q + 5] = f.S.z;
    }
    fp.needsUpdate = true; fn.needsUpdate = true;
    // 四肢跟著身體的座標架
    const m4 = this._m4 ||= new THREE.Matrix4();
    this.legs.forEach((l, i) => {
      const f = fr[l.k], r = rad(l.k / NR);
      m4.makeBasis(f.S, f.U, f.F); l.g.quaternion.setFromRotationMatrix(m4);
      l.g.position.copy(c[l.k]).addScaledVector(f.S, l.side * r * 0.55).addScaledVector(f.U, -r * 0.35);
      l.g.rotateX(Math.sin(t * 2.6 + i * 1.7) * 0.3 - 0.2);
    });
    this.jaw.rotation.x = 0.1 + Math.sin(t * 1.3) * 0.05;
    this.whiskers.forEach((w, i) => { w.rotation.set(Math.sin(t * 1.7 + i) * 0.14, Math.sin(t * 1.1 + i * 2) * 0.12, Math.sin(t * 2.3 + i) * 0.08); });
    this.mane.rotation.x = Math.sin(t * 2.1) * 0.05;
  }
}
