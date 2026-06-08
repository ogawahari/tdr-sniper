"""リモートコントロールサーバの起動エントリポイント。

    python -m tdr_sniper.remote

環境変数で挙動を変更できる（src/tdr_sniper/config.py 参照）。
"""

from __future__ import annotations

import uvicorn

from ..config import Config
from .api import create_app


def main() -> None:
    config = Config.from_env()
    app = create_app(config=config)
    uvicorn.run(app, host=config.host, port=config.port)


if __name__ == "__main__":
    main()
