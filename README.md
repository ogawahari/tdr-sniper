# ふーっとロウソク (GitHub Pages 配信用ブランチ)

2歳児向け・マイクに「ふーっ」と息を吹きかけてロウソクを消すアプリの**ビルド済み配信物**。
ソースは `ogawahari/AKAtools` の `apps/candle/`。

- 公開 URL: https://ogawahari.github.io/tdr-sniper/
- このブランチへの push で `.github/workflows/pages.yml` が GitHub Pages に配信する
- 更新するときは AKAtools 側で `cd apps/candle && npx vite build --base=./` して `dist/` の中身を置き換える
