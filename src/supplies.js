// 民泊の開業に必要な家電（小物）・生活用品・備品のリスト。
// 価格は一般的な価格帯の目安（特定の商品ではない）。数量は「1人あたり」か「部屋に固定」で決める。
// per: 宿泊人数 × per 個 ／ n: 固定の個数。on: 最初から選ばれているか。legal: 法令・消防・自治体の指導で求められることがある項目。

export const SUPPLY_CATS = ['家電', '寝具・リネン', 'バス・洗面', 'キッチン', '消耗品（初回分）', '運営・安全'];

export const SUPPLIES = [
  // 家電（部屋に置かない小物家電。冷蔵庫・電子レンジ・洗濯機は3Dで置ける）
  { id: 'dryer', cat: '家電', name: 'ドライヤー', price: 3980, n: 1, on: true },
  { id: 'kettle', cat: '家電', name: '電気ケトル', price: 2980, n: 1, on: true },
  { id: 'rice', cat: '家電', name: '炊飯器（3合）', price: 9800, n: 1, on: false },
  { id: 'vacuum', cat: '家電', name: 'コードレス掃除機', price: 14800, n: 1, on: true },
  { id: 'wifi', cat: '家電', name: 'Wi-Fiルーター', price: 9800, n: 1, on: true, note: '回線の工事費・月額は別' },
  { id: 'charger', cat: '家電', name: '延長コード・USB充電器', price: 2980, n: 2, on: true },
  { id: 'iron', cat: '家電', name: 'アイロン・アイロン台', price: 4980, n: 1, on: false },
  // 寝具・リネン
  { id: 'bedding', cat: '寝具・リネン', name: '掛け布団・枕', price: 6980, per: 1, on: true },
  { id: 'sheets', cat: '寝具・リネン', name: 'シーツ・カバー類（交換用込み）', price: 3480, per: 2, on: true },
  { id: 'pad', cat: '寝具・リネン', name: 'ベッドパッド・防水シーツ', price: 2480, per: 1, on: true },
  // バス・洗面
  { id: 'bath-towel', cat: 'バス・洗面', name: 'バスタオル', price: 1280, per: 2, on: true },
  { id: 'face-towel', cat: 'バス・洗面', name: 'フェイスタオル', price: 480, per: 2, on: true },
  { id: 'bath-mat', cat: 'バス・洗面', name: 'バスマット', price: 980, n: 2, on: true },
  { id: 'dispenser', cat: 'バス・洗面', name: 'シャンプー・コンディショナー・ボディソープ（ディスペンサー）', price: 2980, n: 1, on: true },
  { id: 'hanger', cat: 'バス・洗面', name: 'ハンガー', price: 120, per: 3, on: true },
  // キッチン
  { id: 'dishes', cat: 'キッチン', name: '食器（皿・ボウル）', price: 1200, per: 1, on: true },
  { id: 'cutlery', cat: 'キッチン', name: 'カトラリー・箸', price: 500, per: 1, on: true },
  { id: 'glass', cat: 'キッチン', name: 'グラス・マグカップ', price: 600, per: 1, on: true },
  { id: 'cookware', cat: 'キッチン', name: '調理器具セット（鍋・フライパン・包丁など）', price: 5980, n: 1, on: true },
  // 消耗品（初回分）
  { id: 'paper', cat: '消耗品（初回分）', name: 'トイレットペーパー・ティッシュ', price: 1200, n: 1, on: true },
  { id: 'trash', cat: '消耗品（初回分）', name: 'ゴミ箱・ゴミ袋（分別用）', price: 3000, n: 1, on: true },
  { id: 'detergent', cat: '消耗品（初回分）', name: '洗剤・掃除用品', price: 2500, n: 1, on: true },
  { id: 'amenity', cat: '消耗品（初回分）', name: '歯ブラシなどのアメニティ', price: 100, per: 3, on: false },
  // 運営・安全
  { id: 'extinguisher', cat: '運営・安全', name: '消火器', price: 5980, n: 1, on: true, legal: true },
  { id: 'emergency-light', cat: '運営・安全', name: '非常用照明・懐中電灯', price: 2980, n: 1, on: true, legal: true },
  { id: 'evac-map', cat: '運営・安全', name: '避難経路図・ハウスルールの掲示', price: 1000, n: 1, on: true, legal: true },
  { id: 'first-aid', cat: '運営・安全', name: '救急セット', price: 1980, n: 1, on: true },
  { id: 'smartlock', cat: '運営・安全', name: 'スマートロック・キーボックス', price: 19800, n: 1, on: false },
];

// 宿泊人数から数量を出す（手入力があればそれを優先）
export function supplyQty(s, guests, st) {
  if (st && Number.isFinite(st.qty)) return Math.max(0, st.qty);
  return s.per ? Math.max(1, guests) * s.per : s.n;
}
export function supplyOn(s, st) { return st && typeof st.on === 'boolean' ? st.on : s.on; }
export function suppliesTotal(state = {}, guests = 1) {
  let total = 0, count = 0;
  for (const s of SUPPLIES) {
    const st = state[s.id];
    if (!supplyOn(s, st)) continue;
    const q = supplyQty(s, guests, st);
    total += q * s.price; count += 1;
  }
  return { total, count };
}
