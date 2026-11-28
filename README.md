# 0120’ Dialogue OS Ver.11.1 通信診断・安全対策版

## アップデート内容
- Ver.11.0の研究・履歴機能とVer.10系の外観を維持
- バックエンド接続診断（GET /health、タイムアウト、HTTP/CORSエラーの表示）
- AI送信時のHTTPコード・原因・リクエストID表示
- 送信用URLの形式チェック
- サーバーは DIALOGUE_ACCESS_TOKEN による認証必須（24文字以上）
- IP単位の簡易レート制限、起動あたりの呼び出し制限、秘密情報の非表示ログ
- `/health` と `/diagnostics` で機能状態を返す（秘密情報の値は返さない）

## GitHub Pages更新（必ず2ファイルとも更新）
1. ZIPの `index.html` と `server.mjs` を、既存GitHubリポジトリのルートへ同名で上書きアップロード。
2. GitHub Pagesは `index.html` を配信。RenderはGitHub更新時に `server.mjs` を自動デプロイ（自動デプロイ有効の場合）。
3. Renderのサービスが Live であることを確認する。

## Renderの環境変数
- `ALLOWED_ORIGIN` = `https://0111takuan-lab.github.io` （末尾スラッシュなし）
- `MODEL` = 利用可能なAPIモデルID（例：`gpt-4.1-mini`）
- `OPENAI_API_KEY` = サーバーだけに保存するAPIキー（ChatGPTの契約とは別）
- `DIALOGUE_ACCESS_TOKEN` = **新規作成する24文字以上のランダムな秘密の文字列**（APIキーとは違う値）
- `MAX_AI_REQUESTS_PER_BOOT` = 例 `20` （任意、再起動でカウントはリセットされます）

**重要：既存のバックエンドを認証付きに変更します。新しいserver.mjsとindex.htmlを同時に置き換え、RenderにDIALOGUE_ACCESS_TOKENを設定するまでAI送信はできません。旧版のAI送信機能はトークン非対応です。**

## iPhoneからの接続
1. `https://0111takuan-lab.github.io/0120-dialogue-os/` を開く。
2. 動作モードを「AIバックエンド」にし、「AI接続設定」を開く。
3. URLに `https://zero120-dialogue-os.onrender.com` を入力。
4. 「接続を診断する」でサーバー接続だけ先に確認する。
5. 接続トークンに、Renderの DIALOGUE_ACCESS_TOKEN と**同じ秘密の値**を入力。APIキーを入力しない。
6. 外部送信に同意し、短いメッセージを送信。トークンはページ再読み込みで消えます。

## セキュリティ・検証上の限界
- 認証トークンは利用者端末の入力欄からリクエストに送信されます。GitHubのコード・公開ページ・URL・スクリーンショットには絶対に書き込まないでください。
- 単一トークン方式は個人の非公開テスト向けであり、多数の一般ユーザーに公開する仕組みではありません。実公開にはログイン認証、ユーザー別クォータ、監視と課金上限が別途必要です。
- IP制限と呼び出し回数制限は暫定的なものです。Renderの再起動でリセットされるため、OpenAI API側でも利用上限を設定してください。
- `aiEnabled: true` は環境変数が登録されていることのみ示し、API課金や応答成功は保証しません。
- 実際のiPhone Safari・Render・OpenAI APIでの通信はこの生成環境では未検証です。
- 自動ステージ提案は依然としてキーワード方式であり、心理状態の推定でも研究上の有効性の証明でもありません。
