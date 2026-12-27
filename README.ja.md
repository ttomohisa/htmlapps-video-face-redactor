# Video Face Redactor / 動画顔ぼかし

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-video-face-redactor/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-video-face-redactor/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-video-face-redactor/)

[English README](README.md)

動画内の顔を自動で見つけ、**モザイク / ぼかし / 塗りつぶし / 絵文字**で隠してMP4へ保存できる、プライバシー重視の単一HTMLアプリです。

選択した動画はサーバーへアップロードせず、顔検出・確認と修正・マスク処理・動画の書き出しまでブラウザ内で行います。H.264/AVC動画に加え、ブラウザ・端末が対応している場合はH.265/HEVC動画も読み込めます。

## 🚀 デモ

### [GitHub PagesでVideo Face Redactorを開く](https://ttomohisa.github.io/htmlapps-video-face-redactor/)

GitHub Pagesから最初のHTMLを読み込んだ後、動画の解析・顔検出・確認と修正・マスク処理・MP4書き出しは端末内で行われます。選択した動画がアプリからサーバーへアップロードされることはありません。

H.265/HEVC入力はブラウザ・OS・端末の対応状況に依存し、動画を選択したときにアプリが自動確認します。

[![動画顔ぼかしでサンプル動画の顔にマスクをかけて確認する画面](assets/screenshot.png)](https://ttomohisa.github.io/htmlapps-video-face-redactor/)

## 主な機能

- 動画を読み込むと顔検出を自動開始
- YuNet + ONNX Runtime Webによる端末内の顔検出
- 再解析時は **1 / 2 / 5 / 10回/秒** から顔を探す細かさを選択
- 最後の1コマも追加で確認し、動画末尾の顔漏れを抑制
- 元動画の縦横比を保った顔解析でマスク位置のズレを低減
- **1コマ前 / 1コマ次** と0.25倍・0.5倍・等倍の再生による確認・編集
- 要確認の場面の進捗表示と、削除したマスクの復元
- 実際の動画フレーム時刻に合わせた正確な1コマ確認
- 位置がずれた場面だけ **この場面の顔を探し直す** で修正
- モザイク / ぼかし / 塗りつぶし / 絵文字
- 顔の端まで隠すための余白調整
- 自動検出で見つからなかった顔への手動マスク
- 手動マスクの時間を **1コマ / 前後1秒 / 前後3秒 / 前後5秒 / 動画全体** から選択
- 手動マスクごとに、動きに合わせる / 同じ位置のままを選択
- 元解像度 / 1080p / 720pで書き出し
- 書き出すMP4のファイル名を指定可能
- 書き出したMP4をアプリ内で再生し、同じファイルを再保存
- 対応するAAC音声は無変換で引き継ぎ
- 1つのHTML内で日本語・英語を切り替え
- Safe Area対応のスマートフォン固定ボトムナビ
- スマートフォンでは顔検出の進捗を動画プレビュー上に表示
- SVG faviconをHTML内に埋め込み
- `connect-src 'none'` で実行時ネットワーク通信を遮断
- 単一HTML + 自己解凍HTMLを生成可能

> 顔検出・追跡は完全ではありません。共有する前に、書き出した動画を最初から最後まで必ず確認してください。

## すぐに使う

### Webで使う

[GitHub Pagesのデモを開く](https://ttomohisa.github.io/htmlapps-video-face-redactor/)だけで利用できます。インストールやアカウント登録は不要です。

### ダウンロードしてオフラインで使う

1. [最新のGitHub Release](https://github.com/ttomohisa/htmlapps-video-face-redactor/releases/latest) を開き、**Assets** から **video-face-redactor.html** を保存します。
2. WebCodecsとgzip展開に対応したブラウザで、保存したHTMLを開きます。初期表示は日本語です。右上の **EN** で英語に切り替えられます。
3. **使い方と注意事項 → アプリ情報** でバージョン、生成日時（UTC）、ライセンスを確認できます。画面が広い場合はフッターにもバージョンが表示されます。

顔検出モデルとライブラリはHTMLに含まれます。アカウント登録、インストール、ローカルサーバーは不要です。少し小さい **video-face-redactor.self-extract.html** はブラウザ内で同じアプリを展開します。どちらか1ファイルで動作します。端末でローカルHTMLを開けない場合はHTTPSのデモをお試しください。

## 使い方

1. **動画を選択** でMP4 / MOVを開きます。プレビューに動画をドロップしても開けます。
2. 動画を読み込むと顔検出が自動で始まります。進捗はプレビュー上にも表示されます。
3. **確認・編集** で再生・コマ送りできます。一覧の区間、タイムラインの印、または **要確認の場面へ** を選ぶと、その場面で一時停止して対象に枠が付きます。再生速度を0.25倍や0.5倍にすると、一瞬だけ映る顔も確認しやすくなります。
4. マスク位置がずれている場面では動画を止め、**この場面の顔を探し直す** を使います。
5. **隠し方** からモザイク / ぼかし / 塗りつぶし / 絵文字を選びます。
6. 顔の端が見える場合は **隠す範囲の余白** を広げます。小さな顔や絵文字の隙間には特に注意してください。確実に覆いたい場合は **塗りつぶし** を選び、顔全体を覆うように余白を取ります。
7. 見落とした顔は、再生ボタンの横の **＋ 手動で隠す** を押して囲みます。時間や動き方は **隠し方 → 手動マスクの設定** で変更できます。**位置を固定** は指定した区間全体を同じ位置で隠します。**動きに合わせる** では、別のコマで枠を動かすと、調整した位置の間を自動で移動します。
8. **保存** を選び、ファイル名、解像度、画質、音声を設定します。PCではプレビュー横、スマートフォンでは画面下にあります。
9. **書き出すマスクの確認** で、有効なマスクの数、無効なマスク、一瞬だけ検出した候補と確認の進捗を確認します。同じ人が複数の区間に分かれて数えられることがあります。マスクや要確認の数が0でも、すべての顔を隠せたことを意味しません。
10. 書き出し開始時のマスクと効果がMP4全体に適用されます。有効なマスクが0件なら **顔を隠さずに書き出す** を選び、確認して続行します。全体の再解析に失敗した場合は、再実行してください。
11. 完了後に **書き出したMP4を確認** を選び、共有前に映像と音声を最後まで確認してください。**もう一度保存** で同じファイルを再保存できます。再生速度は保存する動画に影響しません。音声は等倍で確認してください。

### 確認の進捗と削除の取り消し

- 顔が隠れていることを確認し、**確認済みにして次へ** を押すと、未確認の区間に進みます。最後の区間では **確認済みにする** を押します。再確認するには一覧から区間を選び **未確認に戻す** を押します。
- 一瞬だけ検出した候補は **この顔を隠す** か **候補から外す** で確認済みに数えます。進捗は要確認の区間と候補が対象です。全件確認した後も、検出されなかった顔がないか動画全体を確認してください。
- 隠し方や余白を変えると、確認済みのマスクは未確認に戻ります。顔を探し直した場面も再確認してください。
- **マスク一覧 → 元に戻す** または **Ctrl+Z**（Macは **⌘Z**）で、個別削除・候補の除外・自動検出の一括削除を直近20回まで取り消せます。動画の変更や顔の再検出で履歴は消えます。
- プレビューできるのは直前に書き出したMP4です。書き出し開始後の編集を含めるには、もう一度書き出してください。次の書き出しを始めるか動画を変更すると、前のプレビューは消えます。

### スマートフォンでの操作

画面幅600px以下では、画面下に固定ナビを表示します。

- **動画** — 動画の選択・入れ替え
- **顔検出** — 顔を探す設定・再解析
- **確認・編集** — 再生、1コマ確認、位置修正
- **隠し方** — モザイク / ぼかし / 塗りつぶし / 絵文字、手動マスク
- **保存** — ファイル名・画質・書き出し

スマートフォンでは、**確認・編集** でマスク一覧を、**隠し方** で効果と余白を表示します。プレビュー内の **− / ＋** でも余白を微調整できます。

## 対応形式

### 読み込み動画

| 映像 | 対応状況 |
| --- | --- |
| H.264 / AVC (`avc1.*`, `avc3.*`) | その動画をブラウザが再生処理できる場合に対応 |
| H.265 / HEVC (`hvc1.*`, `hev1.*`) | ブラウザ・OS・端末がWebCodecsのHEVCデコードに対応している場合に対応 |
| AV1 / VP9 | v1では非対応 |

Pixelで撮影した動画に見られる `hvc1.1.6.L123` のようなHEVC動画も、現在のブラウザ・端末がHEVCデコードに対応していれば利用できます。動画を選んだときに、この端末で開けるかを自動確認します。

映像の並べ替えによる開始時刻のずれを補正する一般的なMP4には対応しています。動画編集アプリによっては、切り取った映像をファイルに残し、再生区間の指定だけで非表示にする場合があります。指定区間を安全に再現できない場合は書き出しを止めます。必要な区間だけを新しいMP4に再エンコードし、そのファイルを開き直してください。

### 書き出し動画

書き出しは **H.264 MP4** です。入力がH.265/HEVCでも、出力はH.264へ変換します。

選択した解像度でこのブラウザ・端末がH.264を書き出せるかを自動確認し、対応していない場合は書き出しを有効にしません。

### 音声

音声を残す設定では、先頭の音声トラックが対応するAACなら再圧縮せずにコピーします。`mp4a` と表示されても、音声がMP3の場合があります。非対応の形式や時間情報の場合は警告を表示し、音声なしで書き出します。保存後のプレビューでも音声の有無を確認できます。声や周囲の音から個人を特定できる場合は、音声をオフにしてください。

## タグとGitHub Releaseの自動作成

1. [app.config.json](app.config.json) の `version` に未使用の安定版番号（メジャー.マイナー.パッチ）を指定し、[変更履歴](CHANGELOG.md) を更新して、リポジトリ直下のHTMLをビルドします。
2. `main` へのマージで [Publish versioned GitHub Release](.github/workflows/release.yml) が起動します。リポジトリ検査、通常版と自己解凍版のビルド、生成物のテストが通ると、マージ後のコミットに `v<バージョン>` タグが付き、リリースノート付きで公開されます。
3. [Releases](https://github.com/ttomohisa/htmlapps-video-face-redactor/releases) で `video-face-redactor.html`、`video-face-redactor.self-extract.html`、`dependency-manifest.json`、`self-extract-manifest.json` の4点を確認します。最後のファイルには、HTMLのビルド時の名前がそれぞれ `index.html`、`index.self-extract.html` と記録されています。

同じバージョンのReleaseがある場合は公開をスキップします。タグだけが存在する場合は処理を停止するので、タグの参照先を確認してください。ビルド失敗後は `main` で同じワークフローを再実行できます。GitHub Pagesの公開は別のワークフローで行います。

## GitHub Pagesで公開する

このリポジトリでは、単一HTMLをビルドして `dist/` をGitHub Pagesに自動公開します。

1. 最初に **Settings -> Pages -> Build and deployment -> Source** で **GitHub Actions** を選択します。
2. `main` へプッシュするか、Actions画面から **Deploy standalone app to GitHub Pages** を手動実行します。
3. リポジトリ検査と単一HTMLの再ビルド後、`dist/` がPagesへ公開されます。
4. 成功後は <https://ttomohisa.github.io/htmlapps-video-face-redactor/> で利用できます。

Pagesがまだ有効になっていない場合でも、ワークフローはアプリのビルドまでは行い、公開だけをスキップしてActionsの概要に設定手順を表示します。

詳しい設定とトラブルシューティングは [GitHub Pages公開ガイド](docs/GITHUB_PAGES.ja.md) を確認してください。

## 開発とビルド

```text
.
├─ src/index.template.html          # アプリ本体と内包ランタイム（一部はビルド時に組み込み）
├─ src/embedded/ort-wasm-gzip.part*.b64 # ビルド時に結合する固定版WASM分割データ
├─ app.config.json                  # アプリ情報・出力設定
├─ dependencies.json                # 固定版MP4Box.jsの情報
├─ build-standalone.bat             # Windows用ビルド入口
├─ build-standalone.ps1             # 単一HTML生成処理
├─ scripts/
│  ├─ build-self-extract.ps1        # 自己解凍HTML生成
│  ├─ check-repository.ps1          # リポジトリ検査
│  ├─ test-artifacts.cjs           # 生成物の回帰テスト
│  └─ verify-self-extract.ps1       # 自己解凍版の検証
├─ dist/index.html                  # 生成される単一HTML
├─ dist/index.self-extract.html     # 生成される自己解凍版
├─ video-face-redactor.html         # リポジトリ直下にも生成する単一HTML
├─ docs/
│  ├─ GITHUB_PAGES.md               # GitHub Pages設定・トラブルシューティング
│  └─ GITHUB_PAGES.ja.md            # 日本語のPages公開ガイド
└─ .github/workflows/
   ├─ build-standalone.yml          # push / Pull Request時のビルド検証
   ├─ release.yml                   # タグとGitHub Releaseを作成
   └─ deploy-pages.yml              # dist/をGitHub Pagesへ自動公開
```

### Windowsでビルド

```bat
build-standalone.bat
```

初回だけ `dependencies.json` で固定した **MP4Box.js 2.4.1** を取得し、`vendor/` にキャッシュします。

依存ファイルを再取得する場合：

```powershell
.\build-standalone.ps1 -RefreshDependencies
```

自己解凍版を生成しない場合：

```powershell
.\build-standalone.ps1 -SkipSelfExtract
```

ビルド処理は以下を自動で行います。

- 固定版MP4Box.js 2.4.1のESMファイルを、未取得時だけダウンロード
- MP4Box.jsをgzip圧縮してからBase64で単一HTMLへ内包
- ONNX Runtime WebのJavaScript、WASM、YuNetモデルをgzip圧縮した状態でHTMLへ内包
- 依存ファイルの未置換プレースホルダーを検査
- 実行時の外部 `<script src="https://...">` が残っていないことを検査
- 元URL、ファイルサイズ、SHA-256を `dist/dependency-manifest.json` に記録
- `dist/index.html` を生成
- `dist/index.self-extract.html` を生成
- リポジトリ直下に `video-face-redactor.html` も生成

Python、Node.js、ローカルWebサーバーは必要ありません。

## 処理の流れ

```text
MP4 / MOV
   ↓
MP4Box.js
   ↓
H.264 / H.265 の動画データ
   ↓
ブラウザの動画デコード
   ↓
各フレーム
   ├─ YuNetで顔検出 → 顔位置をつなぐ → 確認・手動修正
   └─ Canvasで顔を隠す → H.264へ再エンコード
                                      ↓
対応するAAC音声 ─────── そのままコピー ─┤
                                      ↓
                                  MP4Box.js
                                      ↓
                                     MP4
```

## プライバシーと通信防止

生成した単一HTMLには、顔検出と動画処理に必要な実行データを内包します。

- 選択した動画はブラウザ内で処理
- 動画・音声をサーバーへアップロードする処理なし
- YuNetモデル、ONNX Runtime Web JavaScript、ONNX Runtime WebAssemblyをHTMLへ内包
- MP4Box.jsもビルド時にHTMLへ内包
- `connect-src 'none'` を含むContent Security Policyで実行時通信を遮断
- 生成済みアプリの実行中はCDNへ接続しない

ビルド時には固定依存ファイルの取得でネットワークを使用する場合がありますが、これは動画処理時の通信とは別です。

## 制限事項

- 顔検出・追跡は完全ではありません。速い動き、顔の一時的な隠れ、極端な角度、とても小さい顔では見逃しや位置ずれが起きる場合があります。
- H.265 / HEVC入力は、ブラウザ・OS・端末側の対応状況に依存します。
- 入力がHEVCでも、書き出しはH.264 MP4です。
- AACのコピーには対応する時間情報が必要です。エンコーダー遅延を補正する編集情報に対応した音声は、先頭の遅延分も含めて元の圧縮データを保持します。詳細は [音声の時間情報](APP_SPEC.md#audio-timeline-safety) を参照してください。
- 出力はfragmented MP4です。ツールによってはフレーム数が空欄になったり、元の音声の長さが表示されたりします。検証にはフラグメント対応のツールを使ってください。
- 長時間動画や4K動画では、MP4完成まで圧縮済みデータや書き出し結果をメモリに保持するため、メモリ使用量が増えます。
- 特殊なMOV構成や回転情報の組み合わせは、今後の互換性改善対象です。
- 書き出した動画は、共有前に必ず最初から最後まで確認してください。

## 使用ライブラリ

| ライブラリ / モデル | バージョン | ライセンス | 用途 |
| --- | ---: | --- | --- |
| ONNX Runtime Web | 1.27.0 | MIT | ブラウザ内でYuNetを実行 |
| YuNet顔検出モデル | 2023mar | MIT | 顔検出 |
| MP4Box.js | 2.4.1 | BSD-3-Clause | MP4/MOVの読み込み、動画データ抽出、MP4生成 |
| WebCodecs | ブラウザAPI | — | 動画のデコードとH.264エンコード |

第三者ライブラリの詳細は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を確認してください。

## 回帰テスト

Node.js 22以降で `node --test tests/*.test.cjs tests/*.test.mjs` を実行します。`scripts/check-repository.ps1` でも主要な検査を実行できます。テストでは合成した映像データ、AACのテスト用ファイル、配布HTMLから復元したMP4Box.jsを使用します。FFmpegや追加のコーデックは不要です。

完全ビルド後に `node scripts/test-artifacts.cjs` を実行すると、テンプレート、リポジトリ直下のHTML、`dist/index.html`、自己解凍版の展開結果を検査し、配布するHTMLがバイト単位で一致するか確認できます。PRプレビューでは自己解凍版を省くため、`--without-self-extract` を指定します。

ブラウザで検証する場合はPlaywright 1.58.2とChromiumを用意します。ビルド後に `node scripts/mobile-layout.browser.cjs` で起動、ライセンス表示、ぼかし、画面幅ごとのレイアウトを確認します。H.264のWebCodecsに対応した環境では `node scripts/review-export.browser.cjs` で同梱動画を使い、MP4のダウンロードと再生まで確認できます。

## コントリビューション

バグ報告や機能提案はGitHub Issuesからお願いします。

## ライセンス

Copyright © 2026 Tomohisa Takagi

このプロジェクトは [MIT License](LICENSE) で公開されています。

## バージョンとライセンス

ヘルプの「アプリ情報」で、このファイルの版、生成日時（UTC）、本体のライセンス全文とソースコードの入手先を確認できます。画面幅が820px以下のときも同じ場所から開けます。「バージョン情報をコピー」に含まれるのは公開ビルド情報だけです。入力内容やファイル名は含みません。同梱ソフトウェア・素材の利用条件は、各項目の原文と帰属表示をご確認ください。

## v1.1.1

余白・隠し方・隠す時間・顔の移動への追従について、操作グループの読み上げ名を日本語と英語で切り替えます。

## v1.1.2

変更先の動画を開いて編集できるか確かめてから切り替えます。読み込みに失敗した場合は、元の動画とマスク、削除履歴、前回の書き出し結果を残します。

## v1.1.3

確認が必要な場面の進捗バーに、確認済みの件数と総数を示す読み上げ用の名前を付けました。場面を確認するたびに件数も更新されます。
