# Universal Project Task Tracker

Enterprise **multi-project** task management platform. Create unlimited independent projects by configuration and CSV upload — **no code changes required**.

## Features

- **RBAC**: Super Admin, Project Admin, User
- **JWT + Refresh Token** auth with Remember Me, Forgot/Reset Password
- **Isolated projects**: separate users, tasks, dashboards, reports, workflow
- **CSV import**: map any columns → validate → preview → bulk import
- **Tasks**: full lifecycle, comments, history, checklists, dependencies, bulk ops
- **Dashboard & charts**: status, priority, monthly progress, user performance, trends
- **Reports**: CSV / Excel / PDF export
- **Notifications** & **Audit logs**
- **Dark / Light** Material UI theme
- **Docker**-ready production stack
- **Zero manual DB setup**: database, schema, and seed run automatically on first start

## Tech Stack

| Layer | Stack |
|-------|--------|
| Frontend | React 18, Vite, MUI, React Query, React Hook Form, Recharts, Axios |
| Backend | Node.js, Express, Sequelize, JWT, Multer, bcrypt, express-validator |
| Database | MySQL 8 (phpMyAdmin compatible) |
| Security | Helmet, CORS, rate limiting, parameterized ORM queries, httpOnly cookies |

## Prerequisites

- **Node.js 18+**
- **MySQL 8** running locally (XAMPP, WAMP, or standalone) — only the server must be up; no database or tables need to exist beforehand

---

## Quick Start (Local)

### Backend

```bash
cd backend
cp .env.example .env    # optional — defaults work with local MySQL root/no password
npm install
npm run dev
```

On first start the backend automatically:

1. Connects to the MySQL server
2. Creates `upt_tracker` if missing
3. Applies `database/schema.sql` if tables do not exist
4. Seeds roles, permissions, workflow, and Super Admin if the database is empty
5. Starts the API on **http://localhost:5000**

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000**

### Default login

| Field | Value |
|-------|--------|
| Email | `admin@upttracker.com` |
| Password | `Admin@123` |

Change `SEED_ADMIN_PASSWORD` in `backend/.env` before first boot in production.

---

## Quick Start (Docker)

Requires Docker and Docker Compose only — MySQL is included.

```bash
docker compose up --build
```

- App: **http://localhost:3000**
- API: **http://localhost:5000**
- Login: `admin@upttracker.com` / `Admin@123`

No manual database creation, schema import, or seed command is required.

---

## Startup Flow (Backend)

```
Load .env
    ↓
Wait for MySQL server
    ↓
CREATE DATABASE IF NOT EXISTS upt_tracker
    ↓
Connect to upt_tracker
    ↓
Run database/schema.sql (only if tables missing)
    ↓
Run seed (only if users table is empty)
    ↓
Start Express server
```

All steps are **idempotent** — safe to restart without duplicating data or dropping tables.

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env`:

| Variable | Description | Default |
|----------|-------------|---------|
| `DB_HOST` | MySQL host | `localhost` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_NAME` | Database name | `upt_tracker` |
| `DB_USER` | MySQL user | `root` |
| `DB_PASSWORD` | MySQL password | *(empty)* |
| `DB_CONNECT_RETRIES` | Startup retry count | `30` |
| `DB_CONNECT_DELAY_MS` | Delay between retries | `2000` |
| `SCHEMA_SQL_PATH` | Override schema file path | auto-detected |
| `JWT_ACCESS_SECRET` | Access token secret | **required** |
| `JWT_REFRESH_SECRET` | Refresh token secret | **required** |
| `SEED_ADMIN_EMAIL` | Bootstrap admin email | `admin@upttracker.com` |
| `SEED_ADMIN_PASSWORD` | Bootstrap admin password | `Admin@123` |

---

## Optional Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start API with auto bootstrap (recommended) |
| `npm run start` | Production start (`node src/server.js`) |
| `npm run seed` | Re-run seed manually (idempotent) |
| `npm run db:init` | Run bootstrap without starting the server |

---

## Adding a New Project (no code changes)

1. Login as **Super Admin**
2. **Projects → Create Project**
3. **CSV Import** → upload → map columns → validate → import
4. Assign **Project Admin** and team members

Each project is fully isolated: users, tasks, dashboard, reports, and workflow.

---

## Folder Structure

```
Reusable_Project_Task_Tracker/
├── backend/
│   ├── src/
│   │   ├── config/bootstrap.js   # automatic DB initialization
│   │   ├── services/seedService.js
│   │   ├── utils/ensureDatabase.js
│   │   ├── utils/schemaRunner.js
│   │   └── server.js             # entry point
│   └── package.json
├── frontend/
├── database/
│   ├── schema.sql                # applied automatically on first boot
│   └── sample_tasks.csv
├── docker-compose.yml
└── README.md
```

---

## API Documentation

See [docs/API.md](docs/API.md). Health check: `GET /health`

---

## Security Notes

- Passwords hashed with bcrypt
- JWT access + refresh tokens (rotated, stored hashed)
- Helmet, CORS, rate limiting
- Sequelize parameterized queries
- Change default admin password and JWT secrets in production
