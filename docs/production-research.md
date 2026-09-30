# 公開運用の調査メモ（2026-09-30）

このメモはPLAN-BA公開構成を検討した際の公式資料と、確認時点の制約を記録します。価格・無料枠・利用条件は変更されるため、リソース作成時に再確認してください。

## Vercel Hobby

- Vercel Hobbyは個人の非商用プロジェクト向け。公開サービスを商用化する場合はHobbyの利用条件に合わないため、公開先・プランを見直す必要がある。
- Hobbyの利用上限を超えた場合、一般に追加請求ではなく一時停止となり、期間経過後に再利用となる制限がある。
- Source: https://vercel.com/docs/plans/hobby

## Vercel Blob

- Vercel Blobは全プランで利用できる。Hobbyの枠内は無料で、確認時点のHobby枠はストレージ1GB/月、簡易操作10,000回、詳細操作2,000回、転送枠10GB。上限超過時はHobbyでは追加課金されず、Blobを使えなくなる期間がある。
- ブラウザーから署名付きURLで直接アップロードし、Node Functionへ大きなファイル本体を中継しない方式が推奨される。
- 最大単一Blobサイズは5TB。100MB超はmultipart推奨。ユーザー投稿の実装では独自に小さいサイズ上限を設ける。
- Source: https://vercel.com/docs/vercel-blob/usage-and-pricing
- Upload guide: https://vercel.com/docs/vercel-blob/vercel-signed-urls
- Client upload: https://vercel.com/docs/vercel-blob/client-upload

## Neon（Vercel Marketplace）

- Vercel Postgresは廃止され、VercelはMarketplace経由で外部Postgres（Neon等）を接続する形。
- Neon Freeの確認時点の表示には、プロジェクトごとの月100 CU-hours、0.5GBストレージ等がある。上限・提供形態は変わるため、作成時にFree planと請求挙動を確認する。
- Marketplace経由でNeon新規アカウントを作ると、料金請求はVercel管理となる。Freeの範囲だけを選択し、有料プランへの変更は行わない。
- Sources: https://vercel.com/docs/postgres ; https://vercel.com/marketplace/neon ; https://neon.com/pricing

## Vercelでのアプリ構成

- ExpressアプリはVercel向けにdefault exportで公開できる。Vite SPAは静的出力を配信し、APIは同一オリジンのFunctionへ流す。Vercel Functionsのローカルファイル／SQLiteを本番永続ストレージとして扱わない。
- Sources: https://vercel.com/docs/frameworks/backend/express ; https://vercel.com/docs/frameworks/frontend/vite

## 現在のプロジェクト固有状況

- PLAN-BAはReact/Vite + Express + better-sqlite3。現行のSQLiteはローカル保存で、本番Vercelの永続DBとしては使用不可。
- Vercel接続チームはHobby。確認時点でPLAN-BA向けVercelプロジェクト、Marketplace設定、Blobストア、DB用環境変数は見つからなかった。
- Google Workspaceは今回・今後のアプリ管理では使用しない。
