# 民泊レイアウトラボ

民泊を始める前に、借りる部屋に家具を3Dで置いて、何人泊まれるか・家具にいくらかかるかを試算するウェブツール。

- `src/` … アプリ本体（Three.js）。`node build.mjs` で `dist/index.html` に1ファイルでまとめる
- `dist/` … 公開するファイル一式（Vercel はこのフォルダをそのまま配信。ビルドなし）
- `dist/models/` … 実在商品の3Dモデル（glTF をJSON化＋JPEGテクスチャ）
