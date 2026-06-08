"""リモートコントロール用 REST API。

スマホやPCのブラウザ / curl から sniper を遠隔操作する。

エンドポイント:
    GET  /health        ヘルスチェック（認証不要）
    GET  /status        現在の状態を取得
    POST /start         sniper を開始
    POST /stop          sniper を停止

`TDR_API_TOKEN` を設定した場合、/status 以下は
`Authorization: Bearer <token>` ヘッダが必須になる。
"""

from __future__ import annotations

from typing import Callable

from fastapi import Depends, FastAPI, Header, HTTPException, status as http_status

from ..config import Config
from ..controller import SniperController
from ..sniper import BaseSniper, DummySniper


def _make_auth_dependency(token: str) -> Callable:
    """Bearer トークン検証の依存関数を生成する。

    token が空ならば認証を行わない（ローカル開発向け）。
    """

    def verify(authorization: str | None = Header(default=None)) -> None:
        if not token:
            return
        expected = f"Bearer {token}"
        if authorization != expected:
            raise HTTPException(
                status_code=http_status.HTTP_401_UNAUTHORIZED,
                detail="invalid or missing bearer token",
                headers={"WWW-Authenticate": "Bearer"},
            )

    return verify


def create_app(
    controller: SniperController | None = None,
    config: Config | None = None,
    sniper_factory: Callable[[], BaseSniper] | None = None,
) -> FastAPI:
    """API アプリを構築する。

    controller を直接渡すか、sniper_factory から自動生成できる。
    どちらも省略した場合は DummySniper を使う。
    """

    config = config or Config.from_env()
    if controller is None:
        factory = sniper_factory or (lambda: DummySniper())
        controller = SniperController(factory)

    auth = _make_auth_dependency(config.api_token)

    app = FastAPI(title="TDR Sniper Remote Control", version="0.1.0")

    @app.get("/health")
    def health() -> dict:
        return {"ok": True, "running": controller.is_running}

    @app.get("/status", dependencies=[Depends(auth)])
    def get_status() -> dict:
        return controller.status().to_dict()

    @app.post("/start", dependencies=[Depends(auth)])
    def start() -> dict:
        already = controller.is_running
        s = controller.start()
        body = s.to_dict()
        body["already_running"] = already
        return body

    @app.post("/stop", dependencies=[Depends(auth)])
    def stop() -> dict:
        return controller.stop().to_dict()

    # テストや CLI から触れるよう保持しておく。
    app.state.controller = controller
    app.state.config = config
    return app
