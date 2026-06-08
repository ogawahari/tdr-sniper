"""設定の読み込み。

環境変数を最優先し、無ければ既定値を使う。リモートコントロールの
認証トークンやバインド先などをここで一元管理する。
"""

from __future__ import annotations

import os
from dataclasses import dataclass


def _env(name: str, default: str) -> str:
    value = os.environ.get(name)
    return value if value is not None and value != "" else default


@dataclass(frozen=True)
class Config:
    """リモートコントロールサーバの実行設定。"""

    host: str = "0.0.0.0"
    port: int = 8765

    # リモート操作を保護する Bearer トークン。
    # 未設定（空文字）の場合は認証を要求しない（ローカル開発のみを想定）。
    api_token: str = ""

    # sniper のポーリング間隔（秒）。
    poll_interval: float = 1.0

    @classmethod
    def from_env(cls) -> "Config":
        return cls(
            host=_env("TDR_HOST", "0.0.0.0"),
            port=int(_env("TDR_PORT", "8765")),
            api_token=_env("TDR_API_TOKEN", ""),
            poll_interval=float(_env("TDR_POLL_INTERVAL", "1.0")),
        )
