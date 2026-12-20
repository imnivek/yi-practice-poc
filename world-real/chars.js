// 乾之境（寫實版）：小象、圓方、蓍翁——沿用原本的造型與配色，改成 PBR 細緻模型
import * as THREE from 'three';
import { TX } from './textures.js';
import { tube, buildDrape, swayDrape } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const INK = 0x16212e, ZHU = 0xcf3a24, QING = 0x1f7a6c, SKIN = 0xe0b592;

// 布料：有絨光（sheen）與織紋
const cloth = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.92, metalness: 0, sheen: 0.45, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.2), normalMap: TX.cloth, normalScale: new THREE.Vector2(0.5, 0.5), ...o });
const skinMat = () => new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.72, sheen: 0.15, sheenColor: new THREE.Color(0xffc9a8), sheenRoughness: 0.5, envMapIntensity: 0.7 });
const mk = (geo, mat, p, r, sc) => { const m = new THREE.Mesh(geo, mat); if (p) m.position.set(p[0], p[1], p[2]); if (r) m.rotation.set(r[0], r[1], r[2]); if (sc) m.scale.set(sc[0], sc[1], sc[2]); return m; };
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const shadows = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

// 外圓內方的錢形
const coinShape = (R, h) => { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI * 2); const p = new THREE.Path(); p.moveTo(-h, -h); p.lineTo(h, -h); p.lineTo(h, h); p.lineTo(-h, h); p.lineTo(-h, -h); s.holes.push(p); return s; };
const bronze = () => { const c = TX.coin; return new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: c.map, roughnessMap: c.rm, metalnessMap: c.rm, metalness: 1, roughness: 1, envMapIntensity: 1.3 }); };

// ---------- 小象 ----------
export const makeHero = () => {
  const g = new THREE.Group(), skin = skinMat();
  const navy = cloth(0xffffff, { map: TX.drape('cloak', '#1b2538', '#ddd3bc') }), navyPlain = cloth(0x1b2538), cream = cloth(0xd9cfb8), teal = cloth(QING), gray = cloth(0x82858c), sashM = cloth(0x9a9da3), dark = new THREE.MeshStandardMaterial({ color: 0x141b26, roughness: 0.6 });
  const hairM = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.48 }), zhu = cloth(ZHU);

  // 腿：燈籠褲、白襪、布鞋
  const legs = [-1, 1].map((k) => {
    const l = new THREE.Group(); l.position.set(k * 0.15, 0.8, 0);
    l.add(mk(lathe([[0.02, 0.04], [0.13, 0], [0.18, -0.16], [0.2, -0.4], [0.16, -0.56], [0.085, -0.63], [0.07, -0.64]], 14), gray));
    l.add(mk(new THREE.CylinderGeometry(0.065, 0.06, 0.12, 10), cream, [0, -0.68, 0]));
    l.add(mk(new THREE.SphereGeometry(0.1, 12, 8), dark, [0, -0.75, 0.05], null, [0.85, 0.5, 1.6]));
    g.add(l); return l;
  });
  // 上身：青色交領上衣
  const body = new THREE.Group(); g.add(body);
  body.add(mk(lathe([[0.28, 0.6], [0.27, 0.8], [0.225, 0.98], [0.215, 1.2], [0.24, 1.34], [0.2, 1.43], [0.1, 1.5], [0.075, 1.52]], 20), teal, null, null, [1, 1, 0.8]));
  body.add(mk(new THREE.BoxGeometry(0.05, 0.36, 0.02), cream, [0.06, 1.33, 0.165], [-0.12, 0, 0.5])); body.add(mk(new THREE.BoxGeometry(0.05, 0.36, 0.02), cream, [-0.06, 1.33, 0.17], [-0.12, 0, -0.5]));
  body.add(mk(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 10), skin, [0, 1.54, 0]));
  // 灰腰帶與垂下的結
  body.add(mk(new THREE.TorusGeometry(0.228, 0.055, 8, 24), sashM, [0, 0.98, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]));
  body.add(mk(new THREE.SphereGeometry(0.05, 8, 6), sashM, [0.03, 0.97, 0.21]));
  const sashT = [mk(new THREE.BoxGeometry(0.07, 0.42, 0.02), sashM, [0.0, 0.76, 0.215], [0.06, 0, 0.1]), mk(new THREE.BoxGeometry(0.06, 0.32, 0.02), sashM, [0.08, 0.8, 0.21], [0.06, 0, -0.14])]; body.add(...sashT);
  // 手臂：寬袖、白袖口
  const arms = [-1, 1].map((k) => {
    const a = new THREE.Group(); a.position.set(k * 0.27, 1.39, 0);
    a.add(mk(lathe([[0.02, 0.04], [0.1, 0], [0.13, -0.2], [0.17, -0.46], [0.175, -0.5]], 12), navyPlain, null, null, [1, 1, 0.85]));
    a.add(mk(lathe([[0.176, -0.44], [0.184, -0.52], [0.15, -0.53]], 12), cream, null, null, [1, 1, 0.85]));
    a.add(mk(new THREE.SphereGeometry(0.058, 10, 8), skin, [0, -0.58, 0], null, [0.9, 1.25, 0.8]));
    a.rotation.z = k * 0.2; g.add(a); return a;
  });
  // 玄色斗篷（白內裡、下襬兩道白紋）
  const cg = buildDrape([[0.19, 1.47], [0.31, 1.38], [0.36, 1.2], [0.43, 0.9], [0.53, 0.55], [0.6, 0.3]], { gap: 1.5, folds: 8, foldAmp: 0.05 });
  const cloak = mk(cg, navy); const inner = mk(cg, cream.clone()); inner.material.side = THREE.BackSide; cloak.material.side = THREE.FrontSide; g.add(cloak, inner);
  // 披在肩後的兜帽
  body.add(mk(new THREE.SphereGeometry(0.2, 14, 10), navyPlain, [0, 1.47, -0.15], [0.5, 0, 0], [1.3, 0.62, 0.95])); body.add(mk(new THREE.TorusGeometry(0.15, 0.035, 6, 16), cream, [0, 1.5, -0.08], [1.15, 0, 0], [1.3, 1, 1]));
  // 胸前的銅錢與朱繩
  body.add(mk(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 4), zhu, [0.055, 1.33, 0.185], [-0.2, 0, 0.36])); body.add(mk(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 4), zhu, [-0.055, 1.33, 0.185], [-0.2, 0, -0.36]));
  const pend = mk(new THREE.ExtrudeGeometry(coinShape(0.075, 0.024), { depth: 0.014, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 20 }), bronze(), [0, 1.15, 0.2]); pend.material.map = pend.material.map.clone(); pend.material.map.repeat.set(4, 4); pend.material.map.needsUpdate = true; body.add(pend);

  // 頭
  const head = new THREE.Group(); head.position.y = 1.84; g.add(head);
  head.add(mk(new THREE.SphereGeometry(0.3, 28, 22), skin, null, null, [1, 1.04, 0.98]));
  [-1, 1].forEach((k) => {
    head.add(mk(new THREE.SphereGeometry(0.05, 8, 6), skin, [k * 0.295, -0.02, 0], null, [0.5, 1, 0.8]));
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), new THREE.MeshPhysicalMaterial({ color: 0x15181c, roughness: 0.08, clearcoat: 1 })); eye.position.set(k * 0.108, -0.015, 0.268); eye.scale.set(0.9, 1.25, 0.45); head.add(eye);
    head.add(mk(new THREE.SphereGeometry(0.012, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), [k * 0.108 + 0.016, 0.012, 0.29]));
    head.add(mk(new THREE.BoxGeometry(0.085, 0.014, 0.01), hairM, [k * 0.11, 0.085, 0.282], [0, k * 0.3, k * -0.12]));
  });
  head.add(mk(new THREE.TorusGeometry(0.034, 0.007, 4, 10, Math.PI), new THREE.MeshStandardMaterial({ color: 0xb5645a, roughness: 0.6 }), [0, -0.105, 0.283], [0.15, 0, Math.PI]));
  // 頭髮：後腦、瀏海、鬢角、亂翹的髮束
  head.add(mk(new THREE.SphereGeometry(0.318, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), hairM, [0, 0.015, -0.015], [-0.42, 0, 0], [1.02, 1.04, 1.02]));
  [[-0.2, 0.5, 0.1], [-0.1, 0.25, 0.14], [0.0, -0.1, 0.13], [0.11, -0.3, 0.14], [0.2, -0.55, 0.1]].forEach(([x, rz, len]) => head.add(mk(new THREE.ConeGeometry(0.075, 0.2 + len, 6), hairM, [x, 0.2, 0.24 - Math.abs(x) * 0.25], [Math.PI - 0.35, 0, rz], [1, 1, 0.5])));
  [-1, 1].forEach((k) => { head.add(mk(new THREE.ConeGeometry(0.07, 0.36, 6), hairM, [k * 0.275, 0.0, 0.07], [Math.PI, 0, k * 0.12], [0.6, 1, 1])); head.add(mk(new THREE.ConeGeometry(0.06, 0.3, 5), hairM, [k * 0.25, -0.12, -0.16], [Math.PI + 0.3, 0, k * 0.3])); });
  for (let i = 0; i < 6; i++) { const a = i * 1.05; head.add(mk(new THREE.ConeGeometry(0.05, 0.2, 5), hairM, [Math.cos(a) * 0.2, 0.27, Math.sin(a) * 0.17 - 0.05], [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9])); }
  // 髮髻與朱繩
  const knot = new THREE.Group(); knot.position.set(0, 0.36, -0.04); head.add(knot);
  knot.add(mk(new THREE.SphereGeometry(0.095, 12, 10), hairM, [0, 0.03, 0]));
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; knot.add(mk(new THREE.ConeGeometry(0.035, 0.22, 5), hairM, [Math.cos(a) * 0.05, 0.14, Math.sin(a) * 0.05 - 0.03], [Math.sin(a) * 0.6 - 0.35, 0, -Math.cos(a) * 0.6])); }
  knot.add(mk(new THREE.TorusGeometry(0.075, 0.024, 6, 16), zhu, [0, -0.04, 0], [Math.PI / 2, 0, 0]));
  const ribbons = [-1, 1].map((k) => { const r = new THREE.Group(); r.position.set(k * 0.05, -0.05, -0.07); r.add(mk(new THREE.BoxGeometry(0.035, 0.34, 0.008), zhu, [0, -0.17, 0])); r.rotation.set(0.35, 0, k * 0.22); knot.add(r); return r; });

  shadows(g); inner.castShadow = false;
  let lag = 0, swing = 0;
  // 每幀動作：走路擺手擺腿、斗篷飄動、坐下、騎乘
  g.userData.anim = (dt, t, st) => {
    const m = st.moving ? 1 : 0; swing = lerp(swing, m, Math.min(1, dt * 10)); lag = lerp(lag, st.ride ? 1.6 : st.air ? 0.9 : m, Math.min(1, dt * 5));
    const w = Math.sin(st.walk) * swing;
    if (st.sit) { legs.forEach((l, i) => { l.rotation.x = lerp(l.rotation.x, -1.5, dt * 8); l.rotation.z = lerp(l.rotation.z, (i ? 1 : -1) * 0.28, dt * 8); l.rotation.y = (i ? -1 : 1) * 0.5; }); arms.forEach((a, i) => { a.rotation.x = lerp(a.rotation.x, -0.75, dt * 8); a.rotation.z = (i ? 1 : -1) * 0.05; }); }
    else if (st.ride) { legs.forEach((l, i) => { l.rotation.x = -1.05; l.rotation.z = (i ? 1 : -1) * 0.75; l.rotation.y = 0; }); arms.forEach((a, i) => { a.rotation.x = -1.0; a.rotation.z = (i ? 1 : -1) * 0.1; }); }
    else {
      legs.forEach((l, i) => { l.rotation.x = lerp(l.rotation.x, (i ? -w : w) * 0.75 + (st.air ? (i ? 0.5 : -0.35) : 0), Math.min(1, dt * 18)); l.rotation.z = lerp(l.rotation.z, 0, dt * 8); l.rotation.y = 0; });
      arms.forEach((a, i) => { a.rotation.x = lerp(a.rotation.x, (i ? w : -w) * 0.55 + (st.air ? -0.6 : 0), Math.min(1, dt * 18)); a.rotation.z = (i ? 1 : -1) * (0.2 + (st.air ? 0.35 : 0)); });
    }
    body.rotation.x = swing * 0.07; head.rotation.x = swing * 0.03 + Math.sin(t * 1.2) * 0.015; head.rotation.y = Math.sin(t * 0.5) * 0.05 * (1 - swing);
    cloak.rotation.x = inner.rotation.x = -lag * 0.06;
    swayDrape(cg, lag, t + st.walk * 0.4, 0.5 + lag);
    ribbons.forEach((r, i) => { r.rotation.x = 0.35 + lag * 0.7 + Math.sin(t * 4 + i) * 0.1 * (0.3 + lag); });
    sashT.forEach((s, i) => { s.rotation.x = 0.06 - Math.abs(w) * 0.12 + Math.sin(t * 3 + i) * 0.02; });
  };
  g.userData.head = head;
  return g;
};

// ---------- 圓方 ----------
export const makeCoin = () => {
  const g = new THREE.Group(), mat = bronze(), dark = new THREE.MeshPhysicalMaterial({ color: 0x15181c, roughness: 0.1, clearcoat: 1 }), zhu = cloth(ZHU);
  const body = mk(new THREE.ExtrudeGeometry(coinShape(0.36, 0.11), { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 48 }), mat, [0, 0, -0.035]); g.add(body);
  mat.map = mat.map.clone(); mat.map.repeat.set(1.3, 1.3); mat.map.offset.set(0.5, 0.5); mat.map.needsUpdate = true; mat.roughnessMap = mat.metalnessMap = mat.roughnessMap.clone(); mat.roughnessMap.repeat.set(1.3, 1.3); mat.roughnessMap.offset.set(0.5, 0.5); mat.roughnessMap.needsUpdate = true;
  // 外緣與方孔的凸邊（正反兩面）
  [-1, 1].forEach((k) => {
    g.add(mk(new THREE.TorusGeometry(0.35, 0.026, 8, 48), mat, [0, 0, k * 0.055]));
    [[0, 0.13, 0.3, 0.035], [0, -0.13, 0.3, 0.035], [0.13, 0, 0.035, 0.3], [-0.13, 0, 0.035, 0.3]].forEach(([x, y, w, h]) => g.add(mk(new THREE.BoxGeometry(w, h, 0.03), mat, [x, y, k * 0.055])));
  });
  const eyes = [-0.13, 0.13].map((x) => { const e = mk(new THREE.SphereGeometry(0.05, 12, 10), dark, [x, 0.235, 0.075], null, [1, 1.15, 0.6]); g.add(e); g.add(mk(new THREE.SphereGeometry(0.013, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), [x + 0.018, 0.255, 0.105])); return e; });
  // 朱色流蘇
  const tassel = new THREE.Group(); tassel.position.y = -0.38; g.add(tassel);
  tassel.add(mk(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 5), zhu, [0, -0.04, 0])); tassel.add(mk(new THREE.SphereGeometry(0.045, 10, 8), zhu, [0, -0.11, 0])); tassel.add(mk(new THREE.TorusGeometry(0.04, 0.012, 5, 12), zhu, [0, -0.11, 0]));
  tassel.add(mk(new THREE.ConeGeometry(0.06, 0.3, 12, 4, true), zhu, [0, -0.3, 0])); tassel.children[3].material = zhu.clone(); tassel.children[3].material.side = THREE.DoubleSide;
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; tassel.add(mk(new THREE.CylinderGeometry(0.006, 0.004, 0.3, 3), zhu, [Math.cos(a) * 0.035, -0.33, Math.sin(a) * 0.035], [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12])); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.soft, color: 0xffd68a, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(1.9, 1.9, 1); g.add(glow);
  shadows(g);
  g.userData = { body, eyes, glow, tassel };
  return g;
};

// ---------- 蓍翁 ----------
export const makeElder = () => {
  const g = new THREE.Group(), skin = skinMat();
  const robeM = cloth(0xffffff, { map: TX.drape('robe', '#b3842a', '#d9cfb6') }), mustard = cloth(0xb3842a), cream = cloth(0xd6ccb4), tealM = cloth(0x2c7f74), white = new THREE.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.8 }), zhu = cloth(ZHU), straw = new THREE.MeshStandardMaterial({ color: 0xb9964a, roughness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.6 });
  // 米白內袍、土黃外袍（前開、下襬白紋）
  g.add(mk(lathe([[0.6, 0.04], [0.5, 0.5], [0.36, 1.0], [0.3, 1.3], [0.27, 1.5], [0.13, 1.66], [0.09, 1.7]], 24), cream, null, null, [1, 1, 0.82]));
  const rg = buildDrape([[0.2, 1.66], [0.34, 1.52], [0.4, 1.25], [0.5, 0.85], [0.64, 0.4], [0.72, 0.1]], { gap: 0.95, folds: 10, foldAmp: 0.055, flat: 0.84 });
  const robe = mk(rg, robeM), robeIn = mk(rg, cream.clone()); robeIn.material.side = THREE.BackSide; g.add(robe, robeIn);
  // 外袍的白色領緣
  [-1, 1].forEach((k) => g.add(mk(new THREE.BoxGeometry(0.07, 1.15, 0.025), cream, [k * 0.2, 1.02, 0.3], [-0.2, 0, k * -0.16])));
  g.add(mk(new THREE.TorusGeometry(0.31, 0.06, 8, 24), tealM, [0, 1.2, 0], [Math.PI / 2, 0, 0], [1, 0.84, 1]));
  g.add(mk(new THREE.BoxGeometry(0.09, 0.6, 0.025), tealM, [0.02, 0.9, 0.3], [0.08, 0, 0.05])); g.add(mk(new THREE.BoxGeometry(0.08, 0.45, 0.025), tealM, [-0.08, 0.96, 0.29], [0.08, 0, -0.1])); g.add(mk(new THREE.SphereGeometry(0.06, 8, 6), tealM, [0, 1.2, 0.27]));
  g.add(mk(new THREE.SphereGeometry(0.1, 8, 6), dark, [-0.16, 0.05, 0.18], null, [0.9, 0.5, 1.6])); g.add(mk(new THREE.SphereGeometry(0.1, 8, 6), dark, [0.16, 0.05, 0.18], null, [0.9, 0.5, 1.6]));
  // 寬袖：右手握杖、左手微張
  const sleeve = (k, rx, rz) => {
    const a = new THREE.Group(); a.position.set(k * 0.3, 1.53, 0);
    a.add(mk(lathe([[0.02, 0.04], [0.12, 0], [0.17, -0.25], [0.26, -0.6], [0.27, -0.66]], 14), mustard, null, null, [1, 1, 0.7]));
    a.add(mk(lathe([[0.272, -0.58], [0.285, -0.69], [0.22, -0.7]], 14), cream, null, null, [1, 1, 0.7]));
    a.add(mk(new THREE.SphereGeometry(0.06, 10, 8), skin, [0, -0.74, 0], null, [0.9, 1.2, 0.8]));
    a.rotation.set(rx, 0, rz); g.add(a); return a;
  };
  sleeve(1, -0.85, 0.3); sleeve(-1, -0.25, -0.3);
  // 頭：白髮髻、長鬚、笑眼
  const head = new THREE.Group(); head.position.y = 1.98; g.add(head);
  head.add(mk(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 10), skin, [0, -0.3, 0]));
  head.add(mk(new THREE.SphereGeometry(0.29, 26, 20), skin, null, null, [1, 1.06, 0.98]));
  head.add(mk(new THREE.SphereGeometry(0.305, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), white, [0, 0.02, -0.02], [-0.5, 0, 0]));
  head.add(mk(new THREE.SphereGeometry(0.11, 12, 10), white, [0, 0.36, -0.08])); head.add(mk(new THREE.TorusGeometry(0.075, 0.022, 6, 14), zhu, [0, 0.29, -0.07], [Math.PI / 2 - 0.2, 0, 0]));
  [-1, 1].forEach((k) => {
    head.add(mk(new THREE.BoxGeometry(0.03, 0.28, 0.008), zhu, [k * 0.05, 0.16, -0.3], [0.2, 0, k * 0.15]));
    head.add(mk(new THREE.SphereGeometry(0.05, 8, 6), skin, [k * 0.285, -0.03, 0], null, [0.5, 1.1, 0.8]));
    head.add(mk(new THREE.TorusGeometry(0.045, 0.008, 4, 10, Math.PI), dark, [k * 0.11, 0.0, 0.265], [0, k * 0.2, 0])); // 瞇著笑的眼
    head.add(mk(tube([V(k * 0.05, 0.1, 0.275), V(k * 0.15, 0.115, 0.25), V(k * 0.25, 0.02, 0.2)], (t) => 0.02 - 0.014 * t, 6, 5), white)); // 長眉
    head.add(mk(tube([V(k * 0.02, -0.105, 0.285), V(k * 0.12, -0.14, 0.26), V(k * 0.17, -0.3, 0.22)], (t) => 0.026 - 0.018 * t, 6, 5), white)); // 八字鬍
    head.add(mk(new THREE.ConeGeometry(0.06, 0.4, 6), white, [k * 0.25, -0.2, -0.05], [Math.PI, 0, k * 0.1], [0.6, 1, 1]));
  });
  head.add(mk(new THREE.SphereGeometry(0.03, 8, 6), skin, [0, -0.06, 0.29]));
  const beard = mk(lathe([[0.005, -0.95], [0.05, -0.8], [0.09, -0.55], [0.13, -0.3], [0.15, -0.14], [0.1, -0.06]], 12), white, [0, 0.0, 0.2], [0.12, 0, 0], [1.1, 1, 0.5]); head.add(beard);
  // 蓍草杖：一束蓍草、頂端開花、朱繩綁著
  const staff = new THREE.Group(); staff.position.set(0.52, 0, 0.42); g.add(staff);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, r0 = 0.012 + (i % 4) * 0.012, top = V(Math.cos(a) * (0.1 + (i % 3) * 0.07), 2.55 + (i % 5) * 0.09, Math.sin(a) * (0.1 + (i % 3) * 0.07));
    staff.add(mk(tube([V(Math.cos(a) * r0 * 1.5, 0, Math.sin(a) * r0 * 1.5), V(Math.cos(a) * r0, 1.5, Math.sin(a) * r0), top], () => 0.013, 8, 4), straw));
    for (let j = 0; j < 4; j++) staff.add(mk(new THREE.IcosahedronGeometry(0.055, 0), cream, [top.x + Math.cos(j * 1.7 + i) * 0.06, top.y + 0.02 + (j % 2) * 0.04, top.z + Math.sin(j * 1.7 + i) * 0.06]));
  }
  staff.add(mk(new THREE.TorusGeometry(0.05, 0.02, 6, 14), zhu, [0, 1.55, 0], [Math.PI / 2, 0, 0])); staff.add(mk(new THREE.TorusGeometry(0.05, 0.02, 6, 14), zhu, [0, 1.62, 0], [Math.PI / 2, 0, 0]));
  staff.add(mk(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 4), zhu, [0.06, 1.42, 0.03])); staff.add(mk(new THREE.ConeGeometry(0.035, 0.16, 8), zhu, [0.06, 1.24, 0.03]));
  shadows(g); robeIn.castShadow = false;
  g.userData.anim = (dt, t) => { swayDrape(rg, 0, t * 0.5, 0.6); beard.rotation.z = Math.sin(t * 1.1) * 0.04; head.rotation.x = Math.sin(t * 0.8) * 0.03; };
  return g;
};
