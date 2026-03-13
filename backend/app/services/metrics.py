from __future__ import annotations

import os
import socket
from datetime import datetime, timezone

import psutil

from backend.app.schemas import OverviewStats


def get_overview() -> OverviewStats:
    vm = psutil.virtual_memory()
    swap = psutil.swap_memory()
    disk = psutil.disk_usage("/")

    return OverviewStats(
        cpu_percent=psutil.cpu_percent(interval=0.2),
        per_cpu_percent=psutil.cpu_percent(interval=0.2, percpu=True),
        memory_percent=vm.percent,
        memory_used_bytes=vm.used,
        memory_total_bytes=vm.total,
        swap_percent=swap.percent,
        swap_used_bytes=swap.used,
        swap_total_bytes=swap.total,
        disk_percent=disk.percent,
        disk_used_bytes=disk.used,
        disk_total_bytes=disk.total,
        load_average=list(os.getloadavg()),
        uptime_seconds=datetime.now(timezone.utc).timestamp() - psutil.boot_time(),
        hostname=socket.gethostname(),
        sampled_at=datetime.now(timezone.utc).isoformat(),
    )

