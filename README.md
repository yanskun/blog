# yanskun.com

[yanskun.com](https://yanskun.com) の静的サイト・ブログ。フレームワークを使わず、Markdown から HTML / CSS / Sitemap を生成します。

## Development

```sh
npm install
npm run dev    # http://localhost:3000 でプレビュー & ファイル変更時に自動再ビルド
npm run build  # dist/ に静的ファイルを出力
npm test       # ビルド検証テストを実行
```

## Writing a Post

`content/blog/<slug>.md` を追加します（`.` 始まりのファイルはビルド対象外）。

```md
---
title: 記事タイトル
date: 2026-12-07
tags:
  - Note
---

本文をここに書く。
```

## Deployment (Netlify / Cloudflare Pages)

純粋な静的ファイルを `dist/` に出力するため、Netlify・Cloudflare Pages のどちらでも同じ設定で公開できます。

- **Build command**: `npm run build`
- **Build output directory**: `dist`
