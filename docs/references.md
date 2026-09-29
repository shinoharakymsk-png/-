# 外部素材・リンクメモ

## プロトタイプの実写デモ

- [W3Schools HTML Video](https://www.w3schools.com/html/html5_video.asp)：HTML video要素の公式サンプル説明。参照日 2026-09-29。
- [W3SchoolsのサンプルMP4](https://www.w3schools.com/html/mov_bbb.mp4)：PLAN-BAの実写モードで、テレビ／ネット配信向け動画プレイヤーを試すためだけに参照。SandboxからHEAD応答 `200`, `video/mp4` を確認。W3Schools HTML demo video sample（Big Buck Bunny）として画面に表示し、公開運用時は権利確認済みの実制作動画へ置き換える。
- [W3Schools HTML Audio](https://www.w3schools.com/html/html5_audio.asp)：HTML audio要素のコントロール仕様を確認。
- `/public/media/planba-jingle.wav`：外部素材ではなく、プロトタイプ用にコード生成した約5秒の単音ジングル。

## 採用しなかった画像候補

画像検索でマイク／レトロTV／配信スタジオ写真を確認したが、検索結果に表示されたUnsplash+・Vecteezy・Alamy等の利用条件がプロジェクト用途で明確でないためアプリには同梱していない。カードビジュアルはCSSグラデーションと絵文字で構成し、外部画像ライセンスの不確実性を避けた。

## フォント

CSSで[Google Fonts](https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800;900&family=Zen+Kaku+Gothic+New:wght@400;500;700;900&display=swap)を指定。読み込みに失敗した場合はOS標準フォントへフォールバックする。
