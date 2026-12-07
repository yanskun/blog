# yanskun.com

[yanskun.com](https://yanskun.com) の静的サイト。フレームワーク・ビルドステップ・外部パッケージ依存なしの HTML / CSS で構成しています。

過去のブログ記事の原稿は `content/blog/` にアーカイブとして残しています（配信対象外）。

## Development

```sh
npm run dev   # http://localhost:3000 で public/ をプレビュー
npm test      # 静的ファイルの検証テストを実行
```

## Deployment (Netlify / Cloudflare Pages)

`public/` をそのまま配信するだけで公開できます（ビルドコマンド不要）。

- **Build command**: （空）
- **Build output directory**: `public`
