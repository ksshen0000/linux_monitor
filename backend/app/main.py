from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from backend.app.schemas import LogRotationProfile, LogRotationValidationResponse, PortInfo, ProcessInfo
from backend.app.services.logrotate import load_profiles, save_profiles, validate_profile
from backend.app.services.metrics import get_overview
from backend.app.services.ports import get_open_ports
from backend.app.services.processes import get_top_processes

app = FastAPI(
    title="Linux Monitor API",
    version="0.1.0",
    description="API for Linux resource monitoring, port inspection, and logrotate profile management.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def healthcheck() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/overview")
def overview():
    return get_overview()


@app.get("/api/ports", response_model=list[PortInfo])
def ports() -> list[PortInfo]:
    try:
        return get_open_ports()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=500, detail="ss binary not found") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"failed to inspect open ports: {exc}") from exc


@app.get("/api/processes", response_model=list[ProcessInfo])
def processes(limit: int = 20) -> list[ProcessInfo]:
    try:
        return get_top_processes(limit=max(1, min(limit, 100)))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"failed to inspect processes: {exc}") from exc


@app.get("/api/logrotate/profiles", response_model=list[LogRotationProfile])
def get_logrotate_profiles() -> list[LogRotationProfile]:
    return load_profiles()


@app.post("/api/logrotate/validate", response_model=LogRotationValidationResponse)
def validate_logrotate_profile(profile: LogRotationProfile) -> LogRotationValidationResponse:
    return validate_profile(profile)


@app.put("/api/logrotate/profiles", response_model=list[LogRotationProfile])
def put_logrotate_profiles(profiles: list[LogRotationProfile]) -> list[LogRotationProfile]:
    unique_names = {profile.name for profile in profiles}
    if len(unique_names) != len(profiles):
        raise HTTPException(status_code=400, detail="profile names must be unique")

    save_profiles(profiles)
    return profiles
