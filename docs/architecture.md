# PLAN-BA システムアーキテクチャとDB設計

## 1. 構成

| 層 | 開発 | 公開候補 | 役割 |
|---|---|---|---|
| UI | React + TypeScript + Vite | Vercel静的配信 | 妄想／実写モード、検索、投稿、投票演出、ランキング |
| API | Express 5 / JSON REST | Vercel Node Function (`api/[...path].ts`) | 投稿・カテゴリ・メディア・ランキング・任意アカウント |
| DB | SQLite + `better-sqlite3` | Neon PostgreSQL (`DATABASE_URL`) | 企画、カテゴリー、タグ、メディア参照、投票イベント、アカウントとセッション |
| ファイル | `data/uploads/` | Vercel Blob（public） | ブラウザーから署名トークン経由で直接アップロード |
| 認証 | same-origin HttpOnly cookie | same-origin Secure cookie | 表示名＋パスワードの任意アカウント。閲覧・投票・投稿はログイン不要 |

```text
Vite SPA ── same-origin /api/* ── Express ── SQLite (local) / Neon Postgres (Vercel)
    │                                  ├─ category / independent filters
    │                                  ├─ 6 ranking windows / unlimited vote events
    └─ Blob client upload ── signed token endpoint ── public Vercel Blob
```

Vercelへコードを接続しただけでは永続DBとBlobストアは作られません。`DATABASE_URL` と Blob の `BLOB_READ_WRITE_TOKEN` を本番環境に安全に接続するまで、アプリを永続公開できません。Vercel FunctionのローカルファイルやSQLiteは本番保存に使いません。

## 2. データベース

PostgreSQL本番定義は[`db/schema.postgres.sql`](../db/schema.postgres.sql)、ローカルSQLite定義は[`db/schema.sql`](../db/schema.sql)。既存SQLiteは起動時に `thumbnail_url` と画像メディアの対応を追加し、既存投票と企画を保持します。

| テーブル | 役割 |
|---|---|
| `categories` | 追加できるカテゴリー辞書と表示順 |
| `programs` | 番組企画、必須メディア種別、任意サムネイル参照、累計視聴率 |
| `tags` | 自由入力タグと正規化名 |
| `program_tags` | 企画とタグの多対多 |
| `media_assets` | 実写モードで表示する画像・動画・音声の公開URLと種類 |
| `vote_events` | 1クリック=1行の投票イベント。認証ユーザーによる投票上限なし |
| `users` | 一意な正規化表示名、公開表示名、scryptパスワードハッシュ |
| `sessions` | SHA-256でハッシュ化したHttpOnlyセッションcookie、期限 |
| `app_meta` | 初回デモデータ投入のマーカー |

`programs.total_votes`はイベントの保存と同一トランザクション内で加算。ランキングは総合・急上昇（選択した15分/1時間/6時間/24時間）・本日（直近24時間）・週間（7日）・月間（30日）・新着。SQLiteとPostgreSQLで同じREST JSON shapeを返します。

カテゴリー／タグ／キーワードはUI上で互いの選択を解除する独立探索です。UIでは複数種類を一度に重ねません。

## 3. メディア投稿・公開範囲

- サムネイル画像：任意、画像形式のみ、最大5MB。
- 実写メディア：任意、最大6ファイル。画像は10MB、動画／音声は各100MBまで。
- テレビ企画は動画、ラジオ企画は音声、ネット配信は動画または音声。いずれにも画像を追加できます。
- 開発時はmultipartで`data/uploads/`へ保存。本番はVercel Blobの署名付きクライアントアップロードを使用し、大容量ファイルをFunctionへ中継しません。
- Blobをpublicアクセスで使うとURLを知る人が再生できます。公開してよい内容と利用権のあるファイルだけを投稿してください。

## 4. アカウントと投票

登録にメールアドレスは不要。3〜24文字の表示名と10文字以上のパスワードで、任意に登録・ログインできます。パスワードはscryptでハッシュ化し、生パスワードは保存しません。パスワード再設定・アカウント削除・投稿者認証済み表示は未実装です。

ログインは企画投稿者名の利便性のための任意機能です。閲覧・投稿・オンエア投票にログインを要求せず、1回のクリックにつき1ポイントを加算します。従って、無制限投票は維持されますが、スパム防止・ボット検知は含みません。

## 5. API

| Method | Path | 内容 |
|---|---|---|
| GET | `/api/health` | 接続確認 |
| GET | `/api/meta` | カテゴリー・人気タグ |
| GET | `/api/programs?mode=dream\|real` | 企画一覧、`real`はメディア付きを返す |
| GET | `/api/programs/:id` | 企画詳細 |
| POST | `/api/programs` | メディア種別必須の企画登録。投稿者アップロード済みURLのみ受理 |
| POST | `/api/categories` | カテゴリー追加 |
| POST | `/api/uploads` | 開発環境のみのローカルアップロード |
| POST | `/api/blob-upload` | 本番用Blob署名アップロード |
| POST | `/api/programs/:id/votes` | 1クリック=1無制限ポイント |
| GET | `/api/rankings?windowMinutes=15\|60\|360\|1440` | 6種類のランキング |
| GET | `/api/auth/me` | 現在のセッション |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | 任意アカウント操作 |

## 6. 無料運営方針と限界

- 選択中のVercelチームはHobby。確認時点の公式情報ではHobbyは個人の非商用利用向け。無料枠上限を超えるとサービス停止があり得ます。商用利用の条件に合うか、公開前に公式条件を再確認します。
- Neon FreeとVercel Blob Freeは初期費用ゼロの候補。ただし保存量・実行時間・転送・操作回数に上限があり、無期限・無制限の運営を保証しません。無料枠を超えた場合に自動で有料化せず、利用停止またはサイトの一部機能停止を選びます。
- 課金の有効化、カード入力、有料プラン移行は行いません。無料枠内に留めるには、アプリ運営者側で公開内容・悪用・容量・運営条件を時々確認する必要があり、「何もしなくても完全に無期限運営」は無料公開サービスでは保証できません。
- 無制限投票は無料DBのイベント保存量を増やします。負荷・濫用が無料枠を脅かす場合、投票は維持したまま集計最適化や公開ルール見直しが必要です。

費用枠やアカウント条件の出典は[`docs/production-research.md`](production-research.md)。
