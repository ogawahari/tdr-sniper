#!/usr/bin/env bash
# tdr-sniper Applio bridge launcher (macOS / Linux fallback).
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -d .venv ]]; then
  echo "[bridge] creating venv..."
  python3 -m venv .venv
  # shellcheck disable=SC1091
  source .venv/bin/activate
  pip install --upgrade pip
  pip install -r requirements.txt
else
  # shellcheck disable=SC1091
  source .venv/bin/activate
fi

if [[ $# -ge 1 ]]; then
  python server.py --applio "$1"
else
  python server.py
fi
