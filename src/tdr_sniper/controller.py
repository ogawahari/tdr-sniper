"""sniper のライフサイクル管理。

リモートコントロール層（API）と sniper 本体の間に立ち、別スレッドでの
実行・停止・状態取得を一元的に扱う。スレッド安全に設計しており、複数の
API リクエストが同時に到達しても整合性を保つ。
"""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Callable

from .sniper import BaseSniper, SniperResult


class State(str, Enum):
    IDLE = "idle"          # 未起動
    RUNNING = "running"    # 実行中
    SUCCEEDED = "succeeded"  # 成功して終了
    STOPPED = "stopped"    # 停止要求で終了
    FAILED = "failed"      # 例外で終了


@dataclass
class Status:
    state: State = State.IDLE
    started_at: float | None = None
    finished_at: float | None = None
    result: SniperResult | None = None
    error: str | None = None
    extra: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        elapsed = None
        if self.started_at is not None:
            end = self.finished_at if self.finished_at is not None else time.time()
            elapsed = round(end - self.started_at, 3)
        return {
            "state": self.state.value,
            "started_at": self.started_at,
            "finished_at": self.finished_at,
            "elapsed_sec": elapsed,
            "result": None if self.result is None else {
                "success": self.result.success,
                "target": self.result.target,
                "detail": self.result.detail,
            },
            "error": self.error,
            "extra": self.extra,
        }


class SniperController:
    """sniper を別スレッドで動かし、遠隔から制御するためのファサード。"""

    def __init__(self, sniper_factory: Callable[[], BaseSniper]) -> None:
        self._factory = sniper_factory
        self._lock = threading.Lock()
        self._thread: threading.Thread | None = None
        self._sniper: BaseSniper | None = None
        self._status = Status()

    # ---- 公開 API -----------------------------------------------------

    def start(self) -> Status:
        with self._lock:
            if self._status.state == State.RUNNING:
                # 既に動いている場合は二重起動しない。
                return self._status
            self._sniper = self._factory()
            self._sniper.reset()
            self._status = Status(state=State.RUNNING, started_at=time.time())
            self._thread = threading.Thread(
                target=self._run, name="tdr-sniper", daemon=True)
            self._thread.start()
            return self._status

    def stop(self, timeout: float = 10.0) -> Status:
        with self._lock:
            sniper = self._sniper
            thread = self._thread
            running = self._status.state == State.RUNNING
        if running and sniper is not None:
            sniper.request_stop()
        if thread is not None:
            thread.join(timeout=timeout)
        with self._lock:
            return self._status

    def status(self) -> Status:
        with self._lock:
            return self._status

    @property
    def is_running(self) -> bool:
        with self._lock:
            return self._status.state == State.RUNNING

    # ---- 内部 ---------------------------------------------------------

    def _run(self) -> None:
        assert self._sniper is not None
        try:
            result = self._sniper.run()
        except Exception as exc:  # noqa: BLE001 - 状態として記録する
            with self._lock:
                self._status.state = State.FAILED
                self._status.error = repr(exc)
                self._status.finished_at = time.time()
            return
        with self._lock:
            self._status.result = result
            self._status.finished_at = time.time()
            if result.success:
                self._status.state = State.SUCCEEDED
            else:
                self._status.state = State.STOPPED
