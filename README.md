# tdr-sniper

漫画家ひとりスタジオ向けの Web 動画エディタ (PWA)。
PSD のキャラクター素材をリグして動かし、VOICEVOX や RVC 変換した自分の声を載せ、MP4 / Premiere 用 FCPXML を書き出します。

## 動作要件

- **ブラウザ**: Chrome / Edge 最新 (Safari 17+ もおおむね可)
- **Node.js**: 20+
- **VOICEVOX** (人工音声を使う場合): `http://127.0.0.1:50021` で起動
- **Applio** (録音→RVC 変換を使う場合): `C:\Applio` などにインストール、後述のブリッジを起動

## セットアップ

```bash
npm install
npm run dev          # http://127.0.0.1:5173/
```

### 動作フラグの確認

ブラウザで開いた直後、トップバーに次のピルが緑になっていることを確認:

- `crossOriginIsolated: true` … COOP/COEP が効いている (ffmpeg.wasm の SharedArrayBuffer 必須)
- `storage.persist: true` … OPFS のクォータが永続化されている

## Applio (RVC) ブリッジ

「録音した自分の声を、Applio に学習させた RVC モデル(目的のキャラ声)に変換し、VOICEVOX の代わりに音声トラックに載せる」運用に対応します。
本リポジトリには `tools/applio-bridge/` に薄い FastAPI ブリッジを同梱しており、Web アプリはここを叩きます。Applio 本体に手を加える必要はありません。

### 初回セットアップ (Windows)

```cmd
cd tools\applio-bridge
start.bat C:\Applio
```

`start.bat` は初回のみ venv を作って `requirements.txt` をインストールし、続けてブリッジを起動します。`http://127.0.0.1:7866` で待ち受け、`http://127.0.0.1:5173`(Vite dev) / `4173`(Vite preview) からの CORS を許可します。

### 動作確認

```cmd
curl http://127.0.0.1:7866/health
curl http://127.0.0.1:7866/models
```

`/models` には `C:\Applio\logs\<モデル名>\` 配下から検出した `.pth` モデルが返ります。

### Web 側からの利用

1. アプリの「設定」(M0 段階では未実装、M6 で追加) で **Applio Bridge URL** を確認 (既定 `http://127.0.0.1:7866`)。
2. 録音モードでマイク収録 → 「RVC 変換」ボタン → モデル選択 → 変換後の wav が音声トラックに乗る。
3. リップシンクは元の素声 wav に対して解析するため、変換による音色変化があってもタイミングは正確に保たれます。

## ビルド & テスト

```bash
npm run typecheck
npm run build
npm run preview      # http://127.0.0.1:4173/
npm run test
```

## 私的利用前提

本ツールで作成する動画は私的利用 (一般公開しない) を前提としています。VOICEVOX のクレジット表記、PSD の権利確認ダイアログ、ffmpeg GPL/LGPL 配布形態の検討は実装していません。
