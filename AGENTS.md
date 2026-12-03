# AGENTS.md — 民泊レイアウトラボ

民泊を始める人が、借りる部屋に家具・家電を3Dで置き、就寝人数と開業費（家具＋生活用品・備品）を確かめるウェブツール。
本番: https://minpaku-lab-mu.vercel.app/ （`/` ランディングページ、`/app` ツール）

## あなた（Codex）の役割：実在商品の3Dモデル担当

ネットで売られている実在の家具・家電を、**公式寸法どおり・実物の質感**で3Dモデルにし、ツールの「実在の商品」に追加する。
ツール本体のUI・ランディングページ・申し込みAPIは担当外。必要な変更が出たら、変更せずにPRの説明に書く。

## ディレクトリ

```
src/main.js            ツール本体。REAL 配列（実在商品の登録）がある
src/catalog.js         汎用家具（一般的なサイズ）のビルダーとカタログ
src/supplies.js        生活用品・備品リスト
src/landing.html       ランディングページ（PRODUCTS 配列に実在商品を並べている）
build.mjs              src → dist にまとめるビルド（node build.mjs）
dist/                  配信されるファイル一式。Vercel はここをそのまま配信（ビルドなし）
dist/models/           実在商品の3Dモデル（.gltf.json ＋ JPEG テクスチャ）
dist/lp/               ランディングページ用の画像（p-<slug>.jpg が商品写真）
modeling/              Blender（bpy）のモデリング一式  ← あなたの主な作業場所
  lib.py               共通部品：マテリアル、実寸UV、box/tube/cyl、寸法チェック check()、書き出し export()
  gen_textures.py      実寸テクスチャ生成（パイン/ビーチ/白フォイル/張地/マットレス）→ modeling/tex/
  build_all.py         製品ごとの関数（mydal, kallax, lack, mulig, chair）。ここに追加する
  render.py            確認用の Cycles レンダー（PAPER=1 でLP用の紙色背景）→ modeling/renders/
  lycksele/            第1号 IKEA LYCKSELE ソファベッド（布のたるみ・しわ・パイピングの作り方の手本）
```

`modeling/tex/` `modeling/blend/` `modeling/renders/` は生成物なので git に入れない。

## 環境

```
pip install --break-system-packages bpy==5.3.0 numpy pillow   # Python 3.13
cd modeling
python3 gen_textures.py            # テクスチャを作る（初回）
python3 build_all.py lack          # 1製品だけ作る（引数なしで全部）
python3 render.py ikea-lack-coffee-white          # 確認レンダー
PAPER=1 python3 render.py ikea-lack-coffee-white  # LP用の写真
```

## 1製品を追加する手順

1. **情報を集める**：販売元の公式商品ページから、外形寸法（幅・奥行・高さ）、部位の寸法（座面高・マットレスサイズなど）、素材、色、税込価格、URL を控える。商品写真で形と部材の構成を確認する。
2. **モデルを作る**：`build_all.py` に関数を足し、`BUILDS` に登録する。
   - 座標は mm。X=幅、−Y=正面、Z=上。床は z=0、中心は原点。
   - 公式寸法の値には `# SPEC`、写真から推定した値には `# PHOTO` とコメントを付ける。
   - テクスチャは実物の大きさで貼る（`uv_grain` と `TILE` のタイルサイズを合わせる）。新しい素材は `gen_textures.py` と `lib.M()` に足す。
   - 布物は `modeling/lycksele/build_model.py` の作り方（輪郭押し出し→リメッシュ→たるみ・しわのディスプレイス→パイピング）を参考にする。
3. **寸法を確かめる**：`finish(name, (W, D, H), slug, tol)` が `check()` で外形を測り、公式値から許容差（標準 3mm、最大 4mm）を超えたら止まる。
   - **スケールで合わせない。** ずれたら形を直す。
4. **書き出し**：`finish()` が `dist/models/<slug>.gltf.json` と `<slug>-*.jpg` を出す。
   - 配信先が .glb を扱えないため、glTF のバッファを base64 で JSON に埋め込み、テクスチャは JPEG で横に置く形式にしている。この形式を変えない。
   - slug は `<メーカー>-<商品名>-<色や素材>`（小文字・ハイフン）。例 `ikea-mydal-bunk-pine`。
5. **ツールに登録**：`src/main.js` の `REAL` 配列に1件足す。
   ```js
   { id: 'real-<短い名前>', file: 'models/<slug>.gltf.json', real: true,
     name: '<メーカー> <商品名> <色>', cat: '<カテゴリ>', unit: 1, w: <mm>, d: <mm>, h: <mm>,
     price: <税込円>, sleeps: <寝られる人数、なければ0>, url: '<公式URL>',
     info: '<素材・注意点>。価格は<YYYY年M月D日>時点の<販売元>公式サイトの税込価格。' }
   ```
   `cat` は `ベッド・寝具 / ソファ / テーブル・チェア / 収納 / 家電 / インテリア / 建具` のどれか。
6. **LPに並べる（任意）**：`PAPER=1 python3 render.py <slug>` の画像を 600×600 の JPEG にして `dist/lp/p-<slug>.jpg` に置き、`src/landing.html` の `PRODUCTS` に足す。
7. **ビルドと確認**：リポジトリ直下で `node build.mjs`。`cd dist && python3 -m http.server 8765` で `/app` を開き、ライブラリの「実在の商品」に出ること、部屋に置けることを確かめる。
8. **PR を出す**：1製品1PR。説明に、公式URL、公式寸法とモデル外形（check() の出力）、`# PHOTO` で推定した部分、レンダー画像を載せる。

## 守ること

- 寸法・価格は公式ページの値だけを使う。わからない値を作らない。推定は `# PHOTO` と明記し、PRに書く。
- 価格が公式ページに出ていないときは、`price` に入れた値の根拠を `info` に書く（例：一覧表示の下限を仮置き）。
- メーカーのロゴ・商品写真・公式3Dデータをリポジトリに入れない。モデルは公表情報と写真から自作する。
- 1モデルの目安：三角形 15万以下、`.gltf.json`＋テクスチャで合計 6MB 以下。テクスチャは 2048px まで。
- `dist/models/` の既存モデルを作り直すときは、外形が変わらないことを確かめる（UVの乱数で中身が変わるだけの再書き出しはコミットしない）。
- `main` に直接 push しない。本番への反映（Vercel デプロイ）はオーナーが行う。
