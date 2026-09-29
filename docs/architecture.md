# PLAN-BA アーキテクチャとDB設計

## この実装の構成

| 層 | 採用 | 役割 |
|---|---|---|
| UI | React 19 + TypeScript + Vite | 妄想／実写モード、検索、企画投稿、メディア再生、投票演出 |
| API | Express 5 + JSON REST | 企画・メディア・ランキングの読取、企画投稿、オンエア投票 |
| DB | SQLite + better-sqlite3 | ローカル開発用の永続DB。`data/planba.sqlite`（Git管理対象外） |
| 投票記録 | `vote_events` | クリックごとに1イベントをトランザクションで記録。利用者あたりの回数上限なし |
| 集計 | `programs.total_votes` + `vote_events` 時間範囲集計 | 総合ランキングと直近15分／1時間／6時間の急上昇を分離 |

```text
React UI ── same-origin /api ── Express API ── SQLite
  ├─ dream feed / real media
  ├─ independent query OR category OR tag
  ├─ optimistic on-air vote + live ticker
  └─ total / trending ranking
```

開発時はViteが`/api`をローカルAPIへプロキシする。`pnpm dev`でUI（5173）とAPI（3001）を起動。ローカル保存DBはリポジトリへcommitしない。

## データモデル

- `categories(id, name, sort_order)`：カテゴリー辞書。
- `programs(id, title, description, medium, platform, category_id, producer_name, cover_theme, total_votes, created_at, updated_at)`：企画本体。`medium`は`tv` / `radio` / `stream`のいずれか。
- `tags(id, name, normalized_name)`：自由タグ。正規化名を一意にして重複を抑制。
- `program_tags(program_id, tag_id)`：企画とタグの多対多。
- `media_assets(id, program_id, kind, title, url, attribution, created_at)`：実写モードの動画／音声。テレビは動画、ラジオは音声、ネット配信はどちらも許容。
- `vote_events(id, program_id, media_asset_id, created_at)`：クリック1回を1行として保存。誰でも何回でも投票でき、ユーザー別回数制限は設けない。

`programs.total_votes`は投票イベントのトランザクション内でインクリメントし、一覧の高速表示に利用。急上昇は`vote_events.created_at`を時間窓で集計する。カテゴリー・タグ・キーワードはAPIでも同時指定を拒否し、個別探索として維持する。

## API

- `GET /api/health`
- `GET /api/meta`：カテゴリー／利用タグ
- `GET /api/programs?mode=dream|real`：一覧（realはメディア付きに限定）
- `GET /api/programs?category=<id>` **または** `?tag=<tag>` **または** `?q=<keyword>`：探索は一種類のみ
- `GET /api/programs/:id`
- `POST /api/programs`：メディア種別を必須で保存。メディアURL追加時はテレビ＝動画、ラジオ＝音声、ネット配信＝動画／音声を検証。
- `POST /api/programs/:id/votes`：無制限投票。1リクエスト=1ポイント。
- `GET /api/rankings?windowMinutes=15|60|360`

## アーキテクチャ候補

| 選択肢 | トレードオフ | コスト | セットアップ難度 |
|---|---|---|---|
| **ローカル実装（選択済み）**：Vite + Express + SQLite | すぐに動作し、ローカルでDB永続化。単一ホスト向け。複数サーバーでの投票合算、認証、常時公開は別途必要。 | 実装時は追加クラウド費用なし。公開・運用時はホスティング／DB費用が別途発生。 | 低〜中 |
| Manus管理のWeb + Managed MySQL（初回選択後、カードで利用不可） | 共有DBや管理Previewへ接続可能だが、今回の選択カードで`リソースを利用できません`となり利用を保留。 | 利用プラン・公開先に依存。 | 低〜中（初期化カード復旧が必要） |
| Supabase（Postgres / Realtime / Auth） | リアルタイム配信・Authを追加しやすい。外部アカウント／設定と移行が必要。 | free枠／従量枠の上限確認が必要。 | 中 |
| Firebase / Firestore | リアルタイム更新やモバイル連携が容易。NoSQL設計・ルール・ベンダー依存が生じる。 | 利用量に応じた従量課金。 | 中 |

## 運営上の注意

「投票制限なし」はアプリ利用者に対する回数制限を意味する。本プロトタイプではログインも濫用防止レート制限も設定していないため、公開運用時は不正投票、コスト膨張、イベントテーブル増大、単一ホストSQLiteの同時書込限界を監視する。対策を入れる場合も、通常の視聴者に上限を設けず、ボット検知・重複障害処理・集計バッチ化などを別途検討する。

初期実写メディアはプロトタイプ用。音声ジングルは生成音、動画はW3SchoolsのHTML demo video URLを参照する。ユーザー投稿メディアは自身の権利・利用許諾を確認して登録すること。
