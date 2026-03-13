from __future__ import annotations

import os
import time
from threading import Lock
from typing import Any

import psutil

from backend.app.schemas import ProcessInfo

_PROCESS_PRIMED = False
_CACHE_LOCK = Lock()
_CACHE_TTL_SECONDS = 5.0
_LAST_SNAPSHOT_AT = 0.0
_LAST_SNAPSHOT: list[ProcessInfo] = []
_SELF_PID = os.getpid()


def _prime_process_cpu_counters() -> None:
    global _PROCESS_PRIMED

    if _PROCESS_PRIMED:
        return

    for process in psutil.process_iter():
        try:
            process.cpu_percent(interval=None)
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue

    _PROCESS_PRIMED = True


def _should_skip_process(process: psutil.Process, command: str) -> bool:
    if process.pid == _SELF_PID:
        return True

    normalized = command.strip().lower()
    if not normalized:
        return False

    return "backend.app.main:app" in normalized or "uvicorn" in normalized


def _collect_processes(limit: int) -> list[ProcessInfo]:
    records: list[dict[str, Any]] = []
    for process in psutil.process_iter(
        ["pid", "name", "username", "status", "memory_percent", "memory_info", "num_threads", "cmdline"]
    ):
        try:
            info = process.info
            command = " ".join(info.get("cmdline") or []) or (info["name"] or "")
            if _should_skip_process(process, command):
                continue

            records.append(
                {
                    "pid": info["pid"],
                    "name": info["name"] or f"pid-{info['pid']}",
                    "username": info.get("username"),
                    "status": info["status"],
                    "cpu_percent": round(process.cpu_percent(interval=None), 1),
                    "memory_percent": round(info.get("memory_percent") or 0.0, 2),
                    "memory_rss_bytes": int(getattr(info.get("memory_info"), "rss", 0)),
                    "threads": int(info.get("num_threads") or 0),
                    "command": command,
                }
            )
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue

    sorted_records = sorted(
        records,
        key=lambda item: (item["cpu_percent"], item["memory_percent"], item["memory_rss_bytes"]),
        reverse=True,
    )[:limit]

    return [ProcessInfo.model_validate(item) for item in sorted_records]


def get_top_processes(limit: int = 20) -> list[ProcessInfo]:
    _prime_process_cpu_counters()
    now = time.monotonic()

    with _CACHE_LOCK:
        global _LAST_SNAPSHOT, _LAST_SNAPSHOT_AT

        if _LAST_SNAPSHOT and now - _LAST_SNAPSHOT_AT < _CACHE_TTL_SECONDS:
            return _LAST_SNAPSHOT[:limit]

        _LAST_SNAPSHOT = _collect_processes(limit=max(limit, 20))
        _LAST_SNAPSHOT_AT = now
        return _LAST_SNAPSHOT[:limit]
