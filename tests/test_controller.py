"""コントローラとリモートAPIのテスト。"""

from __future__ import annotations

import time

from fastapi.testclient import TestClient

from tdr_sniper.config import Config
from tdr_sniper.controller import SniperController, State
from tdr_sniper.remote.api import create_app
from tdr_sniper.sniper import DummySniper


def _wait_until(predicate, timeout=5.0, interval=0.02):
    deadline = time.time() + timeout
    while time.time() < deadline:
        if predicate():
            return True
        time.sleep(interval)
    return False


def test_controller_succeeds():
    ctrl = SniperController(lambda: DummySniper(hit_on=2, attempt_interval=0.01))
    ctrl.start()
    assert _wait_until(lambda: ctrl.status().state == State.SUCCEEDED)
    result = ctrl.status().result
    assert result is not None and result.success is True


def test_controller_stop():
    # 到達しない hit_on にして停止を検証。
    ctrl = SniperController(lambda: DummySniper(hit_on=10_000,
                                                attempt_interval=0.01))
    ctrl.start()
    assert _wait_until(lambda: ctrl.is_running)
    ctrl.stop(timeout=5.0)
    assert ctrl.status().state == State.STOPPED


def test_controller_no_double_start():
    ctrl = SniperController(lambda: DummySniper(hit_on=10_000,
                                                attempt_interval=0.01))
    ctrl.start()
    s1 = ctrl.status()
    started_at = s1.started_at
    ctrl.start()  # 二重起動は無視される
    assert ctrl.status().started_at == started_at
    ctrl.stop()


def test_api_flow_without_auth():
    app = create_app(
        config=Config(api_token=""),
        sniper_factory=lambda: DummySniper(hit_on=2, attempt_interval=0.01),
    )
    client = TestClient(app)

    assert client.get("/health").json()["ok"] is True

    r = client.post("/start")
    assert r.status_code == 200
    assert r.json()["state"] == "running"

    assert _wait_until(
        lambda: client.get("/status").json()["state"] == "succeeded")


def test_api_requires_token_when_configured():
    app = create_app(
        config=Config(api_token="secret"),
        sniper_factory=lambda: DummySniper(hit_on=2, attempt_interval=0.01),
    )
    client = TestClient(app)

    # 認証なしは 401
    assert client.get("/status").status_code == 401
    assert client.post("/start").status_code == 401

    # health は認証不要
    assert client.get("/health").status_code == 200

    headers = {"Authorization": "Bearer secret"}
    assert client.get("/status", headers=headers).status_code == 200
    assert client.post("/start", headers=headers).status_code == 200
