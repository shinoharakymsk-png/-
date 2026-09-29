# プランバ（PLAN-BA）

架空のテレビ・ラジオ・ネット配信番組の企画を投稿・共有し、実写化したメディアも楽しむエンタメアプリです。投稿者は「プロデューサー」、閲覧・応援する人は「視聴者」。

## 起動

```bash
pnpm install
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:3001/api/health
- ローカルSQLite: `data/planba.sqlite`（初回起動時に自動生成、Git管理外）
- 1回のオンエアクリックを1票として保存し、アカウント単位の回数制限はありません。

## 実装済み機能

- 最下部の妄想／実写モード切替（妄想が初期表示）
- テレビ／ラジオ／ネット配信の必須選択付き企画投稿
- カテゴリー、自由入力タグ、キーワードの独立探索（同時クロス検索なし）
- 動画／音声の実写カードとプレイヤー
- 無制限オンエア投票、即時ポイント表示、番組風テロップ演出
- 総合ランキングと時間窓（15分／1時間／6時間）急上昇ランキング

## 技術・DB

React + TypeScript + Vite / Express + SQLite (`better-sqlite3`)。DBスキーマは[`db/schema.sql`](db/schema.sql)、アーキテクチャ・API・運営リスクは[`docs/architecture.md`](docs/architecture.md)。

## 主なAPI

| Method | Path | 内容 |
|---|---|---|
| GET | `/api/health` | ヘルスチェック |
| GET | `/api/meta` | カテゴリー・タグ |
| GET | `/api/programs?mode=dream\|real` | 企画／実写フィード |
| POST | `/api/programs` | 企画投稿 |
| POST | `/api/programs/:id/votes` | 1回=1ポイントの投票 |
| GET | `/api/rankings?windowMinutes=15\|60\|360` | 総合・急上昇ランキング |

## アーキテクチャの選択肢

| 方式 | Tradeoff | コスト／難度 |
|---|---|---|
| ローカルSQLite（現在の選択） | 手早く動き、1台で永続化。公開・複数台運用には別のDB／同期が必要。 | 開発追加費用なし／低〜中 |
| Managed MySQL（初回選択のカードでリソース利用不可） | 管理Previewと共有DBを利用できる設計だが、カードが復旧するまで利用保留。 | サービス条件次第／低〜中 |
| Supabase / Firebase | Auth・Realtimeや外部運用へ拡張しやすいが、アカウント・設定・従量コストが発生。 | 無料枠／従量枠に依存／中 |

## 注意事項

このプロトタイプはローカル利用を想定し、ログイン、ボット対策、投票レート制限を実装していません。公開前に、投票の濫用・SQLiteの単一ホスト制約・DBバックアップ・ユーザー投稿メディアの権利を見直してください。検索・ランキングの基準は初期デモ用であり、実運営時に確定してください。
