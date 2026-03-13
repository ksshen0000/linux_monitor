from __future__ import annotations

import json
import subprocess
import tempfile
from pathlib import Path

from backend.app.schemas import LogRotationProfile, LogRotationValidationResponse

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
PROFILE_FILE = DATA_DIR / "logrotate_profiles.json"


def ensure_data_dir() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def load_profiles() -> list[LogRotationProfile]:
    ensure_data_dir()
    if not PROFILE_FILE.exists():
        return []

    raw = json.loads(PROFILE_FILE.read_text())
    return [LogRotationProfile.model_validate(item) for item in raw]


def save_profiles(profiles: list[LogRotationProfile]) -> None:
    ensure_data_dir()
    PROFILE_FILE.write_text(json.dumps([item.model_dump() for item in profiles], indent=2) + "\n")


def build_logrotate_config(profile: LogRotationProfile) -> str:
    lines = [f"{profile.path} {{", f"    {profile.frequency}", f"    rotate {profile.rotate}"]

    if profile.size:
        lines.append(f"    size {profile.size}")
    if profile.compress:
        lines.append("    compress")
    if profile.delaycompress:
        lines.append("    delaycompress")
    if profile.missingok:
        lines.append("    missingok")
    if profile.notifempty:
        lines.append("    notifempty")
    if profile.copytruncate:
        lines.append("    copytruncate")
    if profile.create:
        create_args = [profile.create_mode or "0640", profile.create_owner or "root", profile.create_group or "adm"]
        lines.append(f"    create {' '.join(create_args)}")

    lines.append("}")
    return "\n".join(lines)


def validate_profile(profile: LogRotationProfile) -> LogRotationValidationResponse:
    config = build_logrotate_config(profile)
    errors: list[str] = []

    try:
        with tempfile.NamedTemporaryFile(mode="w", suffix=".conf", delete=True) as temp_file:
            temp_file.write(config)
            temp_file.flush()
            with tempfile.NamedTemporaryFile(mode="w", suffix=".state", delete=True) as state_file:
                result = subprocess.run(
                    ["logrotate", "-s", state_file.name, "-d", temp_file.name],
                    capture_output=True,
                    text=True,
                    check=False,
                )
    except FileNotFoundError:
        return LogRotationValidationResponse(valid=False, config=config, errors=["logrotate binary not found"])

    if result.returncode != 0:
        stderr = result.stderr.strip()
        stdout = result.stdout.strip()
        if stderr:
            errors.append(stderr)
        if stdout:
            errors.append(stdout)

    return LogRotationValidationResponse(valid=result.returncode == 0, config=config, errors=errors)
