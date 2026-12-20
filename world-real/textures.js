// 乾之境（寫實版）：所有貼圖都用程式產生，不載入任何外部圖檔
import * as THREE from 'three';

// 可重現的亂數
export const rng = (seed) => {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const sm = (t) => t * t * (3 - 2 * t);

// ---------- 3D 值噪聲（給頂點位移用） ----------
const h3 = (x, y, z) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise3 = (x, y, z) => {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = sm(x - xi), v = sm(y - yi), w = sm(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
    l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v), w);
};
export const fbm3 = (x, y, z, oct = 4) => { let a = 0.5, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z); n += a; a *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03; } return s / n; };

// ---------- 可無縫拼接的 2D fbm ----------
export const fbmTile = (size, period, oct, seed) => {
  const out = new Float32Array(size * size), R = rng(seed);
  let amp = 1, tot = 0, p = period;
  for (let o = 0; o < oct; o++) {
    const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = R();
    const k = p / size;
    for (let y = 0; y < size; y++) {
      const fy = y * k, y0 = Math.floor(fy), ty = sm(fy - y0), ya = (y0 % p) * p, yb = ((y0 + 1) % p) * p;
      for (let x = 0; x < size; x++) {
        const fx = x * k, x0 = Math.floor(fx), tx = sm(fx - x0), xa = x0 % p, xb = (x0 + 1) % p;
        const a = g[ya + xa] + (g[ya + xb] - g[ya + xa]) * tx, b = g[yb + xa] + (g[yb + xb] - g[yb + xa]) * tx;
        out[y * size + x] += (a + (b - a) * ty) * amp;
      }
    }
    tot += amp; amp *= 0.5; p *= 2; if (p > size) break;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
};

const mkCanvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const toTex = (c, { srgb = false, rx = 1, ry = 1, wrap = true } = {}) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry); t.anisotropy = 4; return t;
};
// 高度場 → 法線貼圖
const normalFromHeight = (h, size, strength) => {
  const c = mkCanvas(size), g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const l = h[y * size + ((x + size - 1) % size)], r = h[y * size + ((x + 1) % size)];
    const u = h[((y + size - 1) % size) * size + x], dn = h[((y + 1) % size) * size + x];
    let nx = (l - r) * strength, ny = (dn - u) * strength, nz = 1; const m = Math.hypot(nx, ny, nz);
    const i = (y * size + x) * 4; d[i] = (nx / m * 0.5 + 0.5) * 255; d[i + 1] = (ny / m * 0.5 + 0.5) * 255; d[i + 2] = (nz / m * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
};
const grayCanvas = (size, fn) => {
  const c = mkCanvas(size), g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data;
  for (let i = 0; i < size * size; i++) { const v = fn(i); d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; d[i * 4 + 3] = v[3] ?? 255; }
  g.putImageData(im, 0, 0); return c;
};

let LOW = false;
export const setTexLow = (v) => { LOW = v; };
const cache = {};
const once = (k, f) => (cache[k] ||= f());

export const TX = {
  // 給 shader 用的噪聲：RGB 三個頻段
  get noise() {
    return once('noise', () => {
      const s = 256, a = fbmTile(s, 4, 5, 11), b = fbmTile(s, 8, 4, 23), c = fbmTile(s, 16, 3, 37);
      const t = toTex(grayCanvas(s, (i) => [a[i] * 255, b[i] * 255, c[i] * 255]));
      t.anisotropy = 1; return t;
    });
  },
  // 岩石：反照率細節、法線、粗糙度
  get rock() {
    return once('rock', () => {
      const s = LOW ? 256 : 512, a = fbmTile(s, 4, 7, 101), b = fbmTile(s, 6, 5, 202), c = fbmTile(s, 32, 3, 303);
      const h = new Float32Array(s * s);
      for (let i = 0; i < h.length; i++) {
        const crack = 1 - Math.abs(b[i] * 2 - 1); // 脊狀裂紋
        h[i] = a[i] * 0.8 + c[i] * 0.26 - Math.pow(crack, 30) * 0.03;
      }
      const map = toTex(grayCanvas(s, (i) => { const crack = Math.pow(1 - Math.abs(b[i] * 2 - 1), 22); const v = 214 + (a[i] - 0.5) * 120 + (c[i] - 0.5) * 60 - crack * 22; const k = Math.max(90, Math.min(255, v)); return [k, k * 0.985, k * 0.96]; }), { srgb: true });
      const normal = toTex(normalFromHeight(h, s, LOW ? 5 : 9));
      const rough = toTex(grayCanvas(s, (i) => { const v = 200 + (a[i] - 0.5) * 90 + (c[i] - 0.5) * 40; return [v, v, v]; }));
      return { map, normal, rough };
    });
  },
  // 水面法線
  get water() {
    return once('water', () => {
      const s = 256, a = fbmTile(s, 6, 5, 401), b = fbmTile(s, 14, 3, 402), h = new Float32Array(s * s);
      for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.7 + (1 - Math.abs(b[i] * 2 - 1)) * 0.3;
      return toTex(normalFromHeight(h, s, 6));
    });
  },
  // 龍鱗：灰階反照率＋法線
  get scale() {
    return once('scale', () => {
      const s = 256, N = 8, h = new Float32Array(s * s), tone = new Float32Array(s * s), n = fbmTile(s, 16, 3, 55);
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const u = x / s * N, v = y / s * N; let best = 0, bt = 0;
        for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 2; j++) {
          const off = (((j % 2) + 2) % 2) * 0.5;
          for (let i = Math.floor(u - off) - 1; i <= Math.floor(u - off) + 1; i++) {
            const cx = i + off + 0.5, cy = j, dx = (u - cx) / 0.62, dy = (v - cy) / 1.05;
            const d = dx * dx + dy * dy; if (d >= 1) continue;
            // 每片鱗往尾端翹起，前後相疊
            const hh = (1 - d) * (0.45 + 0.55 * (dy * 0.5 + 0.5)) + j * 1e-4;
            if (hh > best) { best = hh; bt = h3(((i % N) + N) % N, ((j % N) + N) % N, 7); }
          }
        }
        h[y * s + x] = best; tone[y * s + x] = bt;
      }
      const map = toTex(grayCanvas(s, (i) => { const v = 95 + Math.pow(Math.min(1, h[i] * 1.25), 0.6) * 135 + (tone[i] - 0.5) * 34 + (n[i] - 0.5) * 20; return [v, v, v]; }), { srgb: true });
      const normal = toTex(normalFromHeight(h, s, 7));
      return { map, normal };
    });
  },
  // 布料織紋法線
  get cloth() {
    return once('cloth', () => {
      const s = 128, n = fbmTile(s, 32, 2, 77), h = new Float32Array(s * s);
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) h[y * s + x] = Math.sin(x / s * Math.PI * 2 * 20) * Math.sin(y / s * Math.PI * 2 * 20) * 0.5 + n[y * s + x] * 0.6;
      return toTex(normalFromHeight(h, s, 1.6), { rx: 5, ry: 5 });
    });
  },
  // 柔邊光暈
  get soft() {
    return once('soft', () => {
      const c = mkCanvas(128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 62);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.5)'); r.addColorStop(0.65, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128); return toTex(c, { srgb: true, wrap: false });
    });
  },
  // 有受光方向的雲團（上亮下暗）
  get clouds() {
    return once('clouds', () => [1, 2, 3].map((seed) => {
      const s = 256, c = mkCanvas(s), g = c.getContext('2d'), R = rng(seed * 97);
      for (let i = 0; i < 34; i++) {
        const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 0.3, x = s / 2 + Math.cos(a) * d * s * 1.25, y = s * 0.56 + Math.sin(a) * d * s * 0.5 - R() * s * 0.1, r = s * (0.09 + R() * 0.13);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,.26)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = 'source-atop';
      const sh = g.createLinearGradient(0, s * 0.3, 0, s * 0.8);
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(96,108,138,.6)');
      g.fillStyle = sh; g.fillRect(0, 0, s, s);
      return toTex(c, { srgb: true, wrap: false });
    }));
  },
  // 絲狀的霧
  get mist() {
    return once('mist', () => {
      const s = 128, a = fbmTile(s, 4, 4, 808);
      return toTex(grayCanvas(s, (i) => { const x = (i % s) / s - 0.5, y = Math.floor(i / s) / s - 0.5, r = Math.hypot(x, y) * 2; const f = Math.max(0, 1 - r); const al = Math.min(1, sm(f) * (0.35 + a[i] * 1.3)); return [255, 255, 255, al * 255]; }), { srgb: true, wrap: false });
    });
  },
  // 銅錢：古銅＋銅綠
  get coin() {
    return once('coin', () => {
      const s = 256, a = fbmTile(s, 4, 5, 909), b = fbmTile(s, 10, 4, 910);
      const map = toTex(grayCanvas(s, (i) => {
        const p = Math.max(0, Math.min(1, (a[i] - 0.52) * 7)), g = (b[i] - 0.5) * 50;
        return [196 + g - p * 120, 150 + g - p * 2, 74 + g * 0.6 + p * 62];
      }), { srgb: true });
      // 銅綠的地方不反光、比較粗
      const rm = toTex(grayCanvas(s, (i) => { const p = Math.max(0, Math.min(1, (a[i] - 0.52) * 7)); return [0, 80 + p * 150 + (b[i] - 0.5) * 50, 255 - p * 215]; }));
      return { map, rm };
    });
  },
  // 斗篷／長袍：底色＋下襬兩道條紋
  drape(key, base, stripe) {
    return once('drape' + key, () => {
      const s = 256, c = mkCanvas(s), g = c.getContext('2d'), n = fbmTile(s, 32, 3, 1234 + key.length);
      g.fillStyle = base; g.fillRect(0, 0, s, s);
      const im = g.getImageData(0, 0, s, s), d = im.data;
      for (let i = 0; i < s * s; i++) { const k = 0.86 + n[i] * 0.28; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; }
      g.putImageData(im, 0, 0);
      g.fillStyle = stripe; g.fillRect(0, s * 0.865, s, s * 0.028); g.fillRect(0, s * 0.915, s, s * 0.028);
      const t = toTex(c, { srgb: true }); return t;
    });
  },
};
