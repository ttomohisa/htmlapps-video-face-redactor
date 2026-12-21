# GitHub Pages公開ガイド

このリポジトリでは、完全内包版のVideo Face RedactorをGitHub Actionsで生成し、`dist/` をGitHub Pagesへ自動公開します。

公開URL：

```text
https://ttomohisa.github.io/htmlapps-video-face-redactor/
```

## 1. 最初にGitHub Pagesを有効にする

1. GitHubでこのリポジトリを開きます。
2. **Settings -> Pages** を開きます。
3. **Build and deployment** の **Source** で **GitHub Actions** を選択します。

ビルドで生成した `dist/` をPages用の成果物として公開します。ブランチのルートや `docs/` を直接公開するとビルド処理が行われません。

## 2. デプロイする

`main` にプッシュするか、**Actions → Deploy standalone app to GitHub Pages → Run workflow** で `main` を指定します。

1. ソースをチェックアウトし、利用可能なら固定版MP4Box.jsのキャッシュを復元してリポジトリ検査を実行します。
2. `dist/index.html` と `dist/index.self-extract.html` をビルドし、生成物のテストと自己解凍版を展開したHTMLの一致確認を行います。
3. Pagesが有効なら `dist/` をPages用成果物としてアップロードし、`github-pages` 環境へデプロイします。

Pagesがまだ有効になっていない場合でもビルド自体は成功扱いとし、公開だけをスキップしてActionsの概要に設定手順を表示します。

## 3. 公開を確認する

Deployジョブが成功したら次を開きます。

```text
https://ttomohisa.github.io/htmlapps-video-face-redactor/
```

**使い方と注意事項 → アプリ情報** でバージョンと生成日時（UTC）を確認します。GitHub Pages版は最初のHTMLだけGitHubから取得します。ユーザーが選択した動画はその後ブラウザ内で処理され、アプリから外部へアップロードされません。

## 更新の流れ

通常は変更を `main` へプッシュするだけです。Pages用ワークフローがソースと固定依存からHTMLを再生成するため、`dist/index.html` を手動でコミットする必要はありません。

プルリクエストでは [ビルド検証](../.github/workflows/build-standalone.yml) を行います。同一リポジトリから `main` に向けたPRでは [一時プレビュー](PR_PREVIEW_SECURITY.md) も生成します。

## GitHub Releaseの確認

`main` へのプッシュで [リリース用ワークフロー](../.github/workflows/release.yml) も起動します。新しい安定版の場合はビルド検証後にマージ後のコミットへタグを付け、2つのHTMLと2つのマニフェストを公開します。同じバージョンのReleaseがすでにあってもPagesは更新されます。公開状況は [リリース手順](../README.ja.md#タグとgithub-releaseの自動作成) と [実行履歴](https://github.com/ttomohisa/htmlapps-video-face-redactor/actions/workflows/release.yml) で確認してください。

## トラブルシューティング

### PagesのURLが404になる

- **Settings -> Pages -> Source** が **GitHub Actions** になっているか確認します。
- **Deploy standalone app to GitHub Pages** が成功しているか確認します。
- 初回公開直後は少し待ってから再読み込みします。

### `configure-pages` でPagesサイトが存在しないエラーになる

最初に **Settings -> Pages -> GitHub Actions** を一度設定し、その後ワークフローを再実行してください。このリポジトリの公開ワークフローは、`configure-pages` より前にPagesの有効状態を確認するため、未設定でもビルドそのものは失敗しません。

### 依存ファイルの取得で失敗する

ビルド時には `dependencies.json` で固定したMP4Box.jsを取得します。一時的な通信エラーの場合はActionsから再実行してください。
