# プランバ（PLAN-BA）

架空のテレビ・ラジオ・ネット配信番組の企画を投稿・共有し、実写化した動画・音声・画像も楽しむエンタメアプリです。投稿者は「プロデューサー」、閲覧・応援する人は「視聴者」です。

## ローカル起動

```bash
pnpm install
pnpm dev
```

- Web: <http://localhost:5173>
- API: <http://localhost:3001/api/health>
- ローカルDB: `data/planba.sqlite`（自動生成・Git管理外）
- ローカルアップロード: `data/uploads/`（自動生成・Git管理外）
- ローカル開発ではSQLiteを使います。`DATABASE_URL`を設定した場合はNeon PostgreSQLを使います。

## 機能

- ヘッドメニュー：検索、すべて、ランキング、カテゴリー、その他、任意ログイン、企画投稿。
- ページ末尾の妄想／実写モード切替。妄想モードが初期表示です。
- テレビ／ラジオ／ネット配信から1つ選ぶ企画投稿、自由タグ、カテゴリー追加。
- 任意サムネイル画像と、最大6件の画像・動画・音声アップロード。
- テレビ＝動画、ラジオ＝音声、ネット配信＝動画または音声。画像は全種別に追加できます。
- カテゴリー、タグ、キーワードは互いに解除される独立探索です。
- 1クリック=1ポイントの無制限オンエア投票、楽観更新、番組風テロップ。
- 総合・急上昇・本日・週間・月間・新着の6ランキング。
- 表示名とパスワードだけの任意アカウント。閲覧・投稿・投票はログイン不要。

## 公開候補（無料枠）

Vercel + Neon Free + Vercel Blob Freeの構成を用意しています。Vercel Functionのファイルシステムは永続化されないため、本番APIはNeon、公開メディアはBlobを使います。公開前にVercelでプロジェクト、Postgres接続、Blobストアを用意し、`DATABASE_URL`と`BLOB_READ_WRITE_TOKEN`を安全に環境変数へ接続してください。Google Workspaceは使用しません。

**無料枠は容量・実行量・転送量に上限があります。** Hobbyの利用条件、料金、各サービスの無料枠は変更されるため公開時に公式ページを確認してください。本実装では有料化・支払いを行いません。上限を超えても無料で無期限に運営できる保証はありません。詳細は[`docs/production-research.md`](docs/production-research.md)と[`docs/architecture.md`](docs/architecture.md)を参照してください。

## データ設計

- SQLite: [`db/schema.sql`](db/schema.sql)
- PostgreSQL: [`db/schema.postgres.sql`](db/schema.postgres.sql)
- アーキテクチャ・API・運営制約: [`docs/architecture.md`](docs/architecture.md)

## 主なAPI

| Method | Path | 内容 |
|---|---|---|
| GET | `/api/health` | ヘルスチェック |
| GET | `/api/meta` | カテゴリー・タグ |
| GET | `/api/programs?mode=dream\|real` | 企画・実写フィード |
| POST | `/api/programs` | 企画投稿 |
| POST | `/api/categories` | カテゴリー追加 |
| POST | `/api/programs/:id/votes` | 1回=1ポイント、回数制限なし |
| GET | `/api/rankings?windowMinutes=15\|60\|360\|1440` | 6種類のランキング |
| GET/POST | `/api/auth/*` | 任意ログイン |

## ファイルサイズと注意

- サムネイル5MB、実写画像10MB、動画・音声100MBまで。企画あたり最大6件。
- 本番アップロードは公開Blobストアに保存され、誰でもファイルURLで再生できる場合があります。
- ご自身が投稿・公開する権利を持つファイルのみアップロードしてください。
- パスワード再設定、投稿削除・通報・モデレーション機能は未実装です。公開後に不適切投稿へ対応するには運営ルールと管理機能の追加が必要です。
