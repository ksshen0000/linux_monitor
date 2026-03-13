from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator


class OverviewStats(BaseModel):
    cpu_percent: float
    per_cpu_percent: list[float]
    memory_percent: float
    memory_used_bytes: int
    memory_total_bytes: int
    swap_percent: float
    swap_used_bytes: int
    swap_total_bytes: int
    disk_percent: float
    disk_used_bytes: int
    disk_total_bytes: int
    load_average: list[float]
    uptime_seconds: float
    hostname: str
    sampled_at: str


class PortInfo(BaseModel):
    protocol: str
    state: str
    local_address: str
    port: int
    process: str | None = None


class ProcessInfo(BaseModel):
    pid: int
    name: str
    username: str | None = None
    status: str
    cpu_percent: float
    memory_percent: float
    memory_rss_bytes: int
    threads: int
    command: str


class LogRotationProfile(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    path: str = Field(min_length=1)
    frequency: Literal["daily", "weekly", "monthly"]
    rotate: int = Field(ge=1, le=365)
    size: str | None = None
    compress: bool = True
    delaycompress: bool = False
    missingok: bool = True
    notifempty: bool = True
    copytruncate: bool = True
    create: bool = False
    create_mode: str | None = None
    create_owner: str | None = None
    create_group: str | None = None

    @field_validator("size")
    @classmethod
    def validate_size(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None

        suffixes = ("k", "m", "g")
        normalized = value.strip().lower()
        if len(normalized) < 2 or normalized[-1] not in suffixes or not normalized[:-1].isdigit():
            raise ValueError("size must look like 100k, 50m, or 1g")

        suffix = normalized[-1]
        if suffix == "k":
            return normalized
        return f"{normalized[:-1]}{suffix.upper()}"

    @field_validator("create_mode")
    @classmethod
    def validate_mode(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if len(value) not in (3, 4) or not value.isdigit():
            raise ValueError("create_mode must be an octal-like string such as 0640")
        return value


class LogRotationValidationResponse(BaseModel):
    valid: bool
    config: str
    errors: list[str] = Field(default_factory=list)


class ApiError(BaseModel):
    detail: str
