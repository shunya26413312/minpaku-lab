// Furniture catalog. All dimensions are in millimetres (W = width along X, D = depth along Z, H = height).
// Each builder returns a THREE.Group whose origin is the centre of the footprint at floor level,
// with the front of the piece facing +Z. Geometry is built in metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fabric, wood, pile, metreUV } from './textures.js';

// ---------- materials ----------
const matCache = new Map();
export function mat(kind, color) {
  const key = kind + color;
  if (matCache.has(key)) return matCache.get(key);
  let m;
  const c = new THREE.Color(color);
  switch (kind) {
    case 'fabric': case 'boucle': case 'linen': {
      const t = fabric(kind === 'fabric' ? 'weave' : kind);
      m = new THREE.MeshPhysicalMaterial({
        color: c, map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(.6, .6),
        roughness: .92, sheen: 1, sheenRoughness: .55, sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), .35),
      });
      break;
    }
    case 'wood': {
      const t = wood(7);
      m = new THREE.MeshPhysicalMaterial({ color: c, map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(.4, .4), roughness: .5, clearcoat: .25, clearcoatRoughness: .45 });
      break;
    }
    case 'rug': { const t = pile(); m = new THREE.MeshStandardMaterial({ color: c, map: t.map, normalMap: t.normalMap, roughness: 1 }); break; }
    case 'metal': m = new THREE.MeshStandardMaterial({ color: c, roughness: .35, metalness: .9 }); break;
    case 'matte': m = new THREE.MeshStandardMaterial({ color: c, roughness: .75 }); break;
    case 'gloss': m = new THREE.MeshPhysicalMaterial({ color: c, roughness: .15, clearcoat: 1, clearcoatRoughness: .05 }); break;
    case 'ceramic': m = new THREE.MeshPhysicalMaterial({ color: c, roughness: .35, clearcoat: .6 }); break;
    case 'leaf': m = new THREE.MeshStandardMaterial({ color: c, roughness: .6, side: THREE.DoubleSide }); break;
    case 'glass': m = new THREE.MeshPhysicalMaterial({ color: c, roughness: .05, transmission: .9, thickness: .01, transparent: true, opacity: .35 }); break;
    case 'screen': m = new THREE.MeshPhysicalMaterial({ color: '#0b0c0e', roughness: .08, clearcoat: 1 }); break;
    case 'glow': m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .9, roughness: .9, side: THREE.DoubleSide }); break;
    case 'sky': m = new THREE.MeshBasicMaterial({ color: c }); break;
    default: m = new THREE.MeshStandardMaterial({ color: c, roughness: .6 });
  }
  matCache.set(key, m);
  return m;
}

// ---------- geometry helpers (metres) ----------
function mesh(geo, m, x, y, z) {
  metreUV(geo);
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}
// box sitting with its bottom at y
function box(g, w, h, d, m, x = 0, y = 0, z = 0, r = 0) {
  const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)) : new THREE.BoxGeometry(w, h, d);
  const o = mesh(geo, m, x, y + h / 2, z); g.add(o); return o;
}
function cyl(g, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 20) {
  const o = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y + h / 2, z); g.add(o); return o;
}
function legs4(g, w, d, h, inset, r, m, square) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 - inset), z = sz * (d / 2 - inset);
    if (square) box(g, r * 2, h, r * 2, m, x, 0, z); else cyl(g, r, r * .8, h, m, x, 0, z, 12);
  }
}

// ---------- builders: (g, w, d, h, colors) all in metres ----------
const B = {
  bed(g, w, d, h, c) {
    const fw = mat('wood', c.frame), fab = mat('linen', c.bedding), mt = mat('fabric', '#f4f2ee');
    legs4(g, w, d, .1, .06, .022, fw, true);
    box(g, w, .16, d, fw, 0, .1, 0, .01);                       // frame
    box(g, w, h, .05, fw, 0, 0, -d / 2 + .025, .012);           // headboard
    box(g, w - .04, .2, d - .08, mt, 0, .26, .02, .05);          // mattress
    box(g, w - .02, .07, d * .68, fab, 0, .43, d * .16 - .01, .03); // duvet
    box(g, w + .01, .035, d * .45, fab, 0, .26, d * .26, .015);  // duvet overhang
    const pc = w > 1.3 ? 2 : 1, pw = pc === 2 ? w / 2 - .08 : w - .2;
    for (let i = 0; i < pc; i++) box(g, pw, .12, .38, mat('linen', '#ffffff'), pc === 2 ? (i ? 1 : -1) * (w / 4) : 0, .44, -d / 2 + .3, .05);
  },
  bunk(g, w, d, h, c) {
    const fw = mat('wood', c.frame), mt = mat('linen', c.bedding);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, .06, h, .06, fw, sx * (w / 2 - .03), 0, sz * (d / 2 - .03), .006);
    for (const y of [.18, h * .62]) {
      box(g, w, .1, .04, fw, 0, y, d / 2 - .02); box(g, w, .1, .04, fw, 0, y, -d / 2 + .02);
      box(g, .04, .1, d, fw, w / 2 - .02, y, 0); box(g, .04, .1, d, fw, -w / 2 + .02, y, 0);
      box(g, w - .1, .14, d - .1, mt, 0, y + .06, 0, .04);
      box(g, w - .3, .1, .32, mat('linen', '#ffffff'), 0, y + .2, -d / 2 + .25, .04);
    }
    const yt = h * .62 + .1;
    box(g, .04, .22, d * .65, fw, w / 2 - .02, yt, -d * .17); box(g, .04, .22, d * .65, fw, -w / 2 + .02, yt, -d * .17);
    box(g, w, .2, .04, fw, 0, yt, -d / 2 + .02);
    // ladder at foot
    for (let y = .4; y < yt; y += .28) box(g, w * .4, .03, .03, fw, w * .2, y, d / 2 - .02);
  },
  sofa(g, w, d, h, c, bed) {
    const f = mat(c.kind || 'fabric', c.fabric), lg = mat('wood', '#5a3f2c');
    const arm = bed ? .12 : .16, seatH = .42;
    legs4(g, w, d, .12, .06, .02, lg, false);
    box(g, w, .18, d, f, 0, .12, 0, .03);                                   // base
    box(g, arm, h - .12, d, f, -w / 2 + arm / 2, .12, 0, .05);
    box(g, arm, h - .12, d, f, w / 2 - arm / 2, .12, 0, .05);
    const n = w - arm * 2 > 1.4 ? 3 : 2, cw = (w - arm * 2) / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + arm + cw * (i + .5);
      box(g, cw - .01, .14, d - .24, f, x, .29, .1, .05);                     // seat
      box(g, cw - .02, h - seatH - .02, .2, f, x, seatH, -d / 2 + .14, .07);  // back
    }
    box(g, w - arm * 2, h - .3, .1, f, 0, .3, -d / 2 + .05, .03);           // back panel
  },
  sofabed(g, w, d, h, c) { B.sofa(g, w, d, h, c, true); },
  table(g, w, d, h, c) {
    const t = mat('wood', c.top), l = c.leg === 'metal' ? mat('metal', '#1c1c1c') : mat('wood', c.top);
    box(g, w, .03, d, t, 0, h - .03, 0, .004);
    legs4(g, w, d, h - .03, .06, .02, l, c.leg === 'metal');
  },
  lowtable(g, w, d, h, c) {
    const t = mat('wood', c.top);
    box(g, w, .025, d, t, 0, h - .025, 0, .004);
    box(g, w - .1, .018, d - .1, t, 0, .12, 0, .003);
    legs4(g, w, d, h - .025, .04, .018, t, true);
  },
  chair(g, w, d, h, c) {
    const fw = mat('wood', c.frame), s = mat('fabric', c.seat);
    legs4(g, w, d, .44, .03, .015, fw, false);
    box(g, w, .05, d, s, 0, .42, 0, .02);
    for (const sx of [-1, 1]) box(g, .03, h - .44, .03, fw, sx * (w / 2 - .03), .44, -d / 2 + .03);
    box(g, w - .02, .16, .025, fw, 0, h - .2, -d / 2 + .03, .008);
  },
  tvboard(g, w, d, h, c) {
    const b = mat('wood', c.body), k = mat('matte', '#1a1a1a');
    box(g, w, h - .08, d, b, 0, .08, 0, .006);
    for (const sx of [-1, 1]) box(g, .04, .08, d - .1, k, sx * (w / 2 - .1), 0, 0);
    const n = 3, dw = (w - .02) / n;
    for (let i = 1; i < n; i++) box(g, .004, h - .12, .002, k, -w / 2 + .01 + dw * i, .1, d / 2 + .001);
    box(g, w - .02, .004, .002, k, 0, h - .06, d / 2 + .001);
  },
  tv(g, w, d, h, c) {
    const k = mat('matte', '#16171a');
    box(g, w * .35, .015, .22, k, 0, 0, 0, .005);
    box(g, .06, .1, .03, k, 0, .015, -.02);
    box(g, w, h - .08, .035, k, 0, .08, -.02, .006);
    box(g, w - .02, h - .1, .002, mat('screen', '#000'), 0, .09, -.002);
  },
  rug(g, w, d, h, c) { box(g, w, Math.max(h, .008), d, mat('rug', c.pile), 0, 0, 0, .004); },
  desk(g, w, d, h, c) {
    const t = mat('wood', c.top), m = mat('metal', '#202020');
    box(g, w, .025, d, t, 0, h - .025, 0, .004);
    for (const sx of [-1, 1]) {
      box(g, .03, h - .025, .03, m, sx * (w / 2 - .04), 0, d / 2 - .05);
      box(g, .03, h - .025, .03, m, sx * (w / 2 - .04), 0, -d / 2 + .05);
      box(g, .03, .03, d - .1, m, sx * (w / 2 - .04), .1, 0);
    }
  },
  shelf(g, w, d, h, c) {
    const b = mat('wood', c.body), side = .018;
    box(g, side, h, d, b, -w / 2 + side / 2); box(g, side, h, d, b, w / 2 - side / 2);
    box(g, w, h, .006, b, 0, 0, -d / 2 + .003);
    const n = Math.max(3, Math.round(h / .36));
    const r = mulberry(w * 1000 + h);
    const palette = ['#c7b299', '#55606b', '#a7463a', '#e6e1d6', '#2e4a3f', '#d9a441', '#7c8a95'];
    for (let i = 0; i <= n; i++) {
      const y = i * (h - side) / n;
      box(g, w - side * 2, side, d - .01, b, 0, y, 0);
      if (i < n && i % 2 === 0) { // books
        let x = -w / 2 + side + .02;
        while (x < w * .1) {
          const bw = .02 + r() * .025, bh = .18 + r() * .1;
          box(g, bw, bh, d * .7, mat('matte', palette[Math.floor(r() * palette.length)]), x + bw / 2, y + side, 0);
          x += bw + .002;
        }
      } else if (i < n) {
        cyl(g, .05, .04, .14, mat('ceramic', '#e8e4dc'), w * .2, y + side, 0);
      }
    }
  },
  plant(g, w, d, h, c) {
    const pot = mat('ceramic', c.pot), leaf = mat('leaf', '#3f6b3a'), leaf2 = mat('leaf', '#557f45');
    const pr = Math.min(w, d) * .32;
    cyl(g, pr, pr * .78, h * .26, pot, 0, 0, 0, 28);
    cyl(g, pr * .95, pr * .95, .01, mat('matte', '#3b2d22'), 0, h * .25, 0, 28);
    const r = mulberry(7);
    for (let i = 0; i < 20; i++) {
      const a = r() * Math.PI * 2, rad = r() * w * .35, y = h * .32 + r() * h * .6;
      const s = .06 + r() * .07;
      const lf = new THREE.Mesh(metreUV(new THREE.SphereGeometry(s, 8, 6)), i % 2 ? leaf : leaf2);
      lf.scale.set(1, .25, 2.2); lf.rotation.set(r() - .5, a, (r() - .5) * .8);
      lf.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad); lf.castShadow = true; g.add(lf);
    }
    cyl(g, .008, .01, h * .6, mat('matte', '#4b3a2a'), 0, h * .25, 0, 6);
  },
  lamp(g, w, d, h, c) {
    const m = mat('metal', c.metal);
    cyl(g, w * .4, w * .42, .025, m, 0, 0, 0, 28);
    cyl(g, .01, .01, h - .3, m, 0, .025, 0, 8);
    const shade = cyl(g, w * .35, w * .48, .3, mat('glow', '#fff3df'), 0, h - .32, 0, 32);
    shade.castShadow = false;
    const l = new THREE.PointLight('#ffd9a8', 1.6, 4, 2); l.position.set(0, h - .2, 0); g.add(l);
  },
  futon(g, w, d, h, c) {
    box(g, w, .07, d, mat('fabric', '#f2efe8'), 0, 0, 0, .03);
    box(g, w - .04, .05, d * .66, mat('linen', c.bedding), 0, .06, d * .16, .025);
    box(g, w * .55, .1, .34, mat('linen', '#ffffff'), 0, .06, -d / 2 + .24, .04);
  },
  rack(g, w, d, h, c) {
    const m = mat('metal', c.metal);
    for (const sx of [-1, 1]) { box(g, .025, h, .025, m, sx * (w / 2 - .02), 0, 0); box(g, .025, .025, d, m, sx * (w / 2 - .02), .02, 0); }
    box(g, w, .022, .022, m, 0, h - .03, 0);
    box(g, w - .05, .02, d - .08, mat('wood', '#cfb592'), 0, .16, 0);
    const r = mulberry(11), cols = ['#e8e3d8', '#3c4a5c', '#b8a07e', '#2b2b2b', '#c9c3b8'];
    for (let i = 0; i < 6; i++) box(g, .03, h * .45 + r() * .2, .42, mat('fabric', cols[i % cols.length]), -w / 2 + .12 + i * (w - .24) / 5, h - .08 - (h * .45 + r() * .2), 0, .015);
  },
  wardrobe(g, w, d, h, c) {
    const b = mat('matte', c.body), k = mat('metal', '#8a8a8a');
    box(g, w, h - .05, d, b, 0, .05, 0, .004);
    box(g, w - .02, .05, d - .04, mat('matte', '#222'), 0, 0, 0);
    box(g, .003, h - .1, .002, mat('matte', '#555'), 0, .07, d / 2 + .001);
    for (const sx of [-1, 1]) box(g, .012, .3, .02, k, sx * .03, h * .5, d / 2 + .01);
  },
  window(g, w, d, h, c) {
    const f = mat('matte', '#d8d6d0');
    box(g, w, .04, d, f, 0, 0, 0); box(g, w, .04, d, f, 0, h - .04, 0);
    box(g, .04, h, d, f, -w / 2 + .02); box(g, .04, h, d, f, w / 2 - .02);
    box(g, .03, h - .08, d * .6, f, 0, .04, 0);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(w - .06, h - .06), mat('sky', '#cfe3f2'));
    sky.position.set(0, h / 2, -d / 2 + .005); g.add(sky);
    box(g, w + .06, .02, .12, f, 0, -.02, .03); // sill
  },
  door(g, w, d, h, c) {
    const f = mat('matte', '#e6e3dd'), p = mat('wood', c.panel);
    box(g, .04, h, d, f, -w / 2 + .02); box(g, .04, h, d, f, w / 2 - .02); box(g, w, .04, d, f, 0, h - .04, 0);
    box(g, w - .08, h - .045, .035, p, 0, 0, 0, .004);
    box(g, .12, .018, .03, mat('metal', '#9a9a9a'), w / 2 - .14, 1.0, .03);
  },
  curtain(g, w, d, h, c) {
    const f = mat('linen', c.fabric);
    box(g, w + .1, .02, .02, mat('metal', '#bbb'), 0, h - .02, 0);
    const folds = Math.round(w / .08);
    for (let i = 0; i < folds; i++) {
      const x = -w / 2 + (i + .5) * w / folds;
      const o = cyl(g, .028, .03, h - .04, f, x, 0, (i % 2 ? .015 : -.015), 10);
      o.castShadow = true;
    }
  },
  custom(g, w, d, h, c) { box(g, w, h, d, mat('matte', c.body), 0, 0, 0, .008); },
  fridge(g, w, d, h, c) {
    const body = mat('gloss', c.body), dark = mat('matte', '#2a2b2e'), hdl = mat('metal', '#b9bcc0');
    box(g, w, h - .012, d - .012, body, 0, .012, -.006, .012);
    box(g, w - .02, .004, .004, dark, 0, h * .64, d / 2 - .01);               // 冷蔵室と冷凍室のすき間
    box(g, .016, .2, .02, hdl, w / 2 - .045, h * .64 + .06, d / 2);           // 取っ手（上）
    box(g, .016, .14, .02, hdl, w / 2 - .045, h * .64 - .2, d / 2);           // 取っ手（下）
    box(g, w - .04, .012, d - .05, dark, 0, 0, -.02);                          // 脚まわり
  },
  microwave(g, w, d, h, c) {
    const body = mat('gloss', c.body), dark = mat('screen', '#000'), ui = mat('matte', '#3a3b3f');
    box(g, w, h, d, body, 0, 0, 0, .008);
    box(g, w * .66, h * .72, .004, dark, -w * .13, h * .14, d / 2);            // 扉の窓
    box(g, w * .2, h * .6, .004, ui, w * .36, h * .2, d / 2);                  // 操作部
  },
  washer(g, w, d, h, c) {
    const body = mat('gloss', c.body), lid = mat('glass', '#9fb3c2'), ui = mat('matte', '#c9ccd1');
    box(g, w, h - .09, d, body, 0, 0, 0, .012);
    box(g, w, .09, .12, body, 0, h - .09, -d / 2 + .06, .01);                  // 奥の操作パネル
    box(g, w - .02, .01, .18, ui, 0, h - .04, -d / 2 + .06);
    box(g, w * .82, .012, d * .62, lid, 0, h - .09, .05, .006);               // ふた
  },
};

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- catalog entries ----------
// price: sample reference price (JPY). sleeps: guests this piece sleeps.
// surface: top height (mm) other small items can sit on. stack: may sit on a surface.
// flat: no collision (rugs). wall: mounts on a wall, elev = height above floor.
const WOOD = { 'オーク': '#c9a57a', 'ウォルナット': '#6e4c34', 'ホワイトアッシュ': '#e2d6c2', 'ブラック': '#2a2724' };
const FAB = { 'アイボリー': '#e9e2d4', 'グレージュ': '#b7aa98', 'チャコール': '#4a4a4c', 'セージ': '#8f9c84', 'テラコッタ': '#b86b4b', 'ネイビー': '#2f3e57' };
const LIN = { 'ホワイト': '#f3f1ec', 'ライトグレー': '#cfcdc8', 'ベージュ': '#d9c9ae', 'ブルーグレー': '#9aa8b3' };

export const CATEGORIES = ['ベッド・寝具', 'ソファ', 'テーブル・チェア', '収納', '家電', 'インテリア', '建具'];

export const CATALOG = [
  { type: 'bed-s', b: 'bed', cat: 'ベッド・寝具', name: 'シングルベッド', w: 980, d: 1960, h: 800, price: 39800, sleeps: 1, opts: { frame: WOOD, bedding: LIN } },
  { type: 'bed-sd', b: 'bed', cat: 'ベッド・寝具', name: 'セミダブルベッド', w: 1220, d: 1960, h: 800, price: 49800, sleeps: 1, opts: { frame: WOOD, bedding: LIN } },
  { type: 'bed-d', b: 'bed', cat: 'ベッド・寝具', name: 'ダブルベッド', w: 1420, d: 1960, h: 800, price: 59800, sleeps: 2, opts: { frame: WOOD, bedding: LIN } },
  { type: 'bunk', b: 'bunk', cat: 'ベッド・寝具', name: '二段ベッド', w: 1040, d: 2060, h: 1600, price: 54800, sleeps: 2, opts: { frame: WOOD, bedding: LIN } },
  { type: 'futon', b: 'futon', cat: 'ベッド・寝具', name: '敷布団セット', w: 1000, d: 2100, h: 110, price: 14800, sleeps: 1, flat: false, opts: { bedding: LIN } },
  { type: 'sofabed', b: 'sofabed', cat: 'ソファ', name: 'ソファベッド 3人掛け', w: 1900, d: 900, h: 800, price: 69800, sleeps: 1, opts: { fabric: FAB } },
  { type: 'sofa2', b: 'sofa', cat: 'ソファ', name: '2人掛けソファ', w: 1500, d: 820, h: 780, price: 49800, sleeps: 0, opts: { fabric: FAB } },
  { type: 'sofa3', b: 'sofa', cat: 'ソファ', name: '3人掛けソファ', w: 2000, d: 880, h: 800, price: 79800, sleeps: 0, opts: { fabric: FAB } },
  { type: 'lowtable', b: 'lowtable', cat: 'テーブル・チェア', name: 'ローテーブル', w: 900, d: 500, h: 380, price: 14800, sleeps: 0, surface: 380, opts: { top: WOOD } },
  { type: 'dining2', b: 'table', cat: 'テーブル・チェア', name: 'ダイニングテーブル 2人', w: 800, d: 750, h: 720, price: 19800, sleeps: 0, surface: 720, opts: { top: WOOD, leg: { '木脚': 'wood', 'スチール脚': 'metal' } } },
  { type: 'dining4', b: 'table', cat: 'テーブル・チェア', name: 'ダイニングテーブル 4人', w: 1350, d: 800, h: 720, price: 34800, sleeps: 0, surface: 720, opts: { top: WOOD, leg: { '木脚': 'wood', 'スチール脚': 'metal' } } },
  { type: 'chair', b: 'chair', cat: 'テーブル・チェア', name: 'ダイニングチェア', w: 440, d: 500, h: 800, price: 8900, sleeps: 0, opts: { frame: WOOD, seat: FAB } },
  { type: 'desk', b: 'desk', cat: 'テーブル・チェア', name: 'ワークデスク', w: 1000, d: 500, h: 720, price: 16800, sleeps: 0, surface: 720, opts: { top: WOOD } },
  { type: 'tvboard', b: 'tvboard', cat: '収納', name: 'テレビボード', w: 1500, d: 400, h: 400, price: 24800, sleeps: 0, surface: 400, opts: { body: WOOD } },
  { type: 'shelf', b: 'shelf', cat: '収納', name: 'オープンシェルフ', w: 800, d: 300, h: 1800, price: 12800, sleeps: 0, opts: { body: WOOD } },
  { type: 'wardrobe', b: 'wardrobe', cat: '収納', name: 'ワードローブ', w: 900, d: 580, h: 1800, price: 29800, sleeps: 0, opts: { body: { 'ホワイト': '#ecebe7', 'グレー': '#9c9a96', 'ブラック': '#2a2a2a' } } },
  { type: 'rack', b: 'rack', cat: '収納', name: 'ハンガーラック', w: 900, d: 450, h: 1600, price: 6980, sleeps: 0, opts: { metal: { 'ブラック': '#1f1f1f', 'ホワイト': '#e6e6e6', 'ゴールド': '#b89a5e' } } },
  { type: 'tv50', b: 'tv', cat: 'インテリア', name: 'テレビ 50型', w: 1120, d: 230, h: 710, price: 59800, sleeps: 0, stack: true, opts: {} },
  { type: 'fridge', b: 'fridge', cat: '家電', name: '冷蔵庫 2ドア 150L前後', w: 480, d: 590, h: 1290, price: 34800, sleeps: 0, opts: { body: { 'ホワイト': '#eeeeec', 'シルバー': '#b8bbbf', 'ブラック': '#242528' } } },
  { type: 'microwave', b: 'microwave', cat: '家電', name: '電子レンジ', w: 460, d: 340, h: 270, price: 14800, sleeps: 0, stack: true, opts: { body: { 'ホワイト': '#eeeeec', 'シルバー': '#b8bbbf', 'ブラック': '#242528' } } },
  { type: 'washer', b: 'washer', cat: '家電', name: '洗濯機 縦型 5kg', w: 570, d: 540, h: 890, price: 39800, sleeps: 0, opts: { body: { 'ホワイト': '#eeeeec', 'シルバー': '#b8bbbf', 'ブラック': '#242528' } } },
  { type: 'rug', b: 'rug', cat: 'インテリア', name: 'ラグ 200×140', w: 2000, d: 1400, h: 10, price: 12800, sleeps: 0, flat: true, opts: { pile: { 'オフホワイト': '#e7e1d6', 'グレージュ': '#b3a796', 'チャコール': '#4d4c4a', 'マスタード': '#c49a3d' } } },
  { type: 'plant', b: 'plant', cat: 'インテリア', name: '観葉植物 (大)', w: 450, d: 450, h: 1300, price: 9800, sleeps: 0, stack: true, opts: { pot: { 'ホワイト': '#ecebe7', 'テラコッタ': '#b7694a', 'ブラック': '#2b2b2b' } } },
  { type: 'lamp', b: 'lamp', cat: 'インテリア', name: 'フロアランプ', w: 380, d: 380, h: 1550, price: 11800, sleeps: 0, opts: { metal: { 'ブラック': '#1f1f1f', 'ブラス': '#b08d57' } } },
  { type: 'curtain', b: 'curtain', cat: '建具', name: 'カーテン 片開き', w: 1000, d: 60, h: 2000, price: 6980, sleeps: 0, wall: true, wallOff: 60, elev: 100, opts: { fabric: LIN } },
  { type: 'window', b: 'window', cat: '建具', name: '腰窓', w: 1650, d: 100, h: 1100, price: 0, sleeps: 0, wall: true, elev: 900, fixture: true, opts: {} },
  { type: 'window-l', b: 'window', cat: '建具', name: '掃き出し窓', w: 1650, d: 100, h: 2000, price: 0, sleeps: 0, wall: true, elev: 0, fixture: true, opts: {} },
  { type: 'door', b: 'door', cat: '建具', name: 'ドア', w: 800, d: 100, h: 2000, price: 0, sleeps: 0, wall: true, elev: 0, fixture: true, opts: { panel: WOOD } },
  { type: 'custom', b: 'custom', cat: '収納', name: 'カスタム家具 (寸法入力)', w: 600, d: 400, h: 700, price: 0, sleeps: 0, custom: true, opts: { body: { 'ホワイト': '#ecebe7', 'グレー': '#9c9a96', 'ナチュラル': '#cdb38f', 'ブラック': '#2a2a2a' } } },
];

export const byType = Object.fromEntries(CATALOG.map(c => [c.type, c]));

// Resolve option values for an item: item.opt holds chosen option labels.
export function resolveColors(def, opt = {}) {
  const out = {};
  for (const [k, choices] of Object.entries(def.opts || {})) {
    const label = opt[k] in choices ? opt[k] : Object.keys(choices)[0];
    out[k] = choices[label];
  }
  return out;
}

export function buildFurniture(def, item) {
  const g = new THREE.Group();
  const w = item.w / 1000, d = item.d / 1000, h = item.h / 1000;
  B[def.b](g, w, d, h, resolveColors(def, item.opt));
  return g;
}
