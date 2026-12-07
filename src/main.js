import { SUPPLIES, SUPPLY_CATS, supplyQty, supplyOn, suppliesTotal } from './supplies.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { N8AOPass } from 'n8ao';
import { CATALOG, CATEGORIES, byType, buildFurniture } from './catalog.js';
import { floorPlanks, plaster, metreUV } from './textures.js';

// ======================= constants & utils =======================
const $ = s => document.querySelector(s);
const D2R = Math.PI / 180;
const LS_KEY = 'minpaku-lab-v1';
const OPT_LABEL = { frame: 'フレーム', bedding: '寝具', fabric: '張地', top: '天板', leg: '脚', seat: '座面', body: '本体', pile: 'ラグ', pot: '鉢', metal: '金属', panel: 'ドア材' };
const FLOORS = { 'ナチュラルオーク': '#c79d6e', 'ライトオーク': '#e0c7a4', 'ウォルナット': '#7a5338', 'グレイッシュ': '#a8a198', 'ホワイト': '#e7e0d5' };
const WALLS = { 'ホワイト': '#f3f1ec', 'ライトグレー': '#dddbd7', 'グレージュ': '#d3c9ba', 'セージ': '#bcc5b0', 'ダスティブルー': '#b1bcc6', 'テラコッタ': '#cf9a7f' };
const ROOM_PRESETS = [['6畳', 2700, 3600], ['8畳', 3600, 3600], ['10畳', 3600, 4500], ['12畳', 3600, 5400], ['14畳 LDK', 4500, 5100], ['細長ワンルーム', 3000, 6000]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const yen = v => '¥' + Math.round(v || 0).toLocaleString('ja-JP');
const mm = v => Math.round(v).toLocaleString('ja-JP');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const normRot = r => { r = ((r % 360) + 360) % 360; return r > 180 ? r - 360 : r; };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutBack = t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
let uidN = 1;
const nid = () => 'i' + Date.now().toString(36) + (uidN++).toString(36);
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2200); }

// ======================= state =======================
let S, timeline = [];
const undoStack = [], redoStack = [];
let lastSnap = '', selId = null;
const assets = new Map(); // GLB assets by id
// Real products modelled from published dimensions and photos; shipped with the page.
const REAL = [{
  id: 'real-lycksele-ransta', file: 'models/ikea-lycksele-loevas-ransta-natural.gltf.json', real: true,
  name: 'IKEA LYCKSELE LÖVÅS 2人掛けソファベッド', cat: 'ソファ', unit: 1, w: 1420, d: 1000, h: 870, price: 42990, sleeps: 2,
  url: 'https://www.ikea.com/jp/ja/p/lycksele-loevas-2-seat-sofa-bed-ransta-natural-s59387009/',
  info: 'カバー：ランスタ ナチュラル（綿キャンバス）。ベッド時 幅1400×長さ1880mm。価格は2026年11月29日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-mydal', file: 'models/ikea-mydal-bunk-pine.gltf.json', real: true,
  name: 'IKEA MYDAL 2段ベッドフレーム パイン材', cat: 'ベッド・寝具', unit: 1, w: 2060, d: 970, h: 1570, price: 39990, sleeps: 2,
  url: 'https://www.ikea.com/jp/ja/p/mydal-bunk-bed-frame-pine-00368772/',
  info: '未塗装パイン無垢材。マットレス90×200cm（厚さ19cmまで）。マットレスは別売（表示用）。価格は2026年12月1日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-kallax', file: 'models/ikea-kallax-2x4-white.gltf.json', real: true,
  name: 'IKEA KALLAX シェルフユニット ホワイト 77×147', cat: '収納', unit: 1, w: 765, d: 390, h: 1465, price: 9990, sleeps: 0,
  url: 'https://www.ikea.com/jp/ja/p/kallax-shelving-unit-white-20351884/',
  info: '2×4マス、内寸33×33cm。縦置き・横置きどちらも可。価格は2026年12月1日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-lack', file: 'models/ikea-lack-coffee-white.gltf.json', real: true,
  name: 'IKEA LACK コーヒーテーブル ホワイト 90×55', cat: 'テーブル・チェア', unit: 1, w: 900, d: 550, h: 450, price: 3999, sleeps: 0,
  url: 'https://www.ikea.com/jp/en/p/lack-coffee-table-white-70449906/',
  info: '下段棚付き。天板の最大荷重20kg。価格は2026年12月1日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-mulig', file: 'models/ikea-mulig-rack-black.gltf.json', real: true,
  name: 'IKEA MULIG 衣類ラック ブラック 99×152', cat: '収納', unit: 1, w: 990, d: 460, h: 1520, price: 999, sleeps: 0,
  url: 'https://www.ikea.com/jp/en/p/mulig-clothes-rack-black-40561843',
  info: 'スチール（粉体塗装）。価格は2026年12月1日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-c57', file: 'models/nitori-c57-chair-beech-beige.gltf.json', real: true,
  name: 'ニトリ ダイニングチェア NコレクションC-57 NA/DR-BE', cat: 'テーブル・チェア', unit: 1, w: 469, d: 532, h: 802, price: 10000, sleeps: 0,
  url: 'https://www.nitori-net.jp/ec/product/4008355s',
  info: 'ビーチ無垢材＋ベージュ張地、座面高45.7cm。価格は商品一覧の表示（10,000〜12,500円）の下限を仮置き。購入前に商品ページで確認してください。',
}, {
  id: 'real-tarva', file: 'models/ikea-tarva-bed-pine.gltf.json', real: true,
  name: 'IKEA TARVA ダブルベッドフレーム パイン材／ルーローイ', cat: 'ベッド・寝具', unit: 1, w: 1480, d: 2090, h: 920, price: 26990, sleeps: 2,
  url: 'https://www.ikea.com/jp/ja/p/tarva-bed-frame-pine-luroey-s79198512/',
  info: '無塗装パイン無垢材と積層合板のすのこ。マットレス140×200cmは別売。価格は2026年12月4日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-vevelstad', file: 'models/ikea-vevelstad-bed-white.gltf.json', real: true,
  name: 'IKEA VEVELSTAD シングルベッドフレーム ホワイト', cat: 'ベッド・寝具', unit: 1, w: 960, d: 2070, h: 270, price: 9990, sleeps: 1,
  url: 'https://www.ikea.com/jp/ja/p/vevelstad-bed-frame-white-20518271/',
  info: '粉体塗装スチールと積層合板のすのこ。マットレス90×200cmは別売。価格は2026年12月4日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-iris-fridge', file: 'models/iris-prc-c092d-fridge-white.gltf.json', real: true,
  name: 'アイリスプラザ PRC-C092D-W 2ドア冷蔵庫 87L ホワイト', cat: '家電', unit: 1, w: 478, d: 508, h: 850, price: 18800, sleeps: 0,
  url: 'https://www.irisplaza.co.jp/index.php?KB=SHOSAI&SID=7289378&target=shohin',
  info: '耐熱トップ付き。設置時は放熱スペースを別途確保してください。価格は2026年12月4日時点のアイリスプラザ公式サイトの税込価格。',
}, {
  id: 'real-muji-microwave', file: 'models/muji-mj-ser18a-microwave-white.gltf.json', real: true,
  name: '無印良品 MJ-SER18A 電子レンジ 18L', cat: '家電', unit: 1, w: 470, d: 350, h: 285, price: 14900, sleeps: 0,
  url: 'https://www.muji.com/jp/ja/store/cmdty/detail/4550182114379',
  info: 'フラット庫内の単機能電子レンジ。放熱に必要な空間は取扱説明書を参照。価格は2026年12月4日時点の無印良品公式サイトの税込価格。',
}, {
  id: 'real-iris-washer', file: 'models/iris-itw-50b01-washer-white.gltf.json', real: true,
  name: 'アイリスオーヤマ OSH fit 5kg ITW-50B01-W ホワイト', cat: '家電', unit: 1, w: 500, d: 535, h: 845, price: 35800, sleeps: 0,
  url: 'https://www.irisohyama.co.jp/products/electrical-appliances/large-appliances/washing-machine/top-load-washers-design/vertical-washing-machine-5/',
  info: '鉄・PP樹脂。モデルはホースを除く本体。ホース込みは540×535×895mm。価格はコジマYahoo!店の掲載税込価格を参考に計上。',
}, {
  id: 'real-lisabo', file: 'models/ikea-lisabo-round-black.gltf.json', real: true,
  name: 'IKEA LISABO 円形ダイニングテーブル ブラック／アッシュ材突き板', cat: 'テーブル・チェア', unit: 1, w: 1050, d: 1050, h: 740, price: 24990, sleeps: 0,
  url: 'https://www.ikea.com/jp/ja/p/lisabo-table-black-ash-veneer-80416496/',
  info: '直径105cm。アッシュ材突き板の天板とバーチ無垢材の脚。価格は2026年12月4日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-gunde', file: 'models/ikea-gunde-folding-black.gltf.json', real: true,
  name: 'IKEA GUNDE 折りたたみチェア ブラック', cat: 'テーブル・チェア', unit: 1, w: 410, d: 450, h: 780, price: 2500, sleeps: 0,
  url: 'https://www.ikea.com/jp/ja/p/gunde-folding-chair-black-80217798/',
  info: '亜鉛メッキスチールとポリプロピレン。座面高45cm。展開時の寸法。価格は2026年12月4日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-hisense-tv', file: 'models/hisense-32a4r-tv-black.gltf.json', real: true,
  name: 'ハイセンス 32A4R 32V型液晶テレビ', cat: '家電', unit: 1, w: 725, d: 183, h: 472, price: 25980, sleeps: 0,
  url: 'https://www.hisense.co.jp/tv/a4r/d5.php',
  info: 'スタンド込みの寸法。メーカーはオープン価格。費用はソフマップの展示品掲載価格（税込・送料別）を参考に計上。',
}, {
  id: 'real-lack-tv', file: 'models/ikea-lack-tv-bench-white.gltf.json', real: true,
  name: 'IKEA LACK テレビ台 ホワイト 90×36', cat: '収納', unit: 1, w: 900, d: 360, h: 450, price: 2499, sleeps: 0,
  url: 'https://www.ikea.com/jp/ja/p/lack-tv-bench-white-10625525/',
  info: 'オープン棚付き。幅90cm、奥行36cm。価格は2026年12月4日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-nesna', file: 'models/ikea-nesna-bedside-bamboo.gltf.json', real: true,
  name: 'IKEA NESNA サイドテーブル 竹 36×35', cat: 'テーブル・チェア', unit: 1, w: 360, d: 350, h: 450, price: 2499, sleeps: 0,
  url: 'https://www.ikea.com/jp/ja/p/nesna-bedside-table-bamboo-20247128/',
  info: '竹のフレームと強化ガラスの天板。下段棚付き。価格は2026年12月4日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-nitori-sofa', file: 'models/nitori-n-pack4-sofa-green.gltf.json', real: true,
  name: 'ニトリ Nパック4 2人掛け布張りソファ グリーン', cat: 'ソファ', unit: 1, w: 1320, d: 780, h: 780, price: 29990, sleeps: 0,
  url: 'https://www.nitori-net.jp/ec/product/1140056s/',
  info: 'ポリエステル張地、座面高約38cm。ニトリネットの掲載価格。掲載データでは在庫切れ。',
}, {
  id: 'real-karmsund', file: 'models/ikea-karmsund-mirror-black.gltf.json', real: true,
  name: 'IKEA KARMSUND スタンドミラー ブラック', cat: 'インテリア', unit: 1, w: 400, d: 450, h: 1670, price: 9990, sleeps: 0,
  url: 'https://www.ikea.com/jp/ja/p/karmsund-standing-mirror-black-60294981/',
  info: 'スチールフレームとガラス。自立スタンドを開いた状態。価格は2026年12月4日時点のIKEA公式サイトの税込価格。',
}, {
  id: 'real-nitori-nnv001', file: 'models/nitori-nnv001-side-table-medium-brown.gltf.json', real: true,
  name: 'ニトリ NNV001 45 MBR サイドテーブル', cat: 'テーブル・チェア', unit: 1, w: 450, d: 330, h: 520, price: 9990, sleeps: 0,
  url: 'https://item.rakuten.co.jp/nitori/2110300108028s/',
  info: 'ミドルブラウンのオーク突板天板にブラックのスチール脚。価格は2026年12月5日時点のニトリ公式サイトの税込価格。',
}, {
  id: 'real-lowya-suratobi', file: 'models/lowya-suratobi-single-shabby-natural.gltf.json', real: true,
  name: 'LOWYA スラトビ 収納付きシングルベッド シャビーナチュラル', cat: 'ベッド・寝具', unit: 1, w: 1200, d: 2180, h: 788, price: 34990, sleeps: 1,
  url: 'https://item.rakuten.co.jp/low-ya/f41fh/',
  info: 'プリント紙化粧繊維板。スライド扉と2口コンセント付きの宮棚。マットレス97×195cm以内（別売）。価格は2026年12月5日時点のLOWYA公式サイトのフレーム単品の税込価格。',
}, {
  id: 'real-nitori-shine', file: 'models/nitori-shine-7550-folding-table-white.gltf.json', real: true,
  name: 'ニトリ シャイン 7550 折りたたみテーブル ホワイト', cat: 'テーブル・チェア', unit: 1, w: 750, d: 500, h: 315, price: 3990, sleeps: 0,
  url: 'https://item.rakuten.co.jp/nitori/8760844s/',
  info: 'MDF天板とスチール脚。展開時。税込価格はニトリYahoo!店の掲載値。',
}, {
  id: 'real-nitori-ryuku', file: 'models/nitori-ryuku-stool-dark-brown.gltf.json', real: true,
  name: 'ニトリ リューク 木製スツール ダークブラウン', cat: 'テーブル・チェア', unit: 1, w: 440, d: 440, h: 450, price: 4990, sleeps: 0,
  url: 'https://item.rakuten.co.jp/nitori/8700354s/',
  info: '積層合板の脚とポリエステル張地。税込価格はニトリYahoo!店の掲載値。',
}, {
  id: 'real-nitori-ncalabo', file: 'models/nitori-ncalabo-lc01-whitewash.gltf.json', real: true,
  name: 'ニトリ Nカラボ LC01 レギュラー3段 ホワイトウォッシュ', cat: '収納', unit: 1, w: 419, d: 298, h: 878, price: 2490, sleeps: 0,
  url: 'https://item.rakuten.co.jp/nitori/8842174-/',
  info: 'パーティクルボード製。レギュラー3段・ホワイトウォッシュ。税込価格はニトリYahoo!店の掲載値。',
}, {
  id: 'real-nitori-n-stain', file: 'models/nitori-n-stain-1880-hanger-brown.gltf.json', real: true,
  name: 'ニトリ N ステイン 1880 ハンガーラック ブラウン', cat: '収納', unit: 1, w: 796, d: 500, h: 1800, price: 17990, sleeps: 0,
  url: 'https://item.rakuten.co.jp/nitori/8800470/',
  info: 'スチールフレームとプリント紙化粧繊維板。税込価格はニトリYahoo!店の掲載値。',
}, {
  id: 'real-nitori-nnv-desk', file: 'models/nitori-nnv001-desk-medium-brown.gltf.json', real: true,
  name: 'ニトリ NNV001 100 MBR デスク', cat: 'テーブル・チェア', unit: 1, w: 1000, d: 450, h: 720, price: 19990, sleeps: 0,
  url: 'https://item.rakuten.co.jp/nitori/2110700089965s/',
  info: 'オーク突板の天板とスチール脚。税込価格はニトリネット掲載値。',
}, {
  id: 'real-lowya-ameli', file: 'models/lowya-ameli-desk-marble-white.gltf.json', real: true,
  name: 'LOWYA アメリ コンパクトデスク マーブルホワイト／ホワイト', cat: 'テーブル・チェア', unit: 1, w: 850, d: 450, h: 770, price: 16990, sleeps: 0,
  url: 'https://item.rakuten.co.jp/low-ya/vg-ameli/',
  info: '大理石柄のガラス天板。キーボード棚と引き出しは閉じた状態。税込価格はLOWYA公式の掲載値。',
}, {
  id: 'real-lowya-beglaita', file: 'models/lowya-beglaita-nightstand-shabby-natural.gltf.json', real: true,
  name: 'LOWYA ベグライタ サイドテーブル シャビーナチュラル', cat: 'テーブル・チェア', unit: 1, w: 350, d: 350, h: 400, price: 6650, sleeps: 0,
  url: 'https://item.rakuten.co.jp/low-ya/b2zjv/',
  info: '可動棚と2口コンセント、背面配線収納。税込価格は確認時のLOWYA公式セール価格。',
}, {
  id: 'real-lowya-quoming', file: 'models/lowya-quoming-shelf-white-gold.gltf.json', real: true,
  name: 'LOWYA クオミング オープンシェルフ 3段 ホワイト×ゴールド', cat: '収納', unit: 1, w: 900, d: 320, h: 900, price: 10990, sleeps: 0,
  url: 'https://item.rakuten.co.jp/low-ya/hz69c/',
  info: 'ゴールド色のフレームに3枚の白い棚板。税込価格はLOWYA公式の掲載値。公式サイトは販売開始のお知らせ受付中。',
}, {
  id: 'real-lowya-domis', file: 'models/lowya-domis-desk-100-shabby-natural.gltf.json', real: true,
  name: 'LOWYA ドミス ワークデスク 幅100 シャビーナチュラル', cat: 'テーブル・チェア', unit: 1, w: 1000, d: 700, h: 700, price: 13990, sleeps: 0,
  url: 'https://item.rakuten.co.jp/low-ya/f802-g1024-100/',
  info: '幅100cmのデスク単品。背面に電源タップ収納と配線スリット。税込価格はLOWYA公式の掲載値。',
}, {
  id: 'real-lowya-branch', file: 'models/lowya-branch-living-table-light-brown.gltf.json', real: true,
  name: 'LOWYA ブランチ リビングテーブル ライトブラウン／ライトグレー', cat: 'テーブル・チェア', unit: 1, w: 1000, d: 450, h: 380, price: 14900, sleeps: 0,
  url: 'https://item.rakuten.co.jp/low-ya/vg-newbranch/',
  info: '天然木脚と引き出し2杯。引き出しを閉じた状態。税込価格はLOWYA公式の掲載値。',
}];
const realItem = (id, extra) => { const r = REAL.find(x => x.id === id); return { id: nid(), type: 'glb', asset: r.id, unit: 1, cat: r.cat, name: r.name, w: r.w, d: r.d, h: r.h, x: 0, z: 0, rot: 0, elev: 0, price: r.price, sleeps: r.sleeps, opt: {}, url: r.url, info: r.info, ...extra }; };

function getDef(it) {
  if (it.type === 'glb') return { b: 'glb', glb: true, cat: it.cat || 'インポート', name: it.name, opts: {}, stack: false };
  return byType[it.type] || byType.custom;
}
function newItem(type, extra = {}) {
  const d = byType[type];
  return { id: nid(), type, name: d.name, w: d.w, d: d.d, h: d.h, x: 0, z: 0, rot: 0, elev: d.elev || 0, price: d.price, sleeps: d.sleeps, opt: {}, url: '', ...extra };
}
const getItem = id => S.items.find(i => i.id === id);
const snapshot = () => JSON.stringify({ room: S.room, items: S.items });

function sampleProject() {
  const room = { w: 3600, d: 4500, h: 2400, floor: FLOORS['ナチュラルオーク'], wall: WALLS['ホワイト'] };
  const P = [
    ['window', { x: 1800, z: 30, elev: 900 }],
    ['door', { x: 3020, z: 4470, rot: 180 }],
    ['real-mydal', { x: 495, z: 1130, rot: 90 }],
    ['real-lycksele-ransta', { x: 3100, z: 2350, rot: -90 }],
    ['rug', { x: 2120, z: 2450, rot: 90, opt: { pile: 'オフホワイト' } }],
    ['real-lack', { x: 2050, z: 2350, rot: 90 }],
    ['tvboard', { x: 200, z: 2960, rot: 90, opt: { body: 'オーク' } }],
    ['tv50', { x: 215, z: 2960, rot: 90, elev: 400 }],
    ['curtain', { x: 640, z: 110, w: 700, h: 2100, opt: { fabric: 'ベージュ' } }],
    ['curtain', { x: 2960, z: 110, w: 700, h: 2100, opt: { fabric: 'ベージュ' } }],
    ['plant', { x: 3290, z: 420, opt: { pot: 'テラコッタ' } }],
    ['lamp', { x: 3360, z: 1120 }],
    ['real-mulig', { x: 1020, z: 4260, rot: 180 }],
    ['real-kallax', { x: 210, z: 4100, rot: 90 }],
  ];
  const items = P.map(([t, e]) => t.startsWith('real-') ? realItem(t, e) : newItem(t, e));
  const tl = items.map((_, k) => ({ room, items: items.slice(0, k + 1) }));
  return { state: { name: 'サンプル：1K 10畳・4人泊', room, items }, timeline: JSON.parse(JSON.stringify(tl)) };
}
function emptyProject() {
  return { state: { name: '新しい部屋', room: { w: 3600, d: 4500, h: 2400, floor: FLOORS['ナチュラルオーク'], wall: WALLS['ホワイト'] }, items: [] }, timeline: [] };
}
function loadProject(p) {
  S = p.state; timeline = p.timeline || [];
  S.items.forEach(i => { i.opt ||= {}; i.elev ||= 0; });
  S.supplies ||= {};
  undoStack.length = redoStack.length = 0;
  lastSnap = snapshot(); selId = null;
  $('#projName').value = S.name || '';
}
function restore() {
  try { const raw = localStorage.getItem(LS_KEY); if (raw) { const p = JSON.parse(raw); if (p?.state?.room) return loadProject(p); } } catch (e) { }
  loadProject(sampleProject());
}
let saveT;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem(LS_KEY, JSON.stringify({ v: 1, state: S, timeline })); } catch (e) { } }, 300);
}
function commit() {
  const snap = snapshot();
  if (snap === lastSnap) return;
  undoStack.push(lastSnap); if (undoStack.length > 200) undoStack.shift();
  redoStack.length = 0;
  lastSnap = snap;
  timeline.push(JSON.parse(snap)); if (timeline.length > 400) timeline.splice(0, 1);
  changed();
}
function applySnap(snap) {
  const o = JSON.parse(snap); S.room = o.room; S.items = o.items;
  if (!getItem(selId)) selId = null;
  timeline.push(o); if (timeline.length > 400) timeline.splice(0, 1);
  changed();
}
function undo() { if (!undoStack.length) return; redoStack.push(lastSnap); lastSnap = undoStack.pop(); applySnap(lastSnap); }
function redo() { if (!redoStack.length) return; undoStack.push(lastSnap); lastSnap = redoStack.pop(); applySnap(lastSnap); }
function changed() {
  buildRoomIfNeeded(); syncScene(); analyze(); renderInspector(); save();
  $('#bUndo').disabled = !undoStack.length; $('#bRedo').disabled = !redoStack.length;
}

// ======================= renderer & scene =======================
const frame = $('#frame');
(() => {
  let ok = false;
  try { const c = document.createElement('canvas'); ok = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) {}
  if (ok) return;
  const st = document.getElementById('stage');
  const d = document.createElement('div');
  d.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;padding:24px;z-index:50;background:var(--bg)';
  d.innerHTML = '<div style="max-width:420px;background:var(--sheet);border-radius:16px;padding:22px 24px;line-height:1.7;box-shadow:0 10px 30px rgba(0,0,0,.12)"><b style="font-size:16px">このブラウザでは3D表示を使えません</b><p style="margin:8px 0 0;font-size:13px">民泊レイアウトラボは WebGL という3D表示の機能を使います。Chrome・Safari・Edge の最新版で開くか、ブラウザの設定で「ハードウェアアクセラレーション」をオンにしてから、もう一度開いてください。</p></div>';
  st.appendChild(d);
  throw new Error('WebGL unavailable');
})();
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
frame.prepend(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
const overlay = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
function syncBg() {
  const c = getComputedStyle(document.body).backgroundColor;
  try { scene.background = new THREE.Color().setStyle(c); } catch (e) { scene.background = new THREE.Color('#e9e7e2'); }
}
syncBg();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', syncBg);
new MutationObserver(syncBg).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

const hemi = new THREE.HemisphereLight('#ffffff', '#d9d0c4', 0.35); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3e2', 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.025; sun.shadow.radius = 5;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#eef2ff', 0.45); scene.add(fill, fill.target);

const persp = new THREE.PerspectiveCamera(40, 1, 0.02, 120);
persp.userData.focal = 35;
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
ortho.up.set(0, 0, -1);
let cam = persp, view = 'persp';

// app-level pointer handling is registered before controls so it can claim drags first
canvas.addEventListener('pointerdown', onDown);
const ctlP = new OrbitControls(persp, canvas);
ctlP.enableDamping = true; ctlP.dampingFactor = .09; ctlP.maxPolarAngle = Math.PI * .495; ctlP.minDistance = .4; ctlP.maxDistance = 30;
const ctlO = new OrbitControls(ortho, canvas);
ctlO.enableRotate = false; ctlO.screenSpacePanning = true; ctlO.enabled = false; ctlO.enableDamping = true;
ctlO.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
ctlO.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
const ctl = () => view === 'persp' ? ctlP : ctlO;

const composer = new EffectComposer(renderer);
const aoPass = new N8AOPass(scene, persp, 2, 2);
aoPass.configuration.aoRadius = 0.32;
aoPass.configuration.distanceFalloff = 1.0;
aoPass.configuration.intensity = 2.4;
aoPass.configuration.color = new THREE.Color('#1c1612');
aoPass.configuration.gammaCorrection = false;
aoPass.setQualityMode('Medium');
composer.addPass(aoPass);
composer.addPass(new OutputPass());
const smaa = new SMAAPass(); composer.addPass(smaa);
let useAO = true;

function updateFov() {
  const f = persp.userData.focal;
  persp.fov = 2 * Math.atan((persp.aspect >= 1 ? 12 : 18) / f) / D2R;
  persp.updateProjectionMatrix();
}
let viewW = 2, viewH = 2;
function resize() {
  const st = $('#stage').getBoundingClientRect();
  let w = st.width, h = st.height, l = 0, t = 0;
  const a = document.body.classList.contains('photo') ? +$('#pAspect').value : 0;
  if (a > 0) {
    const top = ($('#photoBar').offsetHeight || 60) + 22, avH = st.height - top - 12;
    w = Math.min(st.width - 24, avH * a); h = w / a;
    l = (st.width - w) / 2; t = top + (avH - h) / 2;
  }
  Object.assign(frame.style, { left: l + 'px', top: t + 'px', right: 'auto', bottom: 'auto', width: w + 'px', height: h + 'px' });
  viewW = Math.max(2, Math.floor(w)); viewH = Math.max(2, Math.floor(h));
  renderer.setSize(viewW, viewH);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(viewW, viewH);
  persp.aspect = viewW / viewH; updateFov();
  fitOrtho(false);
}
new ResizeObserver(resize).observe($('#stage'));

// ======================= room =======================
const roomGroup = new THREE.Group(); scene.add(roomGroup);
const itemsGroup = new THREE.Group(); scene.add(itemsGroup);
let walls = {}, roomKey = '', planGrid = null;
function disposeTree(o) { o.traverse(c => { if (c.geometry && !c.userData.shared) c.geometry.dispose(); }); }
function buildRoomIfNeeded() {
  const k = JSON.stringify(S.room);
  if (k === roomKey) return;
  roomKey = k; buildRoom();
}
function buildRoom() {
  disposeTree(roomGroup); roomGroup.clear(); walls = {};
  const W = S.room.w / 1000, D = S.room.d / 1000, H = S.room.h / 1000, t = 0.12;
  const ft = floorPlanks();
  const floorMat = new THREE.MeshStandardMaterial({ color: S.room.floor, map: ft.map, normalMap: ft.normalMap, normalScale: new THREE.Vector2(.5, .5), roughnessMap: ft.roughnessMap, roughness: 1 });
  const fg = metreUV(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(W / 2, 0, D / 2));
  const floor = new THREE.Mesh(fg, floorMat); floor.receiveShadow = true; roomGroup.add(floor);
  const pt = plaster();
  const wallMat = new THREE.MeshStandardMaterial({ color: S.room.wall, map: pt.map, normalMap: pt.normalMap, normalScale: new THREE.Vector2(.35, .35), roughness: .92 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#2b2c30', roughness: .8 });
  const baseMat = new THREE.MeshStandardMaterial({ color: '#f7f6f3', roughness: .5 });
  const defs = {
    back: { size: [W + 2 * t, t], pos: [W / 2, -t / 2], inner: [0, .004 + .004] },
    front: { size: [W + 2 * t, t], pos: [W / 2, D + t / 2], inner: [0, -.008] },
    left: { size: [t, D], pos: [-t / 2, D / 2], inner: [.008, 0] },
    right: { size: [t, D], pos: [W + t / 2, D / 2], inner: [-.008, 0] },
  };
  for (const [name, d] of Object.entries(defs)) {
    const full = new THREE.Group(), stub = new THREE.Group();
    const [sx, sz] = d.size, [px, pz] = d.pos;
    const mk = (h, grp) => {
      const g = metreUV(new THREE.BoxGeometry(sx, h, sz));
      const m = new THREE.Mesh(g, wallMat); m.position.set(px, h / 2, pz); m.receiveShadow = true; grp.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(sx, .006, sz), capMat); cap.position.set(px, h + .003, pz); grp.add(cap);
    };
    mk(H, full); mk(.12, stub);
    // baseboard on the inner face
    const inX = name === 'left' ? 0 : name === 'right' ? W : null, inZ = name === 'back' ? 0 : name === 'front' ? D : null;
    const bb = new THREE.Mesh(new THREE.BoxGeometry(inX === null ? W : .01, .06, inZ === null ? D : .01), baseMat);
    bb.position.set(inX === null ? W / 2 : inX + (name === 'left' ? .005 : -.005), .03, inZ === null ? D / 2 : inZ + (name === 'back' ? .005 : -.005));
    bb.receiveShadow = true; full.add(bb);
    stub.visible = false;
    roomGroup.add(full, stub);
    walls[name] = { full, stub };
  }
  // 500 mm grid for the plan view
  const pts = [];
  for (let x = .5; x < W - 1e-6; x += .5) pts.push(x, .002, 0, x, .002, D);
  for (let z = .5; z < D - 1e-6; z += .5) pts.push(0, .002, z, W, .002, z);
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  planGrid = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: '#1d2440', transparent: true, opacity: .16 }));
  planGrid.visible = view === 'plan'; roomGroup.add(planGrid);
  // lights follow the room
  const cx = W / 2, cz = D / 2, R = Math.max(W, D) / 2 + 1;
  sun.position.set(cx - 2.2, 5.5, cz - 4); sun.target.position.set(cx, 0, cz);
  Object.assign(sun.shadow.camera, { left: -R * 1.4, right: R * 1.4, top: R * 1.4, bottom: -R * 1.4, near: .5, far: 20 });
  sun.shadow.camera.updateProjectionMatrix();
  fill.position.set(cx + 3, 4, cz + 5); fill.target.position.set(cx, 0, cz);
  fitOrtho(true);
}
function fitOrtho(resetPos) {
  if (!S) return;
  const W = S.room.w / 1000, D = S.room.d / 1000, a = viewW / viewH;
  const half = Math.max(D / 2 + .7, (W / 2 + .7) / a);
  Object.assign(ortho, { left: -half * a, right: half * a, top: half, bottom: -half });
  ortho.updateProjectionMatrix();
  if (resetPos) { ortho.position.set(W / 2, 30, D / 2); ctlO.target.set(W / 2, 0, D / 2); ortho.zoom = 1; ortho.updateProjectionMatrix(); }
}

// ======================= items in the scene =======================
const roots = new Map();
const selLine = new THREE.LineBasicMaterial({ color: '#2747ff', depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
const warnLine = new THREE.LineBasicMaterial({ color: '#f2482b', depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
const swingMat = new THREE.MeshBasicMaterial({ color: '#2747ff', transparent: true, opacity: .08, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const swingLine = new THREE.LineBasicMaterial({ color: '#2747ff', transparent: true, opacity: .55, toneMapped: false });

const sigOf = it => [it.type, it.w, it.d, it.h, JSON.stringify(it.opt || {}), it.asset || '', it.unit || '', assets.has(it.asset)].join('|');
function buildModel(it) {
  const def = getDef(it);
  if (!def.glb) return buildFurniture(def, it);
  const g = new THREE.Group();
  const a = assets.get(it.asset);
  if (!a) { // asset missing: dimensioned placeholder
    const m = new THREE.Mesh(new THREE.BoxGeometry(it.w / 1000, it.h / 1000, it.d / 1000), new THREE.MeshStandardMaterial({ color: '#c9c6c0', transparent: true, opacity: .6 }));
    m.position.y = it.h / 2000; g.add(m); return g;
  }
  const inner = a.scene.clone(true);
  inner.traverse(c => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; c.geometry.userData.shared = true; } });
  const sx = it.w / 1000 / a.size.x, sy = it.h / 1000 / a.size.y, sz = it.d / 1000 / a.size.z;
  inner.scale.set(sx, sy, sz);
  inner.position.set(-a.center.x * sx, -a.min.y * sy, -a.center.z * sz);
  g.add(inner); g.userData.glb = true;
  return g;
}
function makeRoot(it) {
  const def = getDef(it);
  const root = new THREE.Group(); root.userData.id = it.id;
  const model = buildModel(it); root.add(model); root.userData.model = model;
  const w = it.w / 1000, d = it.d / 1000, h = it.h / 1000;
  const ol = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + .01, h + .01, d + .01)), selLine);
  ol.position.y = h / 2; ol.visible = false; ol.renderOrder = 10; root.add(ol); root.userData.outline = ol;
  if (def.b === 'door') {
    const r = w - .08, hx = -w / 2 + .04, hz = d / 2;
    const sec = new THREE.Mesh(new THREE.CircleGeometry(r, 32, 0, Math.PI / 2), swingMat);
    sec.rotation.x = Math.PI / 2; sec.position.set(hx, .004, hz); root.add(sec);
    const arc = []; for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI / 2; arc.push(new THREE.Vector3(hx + Math.cos(a) * r, .005, hz + Math.sin(a) * r)); }
    arc.push(new THREE.Vector3(hx, .005, hz));
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(arc), swingLine));
  }
  return root;
}
function removeRoot(id) {
  const r = roots.get(id); if (!r) return;
  itemsGroup.remove(r); disposeTree(r); roots.delete(id);
}
function wallSideOf(it) { const r = normRot(it.rot); return Math.abs(r) < 1 ? 'back' : Math.abs(Math.abs(r) - 180) < 1 ? 'front' : r > 0 ? 'left' : 'right'; }
function syncScene(items = S.items, anim = null) {
  const seen = new Set();
  for (const it of items) {
    seen.add(it.id);
    let r = roots.get(it.id);
    const sg = sigOf(it);
    if (r && r.userData.sig !== sg) { removeRoot(it.id); r = null; }
    if (!r) { r = makeRoot(it); r.userData.sig = sg; itemsGroup.add(r); roots.set(it.id, r); }
    const a = anim?.get(it.id);
    r.position.set(it.x / 1000, (it.elev || 0) / 1000 + (a?.y || 0), it.z / 1000);
    r.rotation.y = it.rot * D2R;
    const s = a ? a.s : 1;
    r.scale.setScalar(Math.max(s, 1e-4));
    r.userData.baseVis = s > .001;
    r.userData.wallSide = getDef(it).wall ? wallSideOf(it) : null;
  }
  for (const id of [...roots.keys()]) if (!seen.has(id)) removeRoot(id);
  updateOutlines();
}

// ======================= geometry & analysis (mm) =======================
function rectPoly(cx, cz, hw, hd, rot, ox = 0, oz = 0) {
  const a = rot * D2R, c = Math.cos(a), s = Math.sin(a);
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => { lx += ox; lz += oz; return [cx + lx * c + lz * s, cz - lx * s + lz * c]; });
}
const polyOf = it => rectPoly(it.x, it.z, it.w / 2, it.d / 2, it.rot);
function aabb(p) { const xs = p.map(q => q[0]), zs = p.map(q => q[1]); return { minx: Math.min(...xs), maxx: Math.max(...xs), minz: Math.min(...zs), maxz: Math.max(...zs) }; }
function overlap(A, B, tol = 2) {
  for (const P of [A, B]) for (let i = 0; i < 4; i++) {
    const [x1, z1] = P[i], [x2, z2] = P[(i + 1) % 4];
    const nx = z2 - z1, nz = x1 - x2, l = Math.hypot(nx, nz);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, z] of A) { const v = (x * nx + z * nz) / l; a0 = Math.min(a0, v); a1 = Math.max(a1, v); }
    for (const [x, z] of B) { const v = (x * nx + z * nz) / l; b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
    if (a1 <= b0 + tol || b1 <= a0 + tol) return false;
  }
  return true;
}
const topOf = it => (it.elev || 0) + (getDef(it).surface ?? it.h);
const isSolid = it => { const d = getDef(it); return !d.flat && !d.wall; };
function pointInPoly([px, pz], P) { let ins = false; for (let i = 0, j = 3; i < 4; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > pz) !== (zj > pz) && px < (xj - xi) * (pz - zi) / (zj - zi) + xi) ins = !ins; } return ins; }

let warnings = new Map();
function analyze(items = S.items) {
  const W = S.room.w, D = S.room.d, out = new Map();
  const add = (id, m) => { if (!out.has(id)) out.set(id, []); const a = out.get(id); if (!a.includes(m)) a.push(m); };
  const solid = items.filter(isSolid);
  for (const it of items) {
    if (getDef(it).wall) continue;
    if (polyOf(it).some(([x, z]) => x < -1 || z < -1 || x > W + 1 || z > D + 1)) add(it.id, '部屋からはみ出しています');
  }
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
    const a = solid[i], b = solid[j];
    if (a.elev >= topOf(b) - 5 || b.elev >= topOf(a) - 5) continue;
    if (overlap(polyOf(a), polyOf(b))) { add(a.id, `${b.name}と重なっています`); add(b.id, `${a.name}と重なっています`); }
  }
  for (const door of items.filter(i => getDef(i).b === 'door')) {
    const r = door.w - 80;
    const swing = rectPoly(door.x, door.z, door.w / 2, r / 2, door.rot, 0, door.d / 2 + r / 2);
    for (const it of solid) if (it.elev < door.h && overlap(swing, polyOf(it))) { add(it.id, 'ドアの開閉スペースに干渉'); add(door.id, `${it.name}が開閉スペースに干渉`); }
  }
  warnings = out;
  updateOutlines();
  renderHUDTargets(items);
  return out;
}
function summary(items) {
  let total = 0, sleeps = 0, count = 0, occ = 0;
  for (const it of items) {
    const d = getDef(it); if (d.fixture) continue;
    count++; total += +it.price || 0; sleeps += +it.sleeps || 0;
    if (!d.flat && !d.wall && (it.elev || 0) < 50) occ += it.w * it.d;
  }
  return { total, sleeps, count, occ: occ / (S.room.w * S.room.d) * 100 };
}

// ======================= HUD (animated counters) =======================
const hud = { total: [0, 0], sleeps: [0, 0], count: [0, 0], occ: [0, 0] };
function guestsOf(sm) { return Math.max(1, sm.sleeps); }
function renderHUDTargets(items) {
  const s = summary(items);
  if (s.count > 0) s.total += suppliesTotal(S.supplies, guestsOf(s)).total;
  for (const k in hud) hud[k][1] = s[k];
  const n = rp || ba.t > 0 ? 0 : warnings.size;
  const chip = $('#warnChip');
  chip.classList.toggle('show', n > 0);
  chip.textContent = `干渉 ${n}件`;
}
function hudStep(dt) {
  const k = 1 - Math.exp(-dt * 9);
  for (const key in hud) { const v = hud[key]; v[0] += (v[1] - v[0]) * k; if (Math.abs(v[1] - v[0]) < .01) v[0] = v[1]; }
  $('#hTotal').textContent = yen(hud.total[0]);
  $('#hSleeps').innerHTML = Math.round(hud.sleeps[0]) + '<small>人</small>';
  $('#hCount').innerHTML = Math.round(hud.count[0]) + '<small>点</small>';
  $('#hOcc').innerHTML = Math.round(hud.occ[0]) + '<small>%</small>';
}

// ======================= selection & outlines =======================
function select(id) {
  selId = id; updateOutlines(); renderInspector();
  if (id && innerWidth <= 900) { document.body.classList.add('showInsp'); document.body.classList.remove('showLib'); }
}
function updateOutlines() {
  for (const [id, r] of roots) {
    const ol = r.userData.outline, bad = warnings.has(id) && !rp && !ba.t;
    ol.visible = (id === selId || bad) && !document.body.classList.contains('photo');
    ol.material = bad ? warnLine : selLine;
    ol.material.opacity = id === selId ? 1 : .7;
  }
}

// ======================= placement =======================
const SNAP_WALL = 60, SNAP_EDGE = 30;
function wallPlace(it, x, z, side) {
  const def = getDef(it), W = S.room.w, D = S.room.d;
  side ||= [['back', z], ['front', D - z], ['left', x], ['right', W - x]].sort((a, b) => a[1] - b[1])[0][0];
  const off = (def.wallOff ?? -20) + it.d / 2, hw = it.w / 2;
  const r10 = v => Math.round(v / 10) * 10;
  if (side === 'back') { it.rot = 0; it.z = off; it.x = clamp(r10(x), hw, W - hw); }
  if (side === 'front') { it.rot = 180; it.z = D - off; it.x = clamp(r10(x), hw, W - hw); }
  if (side === 'left') { it.rot = 90; it.x = off; it.z = clamp(r10(z), hw, D - hw); }
  if (side === 'right') { it.rot = -90; it.x = W - off; it.z = clamp(r10(z), hw, D - hw); }
}
function surfaceUnder(it) {
  let e = 0;
  for (const o of S.items) {
    if (o.id === it.id) continue; const d = getDef(o);
    if (d.surface && pointInPoly([it.x, it.z], polyOf(o))) e = Math.max(e, (o.elev || 0) + d.surface);
  }
  return e;
}
function moveItemTo(it, x, z, snap = true) {
  const def = getDef(it);
  if (def.wall) return wallPlace(it, x, z);
  const W = S.room.w, D = S.room.d;
  if (snap) {
    x = Math.round(x / 10) * 10; z = Math.round(z / 10) * 10;
    const b = aabb(rectPoly(0, 0, it.w / 2, it.d / 2, it.rot)), ex = b.maxx, ez = b.maxz;
    let sx = false, sz = false;
    if (Math.abs(x - ex) < SNAP_WALL) { x = ex; sx = true; } else if (Math.abs(W - x - ex) < SNAP_WALL) { x = W - ex; sx = true; }
    if (Math.abs(z - ez) < SNAP_WALL) { z = ez; sz = true; } else if (Math.abs(D - z - ez) < SNAP_WALL) { z = D - ez; sz = true; }
    if (isSolid(it)) for (const o of S.items) { // butt up against neighbours
      if (o.id === it.id || !isSolid(o)) continue;
      const ob = aabb(polyOf(o));
      const zOver = z + ez > ob.minz && z - ez < ob.maxz, xOver = x + ex > ob.minx && x - ex < ob.maxx;
      if (!sx && zOver) { if (Math.abs(x - ex - ob.maxx) < SNAP_EDGE) { x = ob.maxx + ex; sx = true; } else if (Math.abs(x + ex - ob.minx) < SNAP_EDGE) { x = ob.minx - ex; sx = true; } }
      if (!sz && xOver) { if (Math.abs(z - ez - ob.maxz) < SNAP_EDGE) { z = ob.maxz + ez; sz = true; } else if (Math.abs(z + ez - ob.minz) < SNAP_EDGE) { z = ob.minz - ez; sz = true; } }
    }
  }
  it.x = x; it.z = z;
  if (def.stack) it.elev = surfaceUnder(it);
}
function findFree(it) {
  const W = S.room.w, D = S.room.d, cands = [];
  for (let x = 0; x <= W; x += 100) for (let z = 0; z <= D; z += 100) cands.push([x, z, Math.hypot(x - W / 2, z - D / 2)]);
  cands.sort((a, b) => a[2] - b[2]);
  const solid = S.items.filter(o => o.id !== it.id && isSolid(o));
  for (const [x, z] of cands) {
    it.x = x; it.z = z;
    const p = polyOf(it);
    if (p.some(([px, pz]) => px < 0 || pz < 0 || px > W || pz > D)) continue;
    if (!isSolid(it) || !solid.some(o => overlap(p, polyOf(o)))) return;
  }
  it.x = W / 2; it.z = D / 2;
}
function addItem(type, at, extra) {
  if (rp) closeReplay();
  if (ba.t > 0) setBA(false, true);
  const it = type === 'glb' ? extra : newItem(type, extra);
  if (getDef(it).wall) wallPlace(it, at ? at.x : S.room.w / 2, at ? at.z : 0);
  else if (at) moveItemTo(it, at.x, at.z); else findFree(it);
  if (getDef(it).stack && !at) it.elev = surfaceUnder(it);
  S.items.push(it); selId = it.id; commit(); select(it.id);
  return it;
}
function rotateSel(delta) {
  const it = getItem(selId); if (!it || getDef(it).wall) return;
  it.rot = normRot(Math.round((it.rot + delta) * 100) / 100);
  moveItemTo(it, it.x, it.z, false); commit();
}
function duplicateSel() {
  const it = getItem(selId); if (!it) return;
  const c = JSON.parse(JSON.stringify(it)); c.id = nid();
  if (getDef(c).wall) wallPlace(c, c.x + 300, c.z + 300, wallSideOf(c)); else moveItemTo(c, c.x + 200, c.z + 200, false);
  S.items.push(c); commit(); select(c.id);
}
function deleteSel() {
  if (!selId) return;
  S.items = S.items.filter(i => i.id !== selId); selId = null; commit();
}

// ======================= pointer interaction =======================
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let drag = null, down = null;
const editable = () => !rp && !ba.t && !document.body.classList.contains('photo');
function setRay(e) { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam); }
function floorPoint(e) { setRay(e); const p = new THREE.Vector3(); return ray.ray.intersectPlane(floorPlane, p) ? p : null; }
function pick(e) {
  setRay(e);
  const objs = []; for (const r of roots.values()) if (r.visible) objs.push(r.userData.model);
  const hit = ray.intersectObjects(objs, true)[0];
  let o = hit?.object; while (o && !o.userData.id) o = o.parent;
  return o?.userData.id || null;
}
function onDown(e) {
  if (!editable() || e.button !== 0) return;
  down = { x: e.clientX, y: e.clientY };
  const id = pick(e);
  if (!id) return;
  select(id);
  const it = getItem(id), p = floorPoint(e);
  drag = { id, off: p ? [it.x - p.x * 1000, it.z - p.z * 1000] : [0, 0], moved: false, pid: e.pointerId };
  ctlP.enabled = ctlO.enabled = false;
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = 'grabbing';
}
canvas.addEventListener('pointermove', e => {
  if (drag) {
    const it = getItem(drag.id), p = floorPoint(e); if (!it || !p) return;
    if (!drag.moved && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 3) return;
    const wall = getDef(it).wall;
    moveItemTo(it, p.x * 1000 + (wall ? 0 : drag.off[0]), p.z * 1000 + (wall ? 0 : drag.off[1]), !e.altKey);
    drag.moved = true; syncScene(); analyze(); updateInspectorLive();
  } else if (editable() && e.pointerType === 'mouse' && !e.buttons) {
    canvas.style.cursor = pick(e) ? 'grab' : '';
  }
});
function endDrag(e) {
  if (drag) {
    const moved = drag.moved; drag = null;
    ctl().enabled = true; ctlO.enabled = view === 'plan'; ctlP.enabled = view === 'persp';
    canvas.style.cursor = 'grab';
    if (moved) commit();
  } else if (down && e && editable() && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) select(null);
  down = null;
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('dragover', e => e.preventDefault());
canvas.addEventListener('drop', e => {
  e.preventDefault();
  const key = e.dataTransfer.getData('text/plain'); const p = floorPoint(e);
  if (!key || !p) return;
  const at = { x: p.x * 1000, z: p.z * 1000 };
  if (key.startsWith('glb:')) addGlbItem(key.slice(4), at); else if (byType[key]) addItem(key, at);
});

addEventListener('keydown', e => {
  if (e.target.closest?.('input,textarea,select') || document.querySelector('dialog[open]')) return;
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (e.key === 'Escape') { if (rp) closeReplay(); else if (document.body.classList.contains('photo')) exitPhoto(); else select(null); return; }
  if (!editable()) return;
  const it = getItem(selId); if (!it) return;
  if (mod && k === 'd') { e.preventDefault(); duplicateSel(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel(); return; }
  if (k === 'r') rotateSel(e.shiftKey ? -90 : 90);
  if (k === 'q') rotateSel(15);
  if (k === 'e') rotateSel(-15);
  const step = e.shiftKey ? 100 : 10;
  const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (mv) {
    e.preventDefault();
    if (getDef(it).wall) wallPlace(it, it.x + mv[0], it.z + mv[1], wallSideOf(it)); else { it.x += mv[0]; it.z += mv[1]; if (getDef(it).stack) it.elev = surfaceUnder(it); }
    syncScene(); analyze(); updateInspectorLive();
    clearTimeout(nudgeT); nudgeT = setTimeout(commit, 350);
  }
});
let nudgeT;

// ======================= overlays: labels & dimension lines =======================
$('#frame').append($('#hud'));
const labelsEl = $('#labels'), labelPool = [];
let labelN = 0;
const v3 = new THREE.Vector3();
function label(x, y, z, text, cls) {
  v3.set(x, y, z).project(cam);
  if (v3.z > 1 || v3.z < -1) return;
  let el = labelPool[labelN];
  if (!el) { el = document.createElement('div'); labelsEl.append(el); labelPool.push(el); }
  labelN++;
  el.className = 'lb ' + cls; el.style.display = '';
  if (el.textContent !== text) el.textContent = text;
  el.style.transform = `translate(${(v3.x + 1) / 2 * viewW}px,${(1 - v3.y) / 2 * viewH}px) translate(-50%,-50%)`;
}
const dimGeo = new THREE.BufferGeometry();
dimGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 64), 3));
const dimLines = new THREE.LineSegments(dimGeo, new THREE.LineBasicMaterial({ color: '#2747ff', depthTest: false, transparent: true, toneMapped: false }));
dimLines.renderOrder = 20; dimLines.frustumCulled = false; overlay.add(dimLines);
function updateOverlays() {
  labelN = 0;
  const photo = document.body.classList.contains('photo');
  const pos = dimGeo.attributes.position; let n = 0;
  const seg = (x1, z1, x2, z2, y) => { if (n > 60) return; pos.setXYZ(n++, x1, y, z1); pos.setXYZ(n++, x2, y, z2); };
  if (S && !photo && !rp) {
    const W = S.room.w / 1000, D = S.room.d / 1000;
    if (view === 'plan') { label(W / 2, 0, D + .3, mm(S.room.w), 'room'); label(-.32, 0, D / 2, mm(S.room.d), 'room'); }
    const it = getItem(selId);
    if (it && !ba.t) {
      const def = getDef(it), b = aabb(polyOf(it));
      const y = .015 + (def.wall ? 0 : 0);
      const top = ((it.elev || 0) + it.h) / 1000;
      label(it.x / 1000, top + .12, it.z / 1000, `${mm(it.w)} × ${mm(it.d)} × H${mm(it.h)}`, 'size');
      if (!def.wall) {
        const xc = it.x / 1000, zc = it.z / 1000, t = .05;
        const dims = [
          [0, zc, b.minx / 1000, zc, b.minx], [b.maxx / 1000, zc, W, zc, S.room.w - b.maxx],
          [xc, 0, xc, b.minz / 1000, b.minz], [xc, b.maxz / 1000, xc, D, S.room.d - b.maxz],
        ];
        for (const [x1, z1, x2, z2, v] of dims) {
          if (v < 5) continue;
          seg(x1, z1, x2, z2, y);
          if (x1 === x2) { seg(x1 - t, z1, x1 + t, z1, y); seg(x2 - t, z2, x2 + t, z2, y); } else { seg(x1, z1 - t, x1, z1 + t, y); seg(x2, z2 - t, x2, z2 + t, y); }
          label((x1 + x2) / 2, y, (z1 + z2) / 2, mm(v), '');
        }
      } else {
        const side = wallSideOf(it), along = side === 'back' || side === 'front';
        const lo = (along ? it.x : it.z) - it.w / 2, hi = (along ? S.room.w : S.room.d) - ((along ? it.x : it.z) + it.w / 2);
        const yy = (it.elev || 0) / 1000 + .02;
        const fz = side === 'back' ? .06 : side === 'front' ? D - .06 : 0, fx = side === 'left' ? .06 : side === 'right' ? W - .06 : 0;
        if (along) {
          if (lo > 5) { seg(0, fz, lo / 1000, fz, yy); label(lo / 2000, yy, fz, mm(lo), ''); }
          if (hi > 5) { seg(W - hi / 1000, fz, W, fz, yy); label(W - hi / 2000, yy, fz, mm(hi), ''); }
        } else {
          if (lo > 5) { seg(fx, 0, fx, lo / 1000, yy); label(fx, yy, lo / 2000, mm(lo), ''); }
          if (hi > 5) { seg(fx, D - hi / 1000, fx, D, yy); label(fx, yy, D - hi / 2000, mm(hi), ''); }
        }
        if (it.elev > 0) label(it.x / 1000, yy - .1, it.z / 1000, `床から ${mm(it.elev)}`, 'size');
      }
    }
  }
  for (let i = n; i < 64; i++) pos.setXYZ(i, 0, -10, 0);
  pos.needsUpdate = true; dimGeo.setDrawRange(0, n);
  for (let i = labelN; i < labelPool.length; i++) labelPool[i].style.display = 'none';
}

// walls facing the camera are cut down so you can see in
function updateCutaway() {
  if (!S) return;
  const W = S.room.w / 1000, D = S.room.d / 1000, p = cam.position, plan = view === 'plan';
  const hide = { back: !plan && p.z < -.05, front: !plan && p.z > D + .05, left: !plan && p.x < -.05, right: !plan && p.x > W + .05 };
  for (const k in walls) { walls[k].full.visible = !hide[k]; walls[k].stub.visible = hide[k]; }
  for (const r of roots.values()) r.visible = r.userData.baseVis !== false && !(r.userData.wallSide && hide[r.userData.wallSide]);
}

// ======================= camera presets & views =======================
let camTween = null;
function tweenCam(pos, tgt, focal, dur = .9) {
  setView('persp');
  camTween = { t: 0, dur, p0: persp.position.clone(), t0: ctlP.target.clone(), f0: persp.userData.focal, p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...tgt), f1: focal };
}
function camStep(dt) {
  if (!camTween) return;
  const c = camTween; c.t = Math.min(1, c.t + dt / c.dur); const k = ease(c.t);
  persp.position.lerpVectors(c.p0, c.p1, k); ctlP.target.lerpVectors(c.t0, c.t1, k);
  persp.userData.focal = c.f0 + (c.f1 - c.f0) * k; updateFov(); syncFocalUI();
  if (c.t >= 1) camTween = null;
}
function presetCam(kind, instant) {
  const W = S.room.w / 1000, D = S.room.d / 1000;
  let pos, tgt, f;
  if (kind === 'over') { const R = Math.max(W, D); pos = [W / 2 + R * .85, R * 1.25, D + R * .8]; tgt = [W / 2, .3, D / 2]; f = 35; }
  if (kind === 'list') { pos = [W - .28, 1.2, D - .28]; tgt = [W * .3, .95, D * .28]; f = 16; }
  if (kind === 'eye') {
    const door = S.items.find(i => getDef(i).b === 'door');
    if (door) {
      const a = door.rot * D2R, nx = Math.sin(a), nz = Math.cos(a);
      pos = [door.x / 1000 + nx * .45, 1.5, door.z / 1000 + nz * .45];
      tgt = [W / 2, 1.0, D / 2];
    } else { pos = [W / 2, 1.5, D - .3]; tgt = [W / 2, 1.0, D * .3]; }
    f = 20;
  }
  if (instant) { setView('persp'); persp.position.set(...pos); ctlP.target.set(...tgt); persp.userData.focal = f; updateFov(); ctlP.update(); syncFocalUI(); }
  else tweenCam(pos, tgt, f);
}
function setView(v) {
  if (view === v) return;
  view = v; cam = v === 'persp' ? persp : ortho;
  ctlP.enabled = v === 'persp'; ctlO.enabled = v === 'plan';
  aoPass.camera = cam;
  if (planGrid) planGrid.visible = v === 'plan';
  $('#vPersp').classList.toggle('on', v === 'persp'); $('#vPlan').classList.toggle('on', v === 'plan');
  if (v === 'plan') fitOrtho(true);
}
function syncFocalUI() { const f = Math.round(persp.userData.focal); $('#pFocal').value = f; $('#pFocalV').textContent = f + 'mm'; }

// ======================= replay & before/after =======================
let rp = null;
const STEP = .75;
function openReplay() {
  const frames = timeline.filter((f, i) => i === 0 || JSON.stringify(f.items) !== JSON.stringify(timeline[i - 1].items));
  if (!frames.length) { toast('まだ記録された作業がありません'); return; }
  setBA(false, true); select(null);
  rp = { frames: [{ items: [] }, ...frames], t: 0, playing: true, orbit: $('#rOrbit').classList.contains('on') };
  $('#replayBar').classList.add('show'); updateReplayUI();
  if (view === 'plan') setView('persp');
  updateOutlines();
}
function closeReplay() {
  if (!rp) return;
  rp = null; ctlP.autoRotate = false;
  $('#replayBar').classList.remove('show');
  syncScene(); analyze(); updateOutlines();
}
function replayStep(dt) {
  if (!rp) return;
  const last = rp.frames.length - 1;
  if (rp.playing) { rp.t += dt * +$('#rSpeed').value / STEP; if (rp.t >= last) { rp.t = last; rp.playing = false; } }
  ctlP.autoRotate = rp.orbit && rp.playing; ctlP.autoRotateSpeed = .8;
  const i = Math.min(Math.floor(rp.t), last), f = rp.t - i;
  const A = rp.frames[i].items, B = rp.frames[Math.min(i + 1, last)].items;
  const amap = new Map(A.map(o => [o.id, o])), anim = new Map(), disp = [];
  const kf = ease(Math.min(1, f * 1.25));
  for (const b of B) {
    const a = amap.get(b.id);
    if (a) {
      let dr = normRot(b.rot - a.rot);
      disp.push({ ...b, x: a.x + (b.x - a.x) * kf, z: a.z + (b.z - a.z) * kf, elev: a.elev + (b.elev - a.elev) * kf, rot: a.rot + dr * kf });
      amap.delete(b.id);
    } else if (f > 0) {
      const k = Math.min(1, f * 1.4);
      disp.push(b); anim.set(b.id, { s: easeOutBack(k), y: (1 - ease(k)) * .5 });
    }
  }
  for (const a of amap.values()) { disp.push(a); anim.set(a.id, { s: 1 - ease(Math.min(1, f * 1.4)), y: 0 }); }
  syncScene(disp, anim);
  renderHUDTargets(f > .5 ? B : A);
  updateReplayUI();
}
function updateReplayUI() {
  if (!rp) return;
  const last = rp.frames.length - 1;
  $('#rSeek').value = last ? rp.t / last * 1000 : 0;
  $('#rPos').textContent = `${Math.round(rp.t)}/${last}`;
  $('#rPlay').innerHTML = rp.playing
    ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>'
    : '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>';
}
const ba = { t: 0, dir: 0 };
function setBA(on, instant) {
  ba.dir = on ? 1 : -1;
  if (instant) { ba.t = on ? 1 : 0; ba.dir = 0; baApply(); }
  $('#bBA').classList.toggle('on', on); $('#pBA').classList.toggle('on', on);
  if (on) select(null);
}
function baStep(dt) {
  if (!ba.dir) return;
  ba.t = clamp(ba.t + ba.dir * dt / 1.6, 0, 1);
  if (ba.t === 0 || ba.t === 1) ba.dir = 0;
  baApply();
}
function baApply() {
  if (rp) return;
  const list = S.items.filter(i => !getDef(i).fixture), n = list.length, gap = .5 / Math.max(1, n), anim = new Map();
  list.forEach((it, i) => {
    const k = clamp((ba.t - (n - 1 - i) * gap) / (1 - .5 + gap), 0, 1);
    anim.set(it.id, { s: 1 - ease(k), y: ease(k) * .35 });
  });
  syncScene(S.items, anim);
  renderHUDTargets(ba.t > .5 ? S.items.filter(i => getDef(i).fixture) : S.items);
  updateOutlines();
}

// ======================= photo mode & stills =======================
function enterPhoto() { select(null); document.body.classList.add('photo'); document.body.classList.remove('showLib', 'showInsp'); syncFocalUI(); updateOutlines(); requestAnimationFrame(resize); }
function exitPhoto() { document.body.classList.remove('photo', 'nohud'); $('#pHud').checked = true; $('#pAspect').value = '0'; updateOutlines(); requestAnimationFrame(resize); }
function still() {
  const prev = renderer.getPixelRatio();
  const r = clamp(2400 / Math.max(viewW, viewH), 1, 3);
  const oldSel = selId; selId = null; updateOutlines();
  dimLines.visible = false;
  renderer.setPixelRatio(r); composer.setPixelRatio(r); composer.setSize(viewW, viewH);
  ctl().update(); updateCutaway();
  if (useAO && view === 'persp') composer.render(); else renderer.render(scene, cam);
  const url = canvas.toDataURL('image/jpeg', .92);
  renderer.setPixelRatio(prev); composer.setPixelRatio(prev); composer.setSize(viewW, viewH);
  dimLines.visible = true; selId = oldSel; updateOutlines();
  $('#shotImg').src = url;
  $('#shotNote').textContent = `${Math.round(viewW * r)} × ${Math.round(viewH * r)} px。画像を右クリック（スマホは長押し）して保存してください。`;
  $('#dShot').showModal();
}

// ======================= GLB assets =======================
const loader = new GLTFLoader();
function idb() {
  return new Promise((res, rej) => {
    try { const r = indexedDB.open('minpaku-assets', 1); r.onupgradeneeded = () => r.result.createObjectStore('glb', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); }
  });
}
async function idbPut(rec) { try { const db = await idb(); db.transaction('glb', 'readwrite').objectStore('glb').put(rec); } catch (e) { } }
async function idbAll() { try { const db = await idb(); return await new Promise(res => { const q = db.transaction('glb').objectStore('glb').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); }); } catch (e) { return []; } }
function parseGlb(buf) { return new Promise((res, rej) => loader.parse(buf, '', g => res(g.scene), rej)); }
function registerAsset(meta, sceneObj) {
  const box = new THREE.Box3().setFromObject(sceneObj);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const a = { ...meta, scene: sceneObj, size, center, min: box.min.clone() };
  assets.set(meta.id, a); return a;
}
async function loadStoredAssets() {
  const recs = await idbAll();
  for (const r of recs) { try { registerAsset(r.meta, await parseGlb(r.buffer)); } catch (e) { } }
  if (recs.length) { syncScene(); renderLibrary(); thumbsFor([...assets.values()].map(a => ({ key: 'glb:' + a.id, asset: a }))); }
}
let pendingGlb = null;
$('#bGlb').onclick = () => $('#fGlb').click();
$('#fGlb').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const buf = await f.arrayBuffer();
    const sc = await parseGlb(buf);
    const box = new THREE.Box3().setFromObject(sc), size = box.getSize(new THREE.Vector3());
    pendingGlb = { buf, sc, size, file: f.name };
    $('#gName').value = f.name.replace(/\.(glb|gltf)$/i, '');
    $('#gUnit').value = size.length() > 50 ? (size.length() > 5000 ? '0.001' : '0.01') : '1';
    $('#gPrice').value = 0; $('#gSleeps').value = 0;
    $('#gCat').innerHTML = ['インポート', ...CATEGORIES].map(c => `<option>${esc(c)}</option>`).join('');
    $('#gInfo').textContent = `${f.name}（${(f.size / 1048576).toFixed(1)} MB）を読み込みました。`;
    glbDims(); $('#dGlb').showModal();
  } catch (err) { toast('3Dモデルを読み込めませんでした（.glb 形式を推奨）'); }
};
function glbDims() {
  if (!pendingGlb) return;
  const u = +$('#gUnit').value * 1000, s = pendingGlb.size;
  $('#gW').value = Math.round(s.x * u); $('#gD').value = Math.round(s.z * u); $('#gH').value = Math.round(s.y * u);
}
$('#gUnit').onchange = glbDims;
$('#gAdd').onclick = async () => {
  if (!pendingGlb) return;
  const id = 'a' + nid();
  const meta = { id, name: $('#gName').value || 'インポート家具', unit: +$('#gUnit').value, price: +$('#gPrice').value || 0, sleeps: +$('#gSleeps').value || 0, cat: $('#gCat').value };
  const a = registerAsset(meta, pendingGlb.sc);
  idbPut({ id, meta, buffer: pendingGlb.buf });
  pendingGlb = null; $('#dGlb').close();
  renderLibrary(); thumbsFor([{ key: 'glb:' + id, asset: a }]);
  addGlbItem(id);
};
function addGlbItem(id, at) {
  if (REAL.some(r => r.id === id)) return addItem('glb', at, realItem(id));
  const a = assets.get(id); if (!a) return;
  const u = a.unit * 1000;
  addItem('glb', at, { id: nid(), type: 'glb', asset: id, unit: a.unit, cat: a.cat, name: a.name, w: Math.round(a.size.x * u), d: Math.round(a.size.z * u), h: Math.round(a.size.y * u), x: 0, z: 0, rot: 0, elev: 0, price: a.price, sleeps: a.sleeps, opt: {}, url: '' });
}
function loadRealAssets() {
  for (const r of REAL) loader.load(r.file, g => {
    const a = registerAsset(r, g.scene);
    syncScene(); thumbsFor([{ key: 'glb:' + r.id, asset: a }]);
  }, undefined, () => toast('実在家具のモデルを読み込めませんでした'));
}

// ======================= library panel =======================
let libCat = 'すべて';
const thumbs = new Map();
function libEntries() {
  const list = CATALOG.map(d => ({ key: d.type, name: d.name, cat: d.cat, w: d.w, d: d.d, h: d.h, price: d.price }));
  for (const a of assets.values()) { if (a.real) continue; const u = a.unit * 1000; list.push({ key: 'glb:' + a.id, name: a.name, cat: a.cat || 'インポート', w: Math.round(a.size.x * u), d: Math.round(a.size.z * u), h: Math.round(a.size.y * u), price: a.price, glb: true }); }
  return [...REAL.map(r => ({ key: 'glb:' + r.id, name: r.name, cat: r.cat, w: r.w, d: r.d, h: r.h, price: r.price, real: true })), ...list];
}
function renderLibrary() {
  const cats = ['すべて', '実在の商品', ...CATEGORIES, ...([...assets.values()].some(a => !a.real) ? ['インポート'] : [])];
  $('#cats').innerHTML = cats.map(c => `<button class="${c === libCat ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
  const q = $('#q').value.trim();
  const list = libEntries().filter(e => (libCat === 'すべて' || e.cat === libCat || (libCat === 'インポート' && e.glb) || (libCat === '実在の商品' && e.real)) && (!q || e.name.includes(q)));
  $('#cards').innerHTML = list.map(e => `<button class="card" draggable="true" data-k="${esc(e.key)}" title="${esc(e.name)}">
    <span class="th">${thumbs.has(e.key) ? `<img alt="" src="${thumbs.get(e.key)}">` : ''}</span>
    ${e.real ? '<span class="real">実在の商品</span>' : ''}<b>${esc(e.name)}</b><small>${mm(e.w)}×${mm(e.d)}×${mm(e.h)}</small><small>${e.price ? yen(e.price) : '—'}</small></button>`).join('') || '<p class="empty" style="grid-column:1/-1">該当する家具がありません</p>';
}
$('#cats').onclick = e => { const b = e.target.closest('button'); if (b) { libCat = b.dataset.c; renderLibrary(); } };
$('#q').oninput = renderLibrary;
$('#cards').onclick = e => { const c = e.target.closest('.card'); if (!c) return; const k = c.dataset.k; k.startsWith('glb:') ? addGlbItem(k.slice(4)) : addItem(k); };
$('#cards').addEventListener('dragstart', e => { const c = e.target.closest('.card'); if (c) { e.dataTransfer.setData('text/plain', c.dataset.k); e.dataTransfer.effectAllowed = 'copy'; } });

// thumbnails rendered once with a small offscreen renderer
let thumbR = null;
function thumbsFor(entries) {
  if (!entries.length) return;
  try {
    thumbR ||= (() => {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      r.setSize(240, 180); r.toneMapping = THREE.NeutralToneMapping;
      const sc = new THREE.Scene(); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; sc.environmentIntensity = .8;
      const l = new THREE.DirectionalLight('#fff', 2); l.position.set(2, 4, 3); sc.add(l, new THREE.HemisphereLight('#fff', '#ccc', .6));
      return { r, sc, cam: new THREE.PerspectiveCamera(30, 4 / 3, .01, 50) };
    })();
  } catch (e) { return; }
  const queue = entries.slice();
  const step = () => {
    const e = queue.shift(); if (!e) { renderLibrary(); return; }
    const { r, sc, cam: tc } = thumbR;
    let g;
    if (e.asset) { g = buildModel({ type: 'glb', asset: e.asset.id, w: e.asset.size.x * e.asset.unit * 1000, d: e.asset.size.z * e.asset.unit * 1000, h: e.asset.size.y * e.asset.unit * 1000 }); }
    else { const d = byType[e.key]; g = buildFurniture(d, { w: d.w, d: d.d, h: d.h, opt: {} }); }
    g.traverse(o => { if (o.isLight) o.intensity = 0; });
    sc.add(g);
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), rad = box.getSize(new THREE.Vector3()).length() / 2;
    const dir = new THREE.Vector3(.85, .7, 1.25).normalize();
    tc.position.copy(c).addScaledVector(dir, rad / Math.sin(15 * D2R) * .95); tc.lookAt(c);
    r.render(sc, tc); thumbs.set(e.key, r.domElement.toDataURL('image/png'));
    sc.remove(g); disposeTree(g);
    if (queue.length % 6 === 0) renderLibrary();
    setTimeout(step, 0);
  };
  step();
}

// ======================= inspector panel =======================
const insp = $('#insp');
function renderInspector() {
  if (drag) return;
  const it = getItem(selId);
  if (!it) return renderRoomPanel();
  const def = getDef(it), b = aabb(polyOf(it)), cat = byType[it.type] || REAL.find(r => r.id === it.asset);
  const w = warnings.get(it.id) || [];
  const dimsChanged = cat && (cat.w !== it.w || cat.d !== it.d || cat.h !== it.h);
  const opts = Object.entries(def.opts || {}).map(([k, ch]) => `<label class="f">${esc(OPT_LABEL[k] || k)}<select data-opt="${esc(k)}">${Object.keys(ch).map(l => `<option ${((it.opt[k] ?? Object.keys(ch)[0]) === l) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`).join('');
  const numF = (k, lab, u, v, step = 10) => `<label class="f unit" data-u="${u}">${lab}<input class="num" type="number" step="${step}" data-k="${k}" value="${Math.round(v)}"></label>`;
  insp.innerHTML = `
  <div class="isec"><h3>${esc(it.name)} <span class="tag">${esc(def.cat || '')}</span></h3>
    <label class="f">名前<input data-k="name" value="${esc(it.name)}"></label>
    <div class="fg" style="margin-top:8px">${numF('w', '幅 W', 'mm', it.w)}${numF('d', '奥行 D', 'mm', it.d)}${numF('h', '高さ H', 'mm', it.h)}</div>
    ${it.info ? `<p class="note" style="margin:8px 0 0">${esc(it.info)}${/^https:\/\//.test(it.url || '') ? ` <a href="${esc(it.url)}" target="_blank" rel="noopener">商品ページ</a>` : ''}</p>` : ''}
    ${dimsChanged ? `<div class="cat-ref">カタログ値 ${mm(cat.w)}×${mm(cat.d)}×${mm(cat.h)} <button data-act="resetDims">戻す</button></div>` : ''}
    ${w.length ? `<ul class="wlist">${w.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
  </div>
  <div class="isec"><h3>配置</h3>
    <div class="fg">${def.wall ? numF('along', wallSideOf(it) === 'back' || wallSideOf(it) === 'front' ? '左壁から' : '奥の壁から', 'mm', (wallSideOf(it) === 'back' || wallSideOf(it) === 'front' ? it.x : it.z) - it.w / 2) : numF('left', '左壁から', 'mm', b.minx) + numF('back', '奥の壁から', 'mm', b.minz) + numF('rot', '回転', '°', it.rot, 1)}
    ${numF('elev', '床から', 'mm', it.elev || 0)}</div>
    <div class="row">${def.wall ? '' : '<button class="btn" data-act="r-90">↺ 90°</button><button class="btn" data-act="r90">↻ 90°</button>'}<button class="btn" data-act="dup">複製</button><button class="btn danger" data-act="del">削除</button></div>
  </div>
  <div class="isec"><h3>仕様</h3>
    ${opts ? `<div class="fg two" style="margin-bottom:8px">${opts}</div>` : ''}
    <div class="fg two">${numF('price', '価格', '円', it.price || 0, 100)}${numF('sleeps', '就寝人数', '人', it.sleeps || 0, 1)}</div>
    <label class="f" style="margin-top:8px">購入リンク（家具リストに載ります）<input data-k="url" value="${esc(it.url || '')}" placeholder="https://"></label>
  </div>`;
}
function updateInspectorLive() {
  const it = getItem(selId); if (!it) return;
  const b = aabb(polyOf(it)), set = (k, v) => { const el = insp.querySelector(`[data-k="${k}"]`); if (el && document.activeElement !== el) el.value = Math.round(v); };
  set('left', b.minx); set('back', b.minz); set('rot', it.rot); set('elev', it.elev || 0);
  const s = wallSideOf(it); set('along', (s === 'back' || s === 'front' ? it.x : it.z) - it.w / 2);
}
insp.addEventListener('change', e => {
  const t = e.target, it = getItem(selId);
  if (t.dataset.opt && it) { it.opt = { ...it.opt, [t.dataset.opt]: t.value }; commit(); return; }
  const k = t.dataset.k; if (!k || !it) return;
  const v = +t.value, def = getDef(it);
  if (k === 'name' || k === 'url') it[k] = t.value;
  else if (!isFinite(v)) return;
  else if (k === 'w' || k === 'd' || k === 'h') { it[k] = clamp(Math.round(v), 10, 20000); if (def.wall) wallPlace(it, it.x, it.z, wallSideOf(it)); }
  else if (k === 'left') { const b = aabb(polyOf(it)); it.x += v - b.minx; }
  else if (k === 'back') { const b = aabb(polyOf(it)); it.z += v - b.minz; }
  else if (k === 'rot') it.rot = normRot(v);
  else if (k === 'elev') it.elev = Math.max(0, v);
  else if (k === 'along') { const s = wallSideOf(it); if (s === 'back' || s === 'front') wallPlace(it, v + it.w / 2, it.z, s); else wallPlace(it, it.x, v + it.w / 2, s); }
  else if (k === 'price' || k === 'sleeps') it[k] = Math.max(0, v);
  commit();
});
insp.addEventListener('click', e => {
  const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
  if (a === 'r90') rotateSel(-90); if (a === 'r-90') rotateSel(90);
  if (a === 'dup') duplicateSel(); if (a === 'del') deleteSel();
  if (a === 'resetDims') { const it = getItem(selId), c = byType[it.type] || REAL.find(r => r.id === it.asset); Object.assign(it, { w: c.w, d: c.d, h: c.h }); commit(); }
  if (a === 'room') openRoom();
  if (a === 'copyList') copyList();
  if (a === 'supplies') openSupplies();
  const row = e.target.closest('tr[data-id]'); if (row) select(row.dataset.id);
});
function renderRoomPanel() {
  const area = S.room.w * S.room.d / 1e6;
  const list = S.items.filter(i => !getDef(i).fixture);
  const sm = summary(S.items);
  const sup = suppliesTotal(S.supplies, guestsOf(sm));
  insp.innerHTML = `
  <div class="isec"><h3>部屋</h3>
    <div class="num" style="font-size:18px;font-weight:600">${mm(S.room.w)} × ${mm(S.room.d)} <small style="font-size:12px;color:var(--mute)">mm</small></div>
    <div class="note">${area.toFixed(1)}㎡（約${(area / 1.62).toFixed(1)}畳）・ 天井高 ${mm(S.room.h)}mm</div>
    <div class="row"><button class="btn" data-act="room">部屋設定を開く</button></div>
  </div>
  <div class="isec"><h3>家具リスト <span class="tag">${list.length}点</span></h3>
    ${list.length ? `<table class="items"><tbody>${list.map(i => `<tr data-id="${esc(i.id)}" class="${warnings.has(i.id) ? 'bad' : ''}"><td>${esc(i.name)}<small>${mm(i.w)}×${mm(i.d)}×${mm(i.h)}</small></td><td>${yen(i.price)}</td></tr>`).join('')}</tbody></table>
    <div class="tot"><span>家具の小計</span><span class="num">${yen(sm.total)}</span></div>` : '<p class="empty">左のライブラリから家具を追加してください。</p>'}
  </div>
  <div class="isec"><h3>家電・生活用品・備品 <span class="tag">${sup.count}点</span></h3>
    <p class="note" style="margin:0 0 8px">タオルや食器などは、就寝定員 ${guestsOf(sm)}人 に合わせて数を計算しています。</p>
    <div class="tot"><span>備品の小計</span><span class="num">${yen(sup.total)}</span></div>
    <div class="row"><button class="btn" data-act="supplies">備品リストを開く</button></div>
  </div>
  ${list.length ? `<div class="isec"><div class="tot grand"><span>家具・備品の合計</span><span class="num">${yen(sm.total + sup.total)}</span></div>
    <div class="row"><button class="btn" data-act="copyList">購入リストをコピー</button></div></div>` : ''}
  <div class="isec"><h3>チェック</h3>
    ${warnings.size ? `<ul class="wlist">${[...warnings].map(([id, ms]) => `<li>${esc(getItem(id)?.name || '')}：${esc(ms[0])}</li>`).join('')}</ul>` : '<p class="empty">干渉やはみ出しはありません。</p>'}
    <p class="note" style="margin:8px 0 0">床の占有率は、床に直接置いた家具（ラグを除く）が床面積に占める割合です。</p>
  </div>`;
}
function listText() {
  const sm = summary(S.items);
  const lines = S.items.filter(i => !getDef(i).fixture).map(i => `・${i.name}（${i.w}×${i.d}×${i.h}mm） ${yen(i.price)}${i.url ? ' ' + i.url : ''}`);
  const g = guestsOf(sm), sup = suppliesTotal(S.supplies, g);
  const sl = SUPPLIES.filter(x => supplyOn(x, S.supplies[x.id])).map(x => { const q = supplyQty(x, g, S.supplies[x.id]); return `・${x.name} ×${q} ${yen(q * x.price)}（目安）`; });
  return `【使用家具】${S.name}\n${lines.join('\n')}\n家具の小計 ${yen(sm.total)}\n\n【家電・生活用品・備品】\n${sl.join('\n')}\n備品の小計 ${yen(sup.total)}（目安）\n\n合計 ${yen(sm.total + sup.total)} ／ 就寝定員 ${sm.sleeps}人 ／ 部屋 ${S.room.w}×${S.room.d}mm`;
}
async function copyList() {
  try { await navigator.clipboard.writeText(listText()); toast('購入リストをコピーしました'); }
  catch (e) { openIO(); $('#ioText').value = listText(); toast('コピーできなかったので、下の欄から手動でコピーしてください'); }
}

// ======================= dialogs =======================
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));
let roomDraft;
function openRoom() {
  roomDraft = { ...S.room };
  $('#roomPresets').innerHTML = ROOM_PRESETS.map(([n, w, d]) => `<button class="btn" data-w="${w}" data-d="${d}">${esc(n)} <span class="num" style="color:var(--mute)">${w}×${d}</span></button>`).join('');
  const sw = (obj, key, el) => { el.innerHTML = Object.entries(obj).map(([n, c]) => `<button class="sw ${roomDraft[key] === c ? 'on' : ''}" style="background:${c}" title="${esc(n)}" aria-label="${esc(n)}" data-c="${c}"></button>`).join(''); };
  sw(FLOORS, 'floor', $('#floorSw')); sw(WALLS, 'wall', $('#wallSw'));
  $('#rW').value = roomDraft.w; $('#rD').value = roomDraft.d; $('#rH').value = roomDraft.h; roomArea();
  $('#dRoom').showModal();
}
function roomArea() { const a = (+$('#rW').value) * (+$('#rD').value) / 1e6; $('#rArea').textContent = a ? `${a.toFixed(2)}㎡（約${(a / 1.62).toFixed(1)}畳、1畳=1.62㎡換算）` : ''; }
$('#rW').oninput = $('#rD').oninput = roomArea;
$('#roomPresets').onclick = e => { const b = e.target.closest('button'); if (b) { $('#rW').value = b.dataset.w; $('#rD').value = b.dataset.d; roomArea(); } };
$('#floorSw').onclick = e => { const b = e.target.closest('.sw'); if (b) { roomDraft.floor = b.dataset.c; $('#floorSw').querySelectorAll('.sw').forEach(s => s.classList.toggle('on', s === b)); } };
$('#wallSw').onclick = e => { const b = e.target.closest('.sw'); if (b) { roomDraft.wall = b.dataset.c; $('#wallSw').querySelectorAll('.sw').forEach(s => s.classList.toggle('on', s === b)); } };
$('#rApply').onclick = () => {
  const sides = S.items.filter(i => getDef(i).wall).map(i => [i, wallSideOf(i)]);
  S.room = { ...roomDraft, w: clamp(+$('#rW').value || 3600, 1000, 30000), d: clamp(+$('#rD').value || 4500, 1000, 30000), h: clamp(+$('#rH').value || 2400, 2000, 6000) };
  for (const [i, s] of sides) wallPlace(i, i.x, i.z, s);
  $('#dRoom').close(); commit(); presetCam('over');
};
function openSupplies() { renderSupplies(); $('#dSupplies').showModal(); }
function renderSupplies() {
  const sm = summary(S.items), g = guestsOf(sm);
  $('#supGuests').textContent = g;
  $('#supBody').innerHTML = SUPPLY_CATS.map(cat => {
    const rows = SUPPLIES.filter(x => x.cat === cat).map(x => {
      const st = S.supplies[x.id], on = supplyOn(x, st), q = supplyQty(x, g, st);
      const basis = x.per ? `1人あたり${x.per}` : '';
      return `<tr class="${on ? '' : 'off'}" data-sid="${x.id}">
        <td><label class="sck"><input type="checkbox" data-k="on" ${on ? 'checked' : ''}><span>${esc(x.name)}${x.legal ? ' <em class="lg">要確認</em>' : ''}${x.note ? `<small>${esc(x.note)}</small>` : ''}${basis ? `<small>${basis}</small>` : ''}</span></label></td>
        <td><input class="num sq" type="number" min="0" max="999" step="1" data-k="qty" value="${q}" aria-label="${esc(x.name)}の数量" ${on ? '' : 'disabled'}></td>
        <td class="num">${yen(x.price)}</td><td class="num">${on ? yen(q * x.price) : '—'}</td></tr>`;
    }).join('');
    return `<tbody><tr class="cat"><th colspan="4">${esc(cat)}</th></tr>${rows}</tbody>`;
  }).join('');
  $('#supTotal').textContent = yen(suppliesTotal(S.supplies, g).total);
}
$('#supBody').addEventListener('change', e => {
  const tr = e.target.closest('tr[data-sid]'); if (!tr) return;
  const id = tr.dataset.sid, st = (S.supplies[id] ||= {});
  if (e.target.dataset.k === 'on') st.on = e.target.checked;
  if (e.target.dataset.k === 'qty') { const v = Math.round(+e.target.value); st.qty = Number.isFinite(v) ? Math.max(0, Math.min(999, v)) : undefined; }
  save(); renderSupplies(); renderHUDTargets(S.items); if (!selId) renderInspector();
});
$('#supReset').onclick = () => { S.supplies = {}; save(); renderSupplies(); renderHUDTargets(S.items); if (!selId) renderInspector(); toast('備品リストを初期の内容に戻しました'); };
function openIO() { $('#ioText').value = JSON.stringify({ v: 1, state: S, timeline }); $('#dIO').showModal(); }
$('#ioCopy').onclick = async () => { try { await navigator.clipboard.writeText($('#ioText').value); toast('JSONをコピーしました'); } catch (e) { $('#ioText').select(); toast('選択した状態にしました。Ctrl+C でコピーしてください'); } };
function importJSON(text) {
  try { const p = JSON.parse(text); if (!p?.state?.room || !Array.isArray(p.state.items)) throw 0; loadProject(p); roomKey = ''; changed(); presetCam('over', true); $('#dIO').close(); toast('読み込みました'); }
  catch (e) { toast('JSONの形式が正しくありません'); }
}
$('#ioLoad').onclick = () => importJSON($('#ioText').value);
$('#ioFileBtn').onclick = () => $('#ioFile').click();
$('#ioFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) importJSON(await f.text()); };
$('#ioList').onclick = () => { $('#ioText').value = listText(); copyList(); };
$('#ioSample').onclick = () => { loadProject(sampleProject()); roomKey = ''; changed(); presetCam('over', true); $('#dIO').close(); };
$('#ioNew').onclick = () => { loadProject(emptyProject()); roomKey = ''; changed(); presetCam('over', true); $('#dIO').close(); toast('空の部屋を用意しました。まず「部屋設定」で寸法を入れてください'); };

// ======================= top bar & misc wiring =======================
$('#projName').onchange = e => { S.name = e.target.value; save(); };
$('#bRoom').onclick = openRoom;
$('#bUndo').onclick = undo; $('#bRedo').onclick = redo;
$('#bIO').onclick = openIO;
$('#bAbout').onclick = () => $('#dAbout').showModal();
$('#bMore').onclick = e => { e.stopPropagation(); const h = document.querySelector('header'); const on = h.classList.toggle('more'); $('#bMore').setAttribute('aria-expanded', on); };
document.addEventListener('click', e => { const h = document.querySelector('header'); if (h.classList.contains('more') && !e.target.closest('#bMore') && (!e.target.closest('#hmenu') || e.target.closest('.btn'))) { h.classList.remove('more'); $('#bMore').setAttribute('aria-expanded', false); } }, true);
if (location.hash === '#about') setTimeout(() => $('#dAbout').showModal(), 300);
$('#aboutLink').onclick = e => { e.preventDefault(); $('#dAbout').showModal(); };
$('#bBA').onclick = $('#pBA').onclick = () => { if (rp) closeReplay(); setBA(!(ba.dir > 0 || (ba.t > 0 && ba.dir >= 0))); };
$('#bReplay').onclick = $('#pReplay').onclick = () => rp ? closeReplay() : openReplay();
$('#bPhoto').onclick = enterPhoto; $('#pExit').onclick = exitPhoto;
$('#vPersp').onclick = () => setView('persp'); $('#vPlan').onclick = () => setView('plan');
$('#cOver').onclick = $('#pOver').onclick = () => presetCam('over');
$('#cList').onclick = $('#pList').onclick = () => presetCam('list');
$('#cEye').onclick = $('#pEye').onclick = () => presetCam('eye');
$('#pAspect').onchange = resize;
$('#pFocal').oninput = e => { persp.userData.focal = +e.target.value; updateFov(); syncFocalUI(); };
$('#pHud').onchange = e => document.body.classList.toggle('nohud', !e.target.checked);
$('#pShot').onclick = still;
$('#rPlay').onclick = () => { if (!rp) return; if (!rp.playing && rp.t >= rp.frames.length - 1) rp.t = 0; rp.playing = !rp.playing; updateReplayUI(); };
$('#rSeek').oninput = e => { if (!rp) return; rp.playing = false; rp.t = e.target.value / 1000 * (rp.frames.length - 1); };
$('#rOrbit').onclick = e => { e.currentTarget.classList.toggle('on'); if (rp) rp.orbit = e.currentTarget.classList.contains('on'); };
$('#rClose').onclick = closeReplay;
$('#warnChip').onclick = () => { const id = warnings.keys().next().value; if (id) select(id); };
$('#tglLib').onclick = () => { document.body.classList.toggle('showLib'); document.body.classList.remove('showInsp'); };
$('#tglInsp').onclick = () => { document.body.classList.toggle('showInsp'); document.body.classList.remove('showLib'); };
$('#stage').addEventListener('pointerdown', () => document.body.classList.remove('showLib', 'showInsp'));

// ======================= loop =======================
let lastT = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.12, (now - lastT) / 1000); lastT = now;
  camStep(dt); replayStep(dt); baStep(dt);
  ctl().update();
  updateCutaway(); updateOverlays(); hudStep(dt);
  if (useAO && view === 'persp') composer.render(); else renderer.render(scene, cam);
  renderer.autoClear = false; renderer.render(overlay, cam); renderer.autoClear = true;
}

// ======================= boot =======================
restore();
resize();
roomKey = ''; changed();
presetCam('over', true);
renderLibrary();
requestAnimationFrame(loop);
setTimeout(() => thumbsFor(CATALOG.map(d => ({ key: d.type }))), 300);
loadStoredAssets();
loadRealAssets();
window.__app = { get S() { return S; }, ba, select, addItem, setView, presetCam, openReplay, closeReplay, setBA, enterPhoto, exitPhoto, still, roots, warnings: () => warnings, undo, redo, rotateSel, moveItemTo, commit, getItem, canvas, cam: () => cam };
