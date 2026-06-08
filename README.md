# TDR Sniper

東京ディズニーリゾート向けのスナイプツール。**リモートコントロール**（遠隔操作）に対応し、
スマホやPCのブラウザ / `curl` から sniper の開始・停止・状態確認ができます。

> 現時点では sniper 本体は差し替え可能な抽象（`BaseSniper`）として用意されており、
> 動作確認用の `DummySniper` が同梱されています。実際の取得ロジックは
> `src/tdr_sniper/sniper.py` に実装してください。

## 構成

```
src/tdr_sniper/
├── config.py          設定（環境変数で上書き可能）
├── sniper.py          sniper 本体の抽象 / ダミー実装
├── controller.py      sniper のライフサイクル管理（別スレッド実行・停止・状態）
└── remote/
    ├── api.py         リモートコントロール用 REST API（FastAPI）
    └── __main__.py    サーバ起動エントリポイント
tests/                 コントローラ / API のテスト
```

リモートコントロールは 3 層構成です。

- **sniper（`BaseSniper`）** — ターゲットを狙う本処理。`run()` 内で `should_stop` を見て協調的に停止する。
- **controller（`SniperController`）** — sniper を別スレッドで実行し、開始/停止/状態取得をスレッド安全に提供する。
- **remote（FastAPI）** — controller を HTTP で公開し、遠隔から叩けるようにする。

## セットアップ

```bash
pip install -r requirements.txt
```

## 起動

```bash
PYTHONPATH=src python -m tdr_sniper.remote
```

既定で `0.0.0.0:8765` で待ち受けます。

### 環境変数

| 変数 | 既定値 | 説明 |
|------|--------|------|
| `TDR_HOST` | `0.0.0.0` | バインド先ホスト |
| `TDR_PORT` | `8765` | ポート |
| `TDR_API_TOKEN` | （空） | Bearer 認証トークン。空なら認証なし（ローカル開発用） |
| `TDR_POLL_INTERVAL` | `1.0` | sniper のポーリング間隔（秒） |

外部ネットワークに公開する場合は **必ず `TDR_API_TOKEN` を設定**してください。

## API

| メソッド | パス | 認証 | 説明 |
|---------|------|------|------|
| `GET`  | `/health` | 不要 | ヘルスチェック |
| `GET`  | `/status` | 要 | 現在の状態を取得 |
| `POST` | `/start`  | 要 | sniper を開始（実行中なら無視） |
| `POST` | `/stop`   | 要 | sniper を停止 |

`TDR_API_TOKEN` を設定した場合は `Authorization: Bearer <token>` ヘッダが必要です。

### 使用例

```bash
# 認証なしの場合
curl localhost:8765/health
curl -X POST localhost:8765/start
curl localhost:8765/status
curl -X POST localhost:8765/stop

# 認証ありの場合
TOKEN=your-secret-token
curl -H "Authorization: Bearer $TOKEN" -X POST localhost:8765/start
curl -H "Authorization: Bearer $TOKEN" localhost:8765/status
```

### 状態（state）

| 値 | 意味 |
|----|------|
| `idle` | 未起動 |
| `running` | 実行中 |
| `succeeded` | ターゲットを確保して終了 |
| `stopped` | 停止要求により終了 |
| `failed` | 例外で終了（`error` に詳細） |

## 独自 sniper の実装

`BaseSniper` を継承し `run()` を実装、`create_app` に factory を渡します。

```python
from tdr_sniper.sniper import BaseSniper, SniperResult
from tdr_sniper.remote.api import create_app

class MySniper(BaseSniper):
    def run(self) -> SniperResult:
        while not self.should_stop:
            # ... ターゲットを狙う ...
            if got_it:
                return SniperResult(success=True, target="...")
            self.sleep(1.0)  # 停止要求に即応するスリープ
        return SniperResult(success=False)

app = create_app(sniper_factory=MySniper)
```

## テスト

```bash
pip install -r requirements-dev.txt
python -m pytest
```
