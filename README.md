# Linux Monitor

Full-stack Linux system monitor with:

- A FastAPI backend for host metrics, open port inspection, and logrotate profile management
- A React + TypeScript frontend dashboard
- A UI for configuring log rotation rules and previewing generated `logrotate` config

## Tech stack

- Backend: FastAPI, Pydantic, psutil
- Frontend: React, TypeScript, Vite
- Styling: plain CSS with CSS variables

Python is a better fit for Linux host inspection and process data, while React keeps the dashboard maintainable as the UI expands.

## Project structure

```text
backend/
  app/
    main.py
    schemas.py
    services/
  data/
frontend/
  src/
```

## Backend setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --reload --port 8000
```

## Frontend setup

```bash
cd frontend
npm install
npm run dev
```

The frontend expects the API at `http://localhost:8000`.

## Features

- Live system overview: CPU, memory, swap, disk, load average, uptime
- Per-core CPU usage
- Open TCP/UDP listening port inspection using `ss`
- Log rotation profile editor with JSON persistence
- Generated `logrotate` preview and validation endpoint

## Notes on log rotation

The app stores profile data in `backend/data/logrotate_profiles.json` and generates a valid `logrotate` snippet from it. Applying the generated config to `/etc/logrotate.d/` usually requires elevated privileges, so this project exposes validation and generation in the web UI and keeps system installation as an explicit operator step.

If you want to extend this into a system management tool, add an authenticated admin path and a privileged service layer before allowing direct writes into `/etc/logrotate.d`.

