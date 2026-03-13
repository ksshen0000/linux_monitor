import type {
  LogRotationProfile,
  LogRotationValidationResponse,
  OverviewStats,
  ProcessInfo,
  PortInfo,
} from "./types";

const API_BASE = "http://localhost:8000/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
    },
    ...init,
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function fetchOverview() {
  return request<OverviewStats>("/overview");
}

export function fetchPorts() {
  return request<PortInfo[]>("/ports");
}

export function fetchProcesses(limit = 20) {
  return request<ProcessInfo[]>(`/processes?limit=${limit}`);
}

export function fetchLogrotateProfiles() {
  return request<LogRotationProfile[]>("/logrotate/profiles");
}

export function saveLogrotateProfiles(profiles: LogRotationProfile[]) {
  return request<LogRotationProfile[]>("/logrotate/profiles", {
    method: "PUT",
    body: JSON.stringify(profiles),
  });
}

export function validateLogrotateProfile(profile: LogRotationProfile) {
  return request<LogRotationValidationResponse>("/logrotate/validate", {
    method: "POST",
    body: JSON.stringify(profile),
  });
}
