"""Applio bridge for tdr-sniper.

A thin FastAPI server that exposes a stable JSON + WAV API over an existing
Applio installation. The web app talks to this bridge instead of poking
Applio's Gradio API directly so we are insulated from Applio's internal API
changes.

The bridge runs Applio's CLI (`core.py infer`) via subprocess. It does NOT
import Applio's Python modules: that avoids dependency conflicts between
Applio's venv (PyTorch / fairseq / etc) and the bridge's own minimal venv.

Run:
    python server.py --applio "C:\\Applio"

By default it listens on http://127.0.0.1:7866 and only accepts requests
from http://127.0.0.1:5173 (the Vite dev server). Use --origin to add more.
"""
from __future__ import annotations

import argparse
import logging
import os
import shutil
import subprocess
import sys
import tempfile
import uuid
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
import uvicorn

LOG = logging.getLogger("applio-bridge")


def _scan_models(applio_path: Path) -> List[dict]:
    """Find RVC models inside Applio's logs/ directory.

    Applio stores trained models under `logs/<name>/<name>.pth` plus an
    optional `added_*.index` for retrieval. We yield one entry per .pth.
    """
    logs_dir = applio_path / "logs"
    if not logs_dir.is_dir():
        return []
    out: List[dict] = []
    for sub in sorted(p for p in logs_dir.iterdir() if p.is_dir()):
        pth_files = sorted(sub.glob("*.pth"))
        if not pth_files:
            continue
        # Prefer the latest non-discriminator pth
        pth = next((p for p in pth_files if not p.name.startswith("D_")), pth_files[-1])
        index_files = sorted(sub.glob("*.index"))
        index = index_files[0] if index_files else None
        out.append(
            {
                "name": sub.name,
                "modelPath": str(pth),
                "indexPath": str(index) if index else None,
            }
        )
    return out


def _detect_applio_python(applio_path: Path) -> str:
    """Return the python executable Applio expects (its venv if present)."""
    if os.name == "nt":
        candidates = [
            applio_path / "env" / "python.exe",  # Applio's portable env
            applio_path / "venv" / "Scripts" / "python.exe",
            applio_path / ".venv" / "Scripts" / "python.exe",
        ]
    else:
        candidates = [
            applio_path / "env" / "bin" / "python",
            applio_path / "venv" / "bin" / "python",
            applio_path / ".venv" / "bin" / "python",
        ]
    for c in candidates:
        if c.exists():
            return str(c)
    return sys.executable


def _detect_applio_version(applio_path: Path) -> Optional[str]:
    version_file = applio_path / "VERSION"
    if version_file.is_file():
        try:
            return version_file.read_text(encoding="utf-8").strip()
        except Exception:
            return None
    # Fallback: try git
    try:
        r = subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"],
            cwd=applio_path,
            capture_output=True,
            text=True,
            check=False,
        )
        if r.returncode == 0:
            return r.stdout.strip()
    except Exception:
        pass
    return None


def make_app(applio_path: Path, origins: List[str]) -> FastAPI:
    app = FastAPI(title="tdr-sniper Applio bridge", version="0.1.0")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    @app.get("/health")
    def health() -> JSONResponse:
        ok = applio_path.is_dir() and (applio_path / "core.py").is_file()
        return JSONResponse(
            {
                "ok": ok,
                "applioPath": str(applio_path),
                "version": _detect_applio_version(applio_path),
            }
        )

    @app.get("/models")
    def models() -> JSONResponse:
        return JSONResponse(_scan_models(applio_path))

    @app.post("/infer")
    async def infer(
        audio: UploadFile = File(...),
        model: str = Form(...),
        pitch: int = Form(0),
        f0_method: str = Form("rmvpe"),
        index_ratio: float = Form(0.75),
        protect: float = Form(0.33),
        index_name: Optional[str] = Form(None),
        formant_shifting: bool = Form(False),
        formant_qfrequency: float = Form(1.0),
        formant_timbre: float = Form(1.0),
        clean_audio: bool = Form(False),
        clean_strength: float = Form(0.5),
    ) -> FileResponse:
        models_list = _scan_models(applio_path)
        match = next((m for m in models_list if m["name"] == model), None)
        if not match:
            raise HTTPException(404, f"model not found: {model}")

        index_path = match["indexPath"]
        if index_name:
            override = applio_path / "logs" / model / index_name
            if override.is_file():
                index_path = str(override)

        # Persist input wav and target output path under a unique dir.
        work = Path(tempfile.mkdtemp(prefix="tdr-applio-"))
        try:
            in_path = work / f"in-{uuid.uuid4().hex}.wav"
            out_path = work / f"out-{uuid.uuid4().hex}.wav"
            with in_path.open("wb") as f:
                shutil.copyfileobj(audio.file, f)

            python = _detect_applio_python(applio_path)
            cmd = [
                python,
                str(applio_path / "core.py"),
                "infer",
                "--input_path", str(in_path),
                "--output_path", str(out_path),
                "--pth_path", match["modelPath"],
                "--pitch", str(pitch),
                "--f0_method", f0_method,
                "--index_rate", str(index_ratio),
                "--protect", str(protect),
                # フラグはブール扱い: True/False を文字列で渡す Applio CLI の流儀に合わせる。
                "--formant_shifting", "True" if formant_shifting else "False",
                "--formant_qfrequency", str(formant_qfrequency),
                "--formant_timbre", str(formant_timbre),
                "--clean_audio", "True" if clean_audio else "False",
                "--clean_strength", str(clean_strength),
            ]
            if index_path:
                cmd += ["--index_path", index_path]

            LOG.info("running Applio: %s", " ".join(cmd))
            try:
                r = subprocess.run(
                    cmd,
                    cwd=str(applio_path),
                    capture_output=True,
                    text=True,
                    check=False,
                    timeout=600,
                )
            except subprocess.TimeoutExpired:
                raise HTTPException(504, "Applio inference timed out (10 minutes)")
            if r.returncode != 0 or not out_path.is_file():
                detail = (r.stderr or r.stdout or "").strip()[-2000:]
                raise HTTPException(500, f"Applio failed: {detail}")

            # FileResponse will stream and the dir is cleaned up after.
            response = FileResponse(
                path=str(out_path),
                media_type="audio/wav",
                filename="rvc-converted.wav",
            )
            # Ensure the temp dir survives until response is sent.
            response.background = _CleanupTask(work)  # type: ignore[attr-defined]
            return response
        except Exception:
            shutil.rmtree(work, ignore_errors=True)
            raise

    return app


class _CleanupTask:
    """Tiny helper compatible with starlette BackgroundTask interface."""

    def __init__(self, path: Path) -> None:
        self.path = path

    async def __call__(self) -> None:
        shutil.rmtree(self.path, ignore_errors=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="tdr-sniper Applio bridge")
    parser.add_argument(
        "--applio",
        default=os.environ.get("APPLIO_PATH", r"C:\Applio"),
        help="Path to the Applio install root (default: C:\\Applio or $APPLIO_PATH)",
    )
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=7866)
    parser.add_argument(
        "--origin",
        action="append",
        default=[],
        help="Extra allowed CORS origin (can be repeated)",
    )
    args = parser.parse_args()

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    applio_path = Path(args.applio).expanduser().resolve()
    if not applio_path.is_dir():
        LOG.warning("Applio path does not exist: %s", applio_path)

    origins = list(
        dict.fromkeys(
            [
                "http://127.0.0.1:5173",
                "http://localhost:5173",
                "http://127.0.0.1:4173",
                "http://localhost:4173",
                *args.origin,
            ]
        )
    )

    app = make_app(applio_path, origins)
    LOG.info(
        "starting bridge on http://%s:%d (applio=%s, origins=%s)",
        args.host,
        args.port,
        applio_path,
        origins,
    )
    uvicorn.run(app, host=args.host, port=args.port, log_level="info")


if __name__ == "__main__":
    main()
