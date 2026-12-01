// Procedural PBR textures, authored at real-world scale.
// Every texture states the physical size (in metres) that one tile covers,
// and geometry UVs are written in metres, so texture.repeat = 1 / tileSize.
import * as THREE from 'three';

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function rng(seed) {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// tileable value noise
function noise2(size, cells, seed) {
  const r = rng(seed);
  const g = new Float32Array(cells * cells).map(() => r());
  const out = new Float32Array(size * size);
  const sm = t => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / size * cells, fy = y / size * cells;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = sm(fx - x0), ty = sm(fy - y0);
    const a = g[(y0 % cells) * cells + (x0 % cells)], b = g[(y0 % cells) * cells + ((x0 + 1) % cells)];
    const c = g[((y0 + 1) % cells) * cells + (x0 % cells)], d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
    out[y * size + x] = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  }
  return out;
}

function fbm(size, seed, octaves = [[4, .5], [8, .25], [16, .15], [32, .1]]) {
  const out = new Float32Array(size * size);
  octaves.forEach(([cells, amp], i) => {
    const n = noise2(size, cells, seed + i * 97);
    for (let k = 0; k < out.length; k++) out[k] += n[k] * amp;
  });
  return out;
}

function toTexture(canvas, tile, srgb) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / tile[0], 1 / tile[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function greyCanvas(size, values, lo, hi, w = size) {
  const c = makeCanvas(w, size), ctx = c.getContext('2d');
  const img = ctx.createImageData(w, size);
  for (let i = 0; i < values.length; i++) {
    const v = Math.max(0, Math.min(255, (lo + (hi - lo) * values[i]) * 255));
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function normalCanvas(height, w, h, strength) {
  const c = makeCanvas(w, h), ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const at = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
    const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    const i = (y * w + x) * 4;
    img.data[i] = (-dx / l * .5 + .5) * 255;
    img.data[i + 1] = (dy / l * .5 + .5) * 255;
    img.data[i + 2] = (1 / l * .5 + .5) * 255;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const cache = {};

// Woven upholstery fabric. One tile = 60 mm, ~1.5 mm threads.
export function fabric(kind = 'weave') {
  if (cache['fab' + kind]) return cache['fab' + kind];
  const S = 256, tileM = kind === 'boucle' ? 0.08 : kind === 'linen' ? 0.04 : 0.06;
  const threads = kind === 'linen' ? 40 : 40;
  const fib = fbm(S, kind.length * 13, [[32, .5], [64, .35], [128, .3]]);
  const h = new Float32Array(S * S), col = new Float32Array(S * S);
  const bl = kind === 'boucle' ? fbm(S, 7, [[16, .5], [32, .6], [64, .4]]) : null;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * threads, v = y / S * threads;
    const iu = Math.floor(u), iv = Math.floor(v);
    const fu = u - iu, fv = v - iv;
    const warpUp = (iu + iv) % 2 === 0;
    const warp = Math.sin(fu * Math.PI), weft = Math.sin(fv * Math.PI);
    let hv = warpUp ? warp * .8 + weft * .2 : weft * .8 + warp * .2;
    const k = y * S + x;
    hv = hv * .7 + fib[k] * .5;
    if (bl) hv = bl[k] * 1.1 + hv * .25;
    h[k] = hv;
    col[k] = .78 + hv * .18 + (fib[k] - .5) * .12;
  }
  const map = toTexture(greyCanvas(S, col, 0, 1), [tileM, tileM], true);
  const normalMap = toTexture(normalCanvas(h, S, S, kind === 'boucle' ? 3 : 2.2), [tileM, tileM]);
  return (cache['fab' + kind] = { map, normalMap });
}

// Wood grain running along U. One tile = 0.6 m x 0.6 m.
export function wood(seed = 3) {
  if (cache['wood' + seed]) return cache['wood' + seed];
  const W = 512, H = 512, tile = 0.6;
  const n1 = noise2(H, 8, seed), n2 = fbm(W, seed + 5, [[16, .6], [64, .3], [128, .2]]);
  const col = new Float32Array(W * H), h = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x;
    const wob = n1[(y * H / H | 0) * H + (x * H / W | 0)] * 6;
    const ring = Math.sin((y / H * 34 + wob + n2[k] * 1.5) * Math.PI);
    const g = Math.pow(Math.abs(ring), 6);
    col[k] = .86 - g * .22 + (n2[k] - .5) * .18;
    h[k] = -g * .6 + n2[k] * .15;
  }
  const map = toTexture(greyCanvas(H, col, 0, 1, W), [tile, tile], true);
  const normalMap = toTexture(normalCanvas(h, W, H, 1.2), [tile, tile]);
  return (cache['wood' + seed] = { map, normalMap });
}

// Engineered flooring: 120 mm planks, staggered joints. One tile = 1.44 m.
export function floorPlanks() {
  if (cache.floor) return cache.floor;
  const S = 1024, tile = 1.44, plankW = 0.12, rows = Math.round(tile / plankW);
  const r = rng(42);
  const grain = fbm(S, 9, [[8, .4], [32, .35], [128, .3]]);
  const streak = noise2(S, 64, 4);
  const col = new Float32Array(S * S), h = new Float32Array(S * S), rough = new Float32Array(S * S);
  const rowInfo = [];
  for (let i = 0; i < rows; i++) {
    const cuts = []; let p = r() * .6;
    while (p < 1) { cuts.push(p); p += .35 + r() * .45; }
    rowInfo.push({ cuts, tones: cuts.concat([1]).map(() => (r() - .5) * .22) });
  }
  const rowPx = S / rows;
  for (let y = 0; y < S; y++) {
    const ri = Math.floor(y / rowPx), info = rowInfo[ri], fy = y - ri * rowPx;
    for (let x = 0; x < S; x++) {
      const k = y * S + x, fx = x / S;
      let seg = 0; while (seg < info.cuts.length && fx > info.cuts[seg]) seg++;
      const tone = info.tones[seg % info.tones.length];
      const seamY = fy < 1.5 || fy > rowPx - 1.5;
      const seamX = info.cuts.some(c => Math.abs(fx - c) * S < 1.5);
      const st = streak[(Math.floor(y / 2) % S) * S + (x % S)];
      const g = Math.sin((fy / rowPx * 5 + grain[k] * 3 + st) * Math.PI);
      let c = .8 + tone + (grain[k] - .5) * .16 - Math.pow(Math.abs(g), 8) * .12;
      let hv = -Math.pow(Math.abs(g), 8) * .3;
      if (seamX || seamY) { c *= .55; hv = -1; }
      col[k] = c; h[k] = hv; rough[k] = .55 + (grain[k] - .5) * .3 + (seamX || seamY ? .3 : 0);
    }
  }
  const map = toTexture(greyCanvas(S, col, 0, 1), [tile, tile], true);
  const normalMap = toTexture(normalCanvas(h, S, S, 1.5), [tile, tile]);
  const roughnessMap = toTexture(greyCanvas(S, rough, 0, 1), [tile, tile]);
  return (cache.floor = { map, normalMap, roughnessMap });
}

// Plaster / vinyl wallpaper fine bump. One tile = 0.5 m.
export function plaster() {
  if (cache.plaster) return cache.plaster;
  const S = 256, tile = 0.5;
  const n = fbm(S, 21, [[16, .3], [64, .4], [128, .5]]);
  const normalMap = toTexture(normalCanvas(n, S, S, 1.2), [tile, tile]);
  const map = toTexture(greyCanvas(S, n, .93, 1), [tile, tile], true);
  return (cache.plaster = { map, normalMap });
}

// Tufted rug pile. One tile = 0.12 m.
export function pile() {
  if (cache.pile) return cache.pile;
  const S = 256, tile = 0.12;
  const n = fbm(S, 33, [[32, .3], [64, .5], [128, .5]]);
  const col = n.map(v => .7 + v * .3);
  return (cache.pile = {
    map: toTexture(greyCanvas(S, col, 0, 1), [tile, tile], true),
    normalMap: toTexture(normalCanvas(n, S, S, 3), [tile, tile]),
  });
}

// Write box-projected UVs in metres on any geometry (uses the dominant normal axis).
export function metreUV(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
