export type OverviewStats = {
  cpu_percent: number;
  per_cpu_percent: number[];
  memory_percent: number;
  memory_used_bytes: number;
  memory_total_bytes: number;
  swap_percent: number;
  swap_used_bytes: number;
  swap_total_bytes: number;
  disk_percent: number;
  disk_used_bytes: number;
  disk_total_bytes: number;
  load_average: number[];
  uptime_seconds: number;
  hostname: string;
  sampled_at: string;
};

export type PortInfo = {
  protocol: string;
  state: string;
  local_address: string;
  port: number;
  process?: string | null;
};

export type ProcessInfo = {
  pid: number;
  name: string;
  username?: string | null;
  status: string;
  cpu_percent: number;
  memory_percent: number;
  memory_rss_bytes: number;
  threads: number;
  command: string;
};

export type LogRotationProfile = {
  name: string;
  path: string;
  frequency: "daily" | "weekly" | "monthly";
  rotate: number;
  size?: string | null;
  compress: boolean;
  delaycompress: boolean;
  missingok: boolean;
  notifempty: boolean;
  copytruncate: boolean;
  create: boolean;
  create_mode?: string | null;
  create_owner?: string | null;
  create_group?: string | null;
};

export type LogRotationValidationResponse = {
  valid: boolean;
  config: string;
  errors: string[];
};
