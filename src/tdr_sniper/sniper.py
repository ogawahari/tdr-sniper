"""sniper 本体の抽象。

実際の TDR 予約/抽選を狙うロジックはここに実装する。現時点では
リモートコントロール層を駆動するための差し替え可能なベースクラスと、
動作確認用のダミー実装を提供する。

`BaseSniper` を継承し `run()` を実装すれば、コントローラ経由で
遠隔操作（開始/停止/状態取得）できるようになる。
"""

from __future__ import annotations

import threading
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


@dataclass
class SniperResult:
    """sniper の実行結果。成功時に確保できたターゲットを保持する。"""

    success: bool = False
    target: str | None = None
    detail: dict[str, Any] = field(default_factory=dict)


class BaseSniper(ABC):
    """sniper の基底クラス。

    `run()` 内では協調的に停止できるよう、定期的に `self.should_stop` を
    確認すること。長時間ブロックする処理は避け、`stop_event.wait()` を
    使ってスリープすると即座に停止に反応できる。
    """

    def __init__(self) -> None:
        self._stop_event = threading.Event()

    @property
    def should_stop(self) -> bool:
        return self._stop_event.is_set()

    def request_stop(self) -> None:
        self._stop_event.set()

    def reset(self) -> None:
        self._stop_event.clear()

    def sleep(self, seconds: float) -> None:
        """停止要求に即応するスリープ。"""
        self._stop_event.wait(timeout=seconds)

    @abstractmethod
    def run(self) -> SniperResult:
        """ターゲットを狙う本処理。確保できたら結果を返す。"""
        raise NotImplementedError


class DummySniper(BaseSniper):
    """動作確認用のダミー sniper。

    指定回数だけ「試行」し、`hit_on` 回目で成功扱いにする。実際の
    ネットワークアクセスは行わないため、リモートコントロール層の
    検証に使える。
    """

    def __init__(self, target: str = "プレミアアクセス", hit_on: int = 5,
                 attempt_interval: float = 1.0) -> None:
        super().__init__()
        self.target = target
        self.hit_on = hit_on
        self.attempt_interval = attempt_interval
        self.attempts = 0

    def run(self) -> SniperResult:
        self.attempts = 0
        while not self.should_stop:
            self.attempts += 1
            if self.attempts >= self.hit_on:
                return SniperResult(
                    success=True,
                    target=self.target,
                    detail={"attempts": self.attempts,
                            "acquired_at": time.time()},
                )
            self.sleep(self.attempt_interval)
        return SniperResult(success=False, detail={"attempts": self.attempts,
                                                   "stopped": True})
