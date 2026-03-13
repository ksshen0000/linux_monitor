import { useEffect, useState } from "react";
import {
  fetchLogrotateProfiles,
  fetchOverview,
  fetchProcesses,
  fetchPorts,
  saveLogrotateProfiles,
  validateLogrotateProfile,
} from "./api";
import type {
  LogRotationProfile,
  LogRotationValidationResponse,
  OverviewStats,
  ProcessInfo,
  PortInfo,
} from "./types";

type PageId = "system" | "logrotate";
type SystemTabId = "overview" | "ports" | "processes";

const defaultProfile: LogRotationProfile = {
  name: "system-logs",
  path: "/var/log/syslog",
  frequency: "weekly",
  rotate: 8,
  size: "100m",
  compress: true,
  delaycompress: false,
  missingok: true,
  notifempty: true,
  copytruncate: true,
  create: false,
  create_mode: "0640",
  create_owner: "root",
  create_group: "adm",
};

function bytesToHuman(value: number) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let current = value;
  let unitIndex = 0;

  while (current >= 1024 && unitIndex < units.length - 1) {
    current /= 1024;
    unitIndex += 1;
  }

  return `${current.toFixed(current >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function durationToHuman(value: number) {
  const hours = Math.floor(value / 3600);
  const days = Math.floor(hours / 24);
  if (days > 0) {
    return `${days}d ${hours % 24}h`;
  }
  const minutes = Math.floor((value % 3600) / 60);
  return `${hours}h ${minutes}m`;
}

function hashToPage(hash: string): PageId {
  return hash === "#logrotate" ? "logrotate" : "system";
}

function pageToHash(page: PageId): string {
  return page === "logrotate" ? "#logrotate" : "#system";
}

function UsageBar({ value }: { value: number }) {
  return (
    <div className="usage-bar">
      <div className="usage-bar-fill" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <article className="panel stat-card">
      <span className="eyebrow">{label}</span>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  );
}

function App() {
  const [activePage, setActivePage] = useState<PageId>(() => hashToPage(window.location.hash));
  const [activeSystemTab, setActiveSystemTab] = useState<SystemTabId>("overview");
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [ports, setPorts] = useState<PortInfo[]>([]);
  const [processes, setProcesses] = useState<ProcessInfo[]>([]);
  const [profiles, setProfiles] = useState<LogRotationProfile[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [validation, setValidation] = useState<LogRotationValidationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      setActivePage(hashToPage(window.location.hash));
    };

    window.addEventListener("hashchange", onHashChange);
    if (!window.location.hash) {
      window.history.replaceState(null, "", pageToHash(activePage));
    }

    return () => window.removeEventListener("hashchange", onHashChange);
  }, [activePage]);

  useEffect(() => {
    const load = async () => {
      try {
        const [overviewData, portsData, processData, profileData] = await Promise.all([
          fetchOverview(),
          fetchPorts(),
          fetchProcesses(),
          fetchLogrotateProfiles(),
        ]);
        setOverview(overviewData);
        setPorts(portsData);
        setProcesses(processData);
        setProfiles(profileData.length > 0 ? profileData : [defaultProfile]);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    };

    void load();
    const interval = window.setInterval(() => {
      void Promise.all([fetchOverview(), fetchPorts()])
        .then(([overviewData, portsData]) => {
          setOverview(overviewData);
          setPorts(portsData);
        })
        .catch((requestError) => {
          setError(requestError instanceof Error ? requestError.message : "Failed to refresh dashboard data");
        });
    }, 5000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (activePage !== "system" || activeSystemTab !== "processes") {
      return;
    }

    void fetchProcesses()
      .then(setProcesses)
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "Failed to refresh process data");
      });

    const interval = window.setInterval(() => {
      void fetchProcesses()
        .then(setProcesses)
        .catch((requestError) => {
          setError(requestError instanceof Error ? requestError.message : "Failed to refresh process data");
        });
    }, 10000);

    return () => window.clearInterval(interval);
  }, [activePage, activeSystemTab]);

  const selectedProfile = profiles[selectedIndex] ?? defaultProfile;

  useEffect(() => {
    if (!selectedProfile) {
      return;
    }

    void validateLogrotateProfile(selectedProfile)
      .then(setValidation)
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "Validation failed");
      });
  }, [selectedIndex, selectedProfile]);

  async function persistProfiles(nextProfiles: LogRotationProfile[]) {
    setSaving(true);
    setError(null);
    try {
      const saved = await saveLogrotateProfiles(nextProfiles);
      setProfiles(saved);
      const currentProfile = saved[Math.min(selectedIndex, saved.length - 1)] ?? defaultProfile;
      setValidation(await validateLogrotateProfile(currentProfile));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Failed to save profiles");
    } finally {
      setSaving(false);
    }
  }

  function switchPage(page: PageId) {
    setActivePage(page);
    window.location.hash = pageToHash(page);
  }

  function updateSelectedProfile<K extends keyof LogRotationProfile>(key: K, value: LogRotationProfile[K]) {
    const nextProfiles = profiles.map((profile, index) =>
      index === selectedIndex ? { ...profile, [key]: value } : profile,
    );
    setProfiles(nextProfiles);
  }

  if (loading) {
    return <main className="app-shell loading-state">Loading Linux Monitor...</main>;
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Linux Monitor</p>
          <h1>{overview?.hostname ?? "Host"} operations console</h1>
          <p className="hero-copy">
            Browse live system telemetry on one virtual page, and keep log rotation policy on its own admin page.
          </p>
        </div>
        <div className="hero-meta panel">
          <span>Uptime</span>
          <strong>{overview ? durationToHuman(overview.uptime_seconds) : "--"}</strong>
          <small>Last sample: {overview ? new Date(overview.sampled_at).toLocaleString() : "--"}</small>
        </div>
      </section>

      <section className="page-switcher panel">
        <div>
          <p className="eyebrow">Virtual pages</p>
          <h2>{activePage === "system" ? "System monitoring" : "Log rotation policy"}</h2>
        </div>
        <div className="page-switcher-actions">
          <button
            className={activePage === "system" ? "nav-button active" : "nav-button"}
            type="button"
            onClick={() => switchPage("system")}
          >
            System
          </button>
          <button
            className={activePage === "logrotate" ? "nav-button active" : "nav-button"}
            type="button"
            onClick={() => switchPage("logrotate")}
          >
            Log Rotation
          </button>
        </div>
      </section>

      {error ? <section className="panel error-banner">{error}</section> : null}

      {activePage === "system" ? (
        <>
          <section className="tab-strip">
            <button
              className={activeSystemTab === "overview" ? "tab-button active" : "tab-button"}
              type="button"
              onClick={() => setActiveSystemTab("overview")}
            >
              Resource Overview
            </button>
            <button
              className={activeSystemTab === "ports" ? "tab-button active" : "tab-button"}
              type="button"
              onClick={() => setActiveSystemTab("ports")}
            >
              Open Ports
            </button>
            <button
              className={activeSystemTab === "processes" ? "tab-button active" : "tab-button"}
              type="button"
              onClick={() => setActiveSystemTab("processes")}
            >
              Processes
            </button>
          </section>

          {activeSystemTab === "overview" ? (
            <>
              <section className="stats-grid">
                <StatCard
                  label="CPU"
                  value={`${overview?.cpu_percent.toFixed(1) ?? "--"}%`}
                  detail={`Load avg ${overview?.load_average.map((item) => item.toFixed(2)).join(" / ") ?? "--"}`}
                />
                <StatCard
                  label="Memory"
                  value={`${overview?.memory_percent.toFixed(1) ?? "--"}%`}
                  detail={
                    overview
                      ? `${bytesToHuman(overview.memory_used_bytes)} of ${bytesToHuman(overview.memory_total_bytes)}`
                      : "--"
                  }
                />
                <StatCard
                  label="Swap"
                  value={`${overview?.swap_percent.toFixed(1) ?? "--"}%`}
                  detail={
                    overview
                      ? `${bytesToHuman(overview.swap_used_bytes)} of ${bytesToHuman(overview.swap_total_bytes)}`
                      : "--"
                  }
                />
                <StatCard
                  label="Disk /"
                  value={`${overview?.disk_percent.toFixed(1) ?? "--"}%`}
                  detail={
                    overview
                      ? `${bytesToHuman(overview.disk_used_bytes)} of ${bytesToHuman(overview.disk_total_bytes)}`
                      : "--"
                  }
                />
              </section>

              <section className="content-grid single-column">
                <article className="panel">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Per-core</p>
                      <h2>CPU distribution</h2>
                    </div>
                    <span className="pill">Live every 5s</span>
                  </div>
                  <div className="core-grid">
                    {(overview?.per_cpu_percent ?? []).map((value, index) => (
                      <div className="core-item" key={index}>
                        <div className="core-label">
                          <span>Core {index}</span>
                          <strong>{value.toFixed(0)}%</strong>
                        </div>
                        <UsageBar value={value} />
                      </div>
                    ))}
                  </div>
                </article>
              </section>
            </>
          ) : activeSystemTab === "ports" ? (
            <section className="content-grid single-column">
              <article className="panel">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Network surface</p>
                    <h2>Listening ports</h2>
                  </div>
                  <span className="pill">{ports.length} entries</span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Protocol</th>
                        <th>State</th>
                        <th>Local address</th>
                        <th>Process</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ports.map((port) => (
                        <tr key={`${port.protocol}-${port.local_address}-${port.port}`}>
                          <td>{port.protocol}</td>
                          <td>{port.state}</td>
                          <td>{port.local_address}</td>
                          <td>{port.process ?? "unknown"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            </section>
          ) : (
            <section className="content-grid single-column">
              <article className="panel">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Process activity</p>
                    <h2>Top processes</h2>
                  </div>
                  <span className="pill">{processes.length} sampled</span>
                </div>
                <p className="section-copy">
                  Ranked by CPU first, then memory usage. This uses `psutil`, which is lighter than driving `top` or
                  `htop` from the web app.
                </p>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>PID</th>
                        <th>Name</th>
                        <th>CPU</th>
                        <th>Memory</th>
                        <th>RSS</th>
                        <th>Threads</th>
                        <th>Command</th>
                      </tr>
                    </thead>
                    <tbody>
                      {processes.map((process) => (
                        <tr key={process.pid}>
                          <td>{process.pid}</td>
                          <td>
                            <div className="process-cell">
                              <strong>{process.name}</strong>
                              <span>{process.username ?? "unknown"}</span>
                            </div>
                          </td>
                          <td>{process.cpu_percent.toFixed(1)}%</td>
                          <td>{process.memory_percent.toFixed(2)}%</td>
                          <td>{bytesToHuman(process.memory_rss_bytes)}</td>
                          <td>{process.threads}</td>
                          <td className="command-cell">{process.command || process.name}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            </section>
          )}
        </>
      ) : (
        <section className="panel logrotate-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Retention</p>
              <h2>Log rotation policy</h2>
            </div>
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                const nextProfiles = [...profiles, { ...defaultProfile, name: `profile-${profiles.length + 1}` }];
                setProfiles(nextProfiles);
                setSelectedIndex(nextProfiles.length - 1);
              }}
            >
              Add profile
            </button>
          </div>

          <div className="logrotate-layout">
            <aside className="profile-list">
              {profiles.map((profile, index) => (
                <button
                  key={profile.name}
                  type="button"
                  className={index === selectedIndex ? "profile-item active" : "profile-item"}
                  onClick={() => setSelectedIndex(index)}
                >
                  <strong>{profile.name}</strong>
                  <span>{profile.path}</span>
                </button>
              ))}
            </aside>

            <div className="editor-grid">
              <form
                className="form-grid"
                onSubmit={(event) => {
                  event.preventDefault();
                  void persistProfiles(profiles);
                }}
              >
                <label>
                  Profile name
                  <input
                    value={selectedProfile.name}
                    onChange={(event) => updateSelectedProfile("name", event.target.value)}
                  />
                </label>
                <label>
                  Log path
                  <input
                    value={selectedProfile.path}
                    onChange={(event) => updateSelectedProfile("path", event.target.value)}
                  />
                </label>
                <label>
                  Frequency
                  <select
                    value={selectedProfile.frequency}
                    onChange={(event) =>
                      updateSelectedProfile("frequency", event.target.value as LogRotationProfile["frequency"])
                    }
                  >
                    <option value="daily">daily</option>
                    <option value="weekly">weekly</option>
                    <option value="monthly">monthly</option>
                  </select>
                </label>
                <label>
                  Rotate count
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={selectedProfile.rotate}
                    onChange={(event) => updateSelectedProfile("rotate", Number(event.target.value))}
                  />
                </label>
                <label>
                  Size threshold
                  <input
                    value={selectedProfile.size ?? ""}
                    onChange={(event) => updateSelectedProfile("size", event.target.value || null)}
                    placeholder="100m"
                  />
                </label>
                <div className="toggle-grid">
                  {(
                    [
                      ["compress", "Compress archives"],
                      ["delaycompress", "Delay compression"],
                      ["missingok", "Ignore missing files"],
                      ["notifempty", "Skip empty logs"],
                      ["copytruncate", "Copy then truncate"],
                      ["create", "Create new file after rotate"],
                    ] as const
                  ).map(([key, label]) => (
                    <label className="toggle" key={key}>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedProfile[key])}
                        onChange={(event) => updateSelectedProfile(key, event.target.checked)}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                {selectedProfile.create ? (
                  <div className="create-grid">
                    <label>
                      Create mode
                      <input
                        value={selectedProfile.create_mode ?? ""}
                        onChange={(event) => updateSelectedProfile("create_mode", event.target.value || null)}
                      />
                    </label>
                    <label>
                      Owner
                      <input
                        value={selectedProfile.create_owner ?? ""}
                        onChange={(event) => updateSelectedProfile("create_owner", event.target.value || null)}
                      />
                    </label>
                    <label>
                      Group
                      <input
                        value={selectedProfile.create_group ?? ""}
                        onChange={(event) => updateSelectedProfile("create_group", event.target.value || null)}
                      />
                    </label>
                  </div>
                ) : null}

                <div className="form-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => {
                      void validateLogrotateProfile(selectedProfile)
                        .then(setValidation)
                        .catch((requestError) => {
                          setError(requestError instanceof Error ? requestError.message : "Validation failed");
                        });
                    }}
                  >
                    Validate
                  </button>
                  <button className="primary-button" type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Save profiles"}
                  </button>
                </div>
              </form>

              <div className="preview-panel">
                <div className="section-heading compact">
                  <div>
                    <p className="eyebrow">Generated config</p>
                    <h3>Preview</h3>
                  </div>
                  <span className={validation?.valid ? "pill ok" : "pill warn"}>
                    {validation?.valid ? "valid" : "needs review"}
                  </span>
                </div>
                <pre>{validation?.config ?? "No preview yet"}</pre>
                {validation?.errors.length ? (
                  <div className="validation-errors">
                    {validation.errors.map((entry) => (
                      <p key={entry}>{entry}</p>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default App;
