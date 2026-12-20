// 寫實遠景環與照片材質。
// 圖片是 Codex 產生的原創寫實圖（assets/env/），不是任何現成照片或他人作品。
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
// 圖還沒載入前先用一格中性灰頂著
const blank = (() => { const t = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; })();
let SUF = '';
export const setPhotoLow = (v) => { SUF = v ? '_m' : ''; };

// 平均亮度（線性），用來把照片正規化成「細節」，不改掉原本調好的明暗
const meanLuma = (img) => {
  const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 24, 24);
  const d = g.getImageData(0, 0, 24, 24).data; let s = 0;
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  for (let i = 0; i < d.length; i += 4) s += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
  return s / (d.length / 4);
};

const cache = {};
// 回傳兩個可直接掛進 shader 的 uniform：u 是貼圖、g 是增益；圖載好後自動換上
export const photoTex = (name, target = 0.7) => (cache[name] ||= (() => {
  const u = { value: blank }, g = { value: 1 };
  loader.load(`./assets/env/${name}${SUF}.jpg`, (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 8;
    g.value = target / Math.max(0.02, meanLuma(t.image)); u.value = t;
  });
  return { u, g };
})());

// 把岩石類材質換成「世界座標三向投影」的照片質感：側面用 side、朝上的面用 top；
// 頂點色偏綠的地方（草地、苔）改用 top2。原本的頂點色與打光照舊相乘。
export const photoize = (m, { side, top, top2 = null, scl = 0.14, sclTop = 0.16, sat = 1 } = {}) => {
  const prev = m.onBeforeCompile;
  const prevKey = m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : null;
  const t2 = top2 || top;
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r);
    Object.assign(s.uniforms, { uPS: side.u, uPSg: side.g, uPT: top.u, uPTg: top.g, uPT2: t2.u, uPT2g: t2.g, uPScl: { value: new THREE.Vector2(scl, sclTop) }, uPSat: { value: sat } });
    s.vertexShader = 'varying vec3 vWPos; varying vec3 vWNor;\n' + s.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec4 pw = vec4(transformed, 1.0); vec3 nw = objectNormal;
        #ifdef USE_INSTANCING
          pw = instanceMatrix * pw; nw = mat3(instanceMatrix) * nw;
        #endif
        pw = modelMatrix * pw; vWPos = pw.xyz; vWNor = normalize(mat3(modelMatrix) * nw); }`);
    s.fragmentShader = 'uniform sampler2D uPS, uPT, uPT2; uniform float uPSg, uPTg, uPT2g, uPSat; uniform vec2 uPScl; varying vec3 vWPos; varying vec3 vWNor;\n' + s.fragmentShader.replace('#include <map_fragment>', `{
        vec3 wn = normalize(vWNor); vec3 bw = abs(wn); bw = bw * bw * bw * bw; float sw = bw.x + bw.z + 1e-4;
        vec3 sd = (texture2D(uPS, vWPos.zy * uPScl.x).rgb * bw.x + texture2D(uPS, vWPos.xy * uPScl.x).rgb * bw.z) / sw * uPSg;
        vec2 tuv = vWPos.xz * uPScl.y;
        vec3 tp = texture2D(uPT, tuv).rgb * uPTg;
        #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
          float gr = smoothstep(1.1, 1.42, vColor.g / max(vColor.r, 1e-3));
          tp = mix(tp, texture2D(uPT2, tuv * 1.35).rgb * uPT2g, gr);
        #endif
        vec3 ph = mix(sd, tp, smoothstep(0.5, 0.82, wn.y));
        // 大尺度的明暗變化，蓋掉重複感
        vec3 mac = texture2D(uPS, vWPos.xz * uPScl.x * 0.13 + 0.37).rgb * uPSg;
        ph *= mix(vec3(1.0), mac, 0.45);
        ph = mix(vec3(dot(ph, vec3(0.2126, 0.7152, 0.0722))), ph, uPSat);
        diffuseColor.rgb *= ph;
      }`);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|photo';
  m.needsUpdate = true; return m;
};

// 遠景環：八段寫實喀斯特雲海圖繞一圈，跟著鏡頭走（等同無限遠），依天色在 清晨／夜／金色 三組之間交融
export const makeBackdrop = (scene, TAIL) => {
  const R = 1400, SEG = 6, H = (2 * Math.PI * R / SEG) / 1.5, HOR = 0.38;
  const names = ['dawn', 'night', 'gold'], U = {};
  names.forEach((n, i) => ['a', 'b'].forEach((k) => {
    const u = { value: blank }; U[`t${i}${k}`] = u;
    loader.load(`./assets/env/bg_${n}_${k}${SUF}.jpg`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; u.value = t; });
  }));
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    uniforms: { ...U, uW: { value: new THREE.Vector3(1, 0, 0) }, uFog: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uGain: { value: 1 }, uHaze: { value: 0.5 }, uSunK: { value: 0 }, uOp: { value: 1 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vD; void main(){ vUv = uv; vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D t0a, t0b, t1a, t1b, t2a, t2b; uniform vec3 uW, uFog, uSunC, uSun; uniform float uGain, uHaze, uSunK, uOp; varying vec2 vUv; varying vec3 vD;
      vec3 pick(sampler2D a, sampler2D b, vec2 uv, float wa){ return mix(texture2D(b, uv).rgb, texture2D(a, uv).rgb, wa); }
      void main(){
        vec2 uv = vec2(vUv.x * ${SEG}.0, vUv.y);
        // 兩張構圖輪流：a a' b b' a a'（鏡像相接），a 與 b 交界處柔化
        float wa = 1.0 - (smoothstep(1.86, 2.14, uv.x) - smoothstep(3.86, 4.14, uv.x));
        vec3 c = vec3(0.0);
        if (uW.x > 0.003) c += uW.x * pick(t0a, t0b, uv, wa);
        if (uW.y > 0.003) c += uW.y * pick(t1a, t1b, uv, wa);
        if (uW.z > 0.003) c += uW.z * pick(t2a, t2b, uv, wa);
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c *= uGain;
        vec3 d = normalize(vD); float sd = max(dot(d, normalize(uSun)), 0.0);
        // 朝太陽的那一側比較亮；太陽本身藏在石柱後面透出來
        c *= 1.0 + 0.45 * uSunK * sd * sd;
        c += uSunC * uSunK * (pow(sd, 900.0) * 9.0 + pow(sd, 60.0) * 0.55 + pow(sd, 8.0) * 0.12) * smoothstep(0.18, 0.5, lum) * smoothstep(${(HOR - 0.03).toFixed(2)}, ${(HOR + 0.05).toFixed(2)}, vUv.y);
        // 大氣透視：雲海以下完全融進霧色，越往上越清楚
        float hz = mix(uHaze, 1.0, smoothstep(${(HOR + 0.1).toFixed(2)}, ${(HOR - 0.04).toFixed(2)}, vUv.y));
        c = mix(c, uFog, hz);
        float a = (1.0 - smoothstep(0.72, 0.97, vUv.y)) * uOp;
        gl_FragColor = vec4(c, a);${TAIL}}`,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true), mat);
  mesh.renderOrder = -0.5; mesh.frustumCulled = false; mesh.userData.env = 1; scene.add(mesh);
  return {
    mesh, mat,
    follow(cam) { mesh.position.set(cam.position.x, cam.position.y - 26 + H * (0.5 - HOR), cam.position.z); },
  };
};
