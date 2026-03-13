from __future__ import annotations

import re
import subprocess

from backend.app.schemas import PortInfo

SS_COMMAND = ["ss", "-tulpnH"]

LINE_PATTERN = re.compile(
    r"^(?P<protocol>\S+)\s+(?P<state>\S+)\s+\d+\s+\d+\s+(?P<local>\S+)\s+\S+(?:\s+users:\(\((?P<users>.+)\)\))?$"
)
PROCESS_PATTERN = re.compile(r'"(?P<name>[^"]+)"')


def _extract_port(local_address: str) -> int:
    if local_address.startswith("["):
        return int(local_address.rsplit("]:", maxsplit=1)[-1])
    return int(local_address.rsplit(":", maxsplit=1)[-1])


def get_open_ports() -> list[PortInfo]:
    result = subprocess.run(SS_COMMAND, capture_output=True, text=True, check=True)
    ports: list[PortInfo] = []

    for raw_line in result.stdout.splitlines():
        line = raw_line.strip()
        if not line:
            continue

        match = LINE_PATTERN.match(line)
        if not match:
            continue

        local_address = match.group("local")
        process = None
        users = match.group("users")
        if users:
            process_match = PROCESS_PATTERN.search(users)
            if process_match:
                process = process_match.group("name")

        try:
            port = _extract_port(local_address)
        except ValueError:
            continue

        ports.append(
            PortInfo(
                protocol=match.group("protocol"),
                state=match.group("state"),
                local_address=local_address,
                port=port,
                process=process,
            )
        )

    return sorted(ports, key=lambda item: (item.port, item.protocol))

