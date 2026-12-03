# CodeTogether

**Solve together. Grow together.**

CodeTogether is a private, collaborative LeetCode study platform where friends can track individual LeetCode progress, form invite-only study groups, and compete on transparent weekly leaderboards backed by historical snapshots.

## Architecture

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Lucide icons, Recharts (`frontend/`)
- **Backend:** Python FastAPI modular monolith, SQLAlchemy 2.0, Pydantic, Alembic (`backend/`)
- **Database:** PostgreSQL 16 (`db` service in Docker Compose)
- **External Data Source:** `alfa-leetcode-api` — in production it runs as the self-hosted `leetcode-api` sidecar in the compose stack; manual refresh with configurable cooldown

## Repository Layout

```text
codetogether/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # Auth, Users, LeetCode, Groups, Health endpoints
│   │   ├── core/            # Config, DB session DI, Scrypt/JWT security, errors
│   │   ├── models/          # SQLAlchemy 2.0 ORM models
│   │   ├── repositories/    # Data-access layer
│   │   ├── schemas/         # Typed Pydantic request/response schemas
│   │   ├── services/        # Business logic, LeetCode client/normalizer, leaderboard
│   │   ├── utils/           # Timezone week-bound & cooldown helpers
│   │   └── main.py
│   ├── migrations/          # Alembic configuration & initial schema migration
│   └── tests/               # Pytest unit & integration tests
├── frontend/
│   └── src/
│       ├── app/             # Auth, Dashboard, Groups, Leaderboard, Progress, Profile, Settings
│       ├── components/      # UI primitives, navigation shell, charts, leaderboard table
│       ├── hooks/           # Auth context hook
│       ├── lib/             # Centralized API client & date utilities
│       └── types/           # TypeScript API interfaces
├── docker-compose.yml       # Local development stack
├── docker-compose.prod.yml  # Production configuration (Caddy, backups)
├── Caddyfile                # TLS reverse proxy for production
├── scripts/backup.sh        # Postgres pg_dump backup + rotation
└── .env.example
```

## Quick Start (Docker Compose)

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL, FastAPI (runs Alembic migrations automatically), and Next.js:
   ```bash
   docker compose up --build
   ```
3. Open the apps:
   - Frontend: `http://localhost:3000`
   - Backend API docs: `http://localhost:8000/docs`
   - Health check: `http://localhost:8000/health`

## Local Development (Without Docker)

### Backend

```bash
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Run backend tests & linting:

```bash
cd backend
pytest
ruff check app tests
```

### Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Verify frontend types & lint:

```bash
cd frontend
npm run typecheck
npm run lint
npm run build
```

## Deploying on Oracle Cloud Free Tier

The whole stack runs on a single always-free Ampere A1 (ARM) instance via `docker-compose.prod.yml`. Caddy terminates TLS and proxies to the Next.js server, which in turn proxies `/api/v1` to the internal FastAPI service — the backend and database are never exposed publicly.

> Use the **Ampere A1** shape (up to 4 OCPU / 24 GB RAM, always free). The 1 GB AMD micro shape is too small for Next.js + FastAPI + Postgres.

### 1. Provision the instance

- Create a `VM.Standard.A1.Flex` instance (Ubuntu 22.04+, 2–4 OCPU, 8+ GB RAM).
- Note the public IP and point your domain's `A` record at it.

### 2. Open ports 80/443 in both layers

Oracle blocks traffic in two places; open both:

- **Security List / NSG** — add ingress rules for TCP `80` and `443` (source `0.0.0.0/0`). This can only be done in the OCI console / CLI.
- **Instance firewall** — the Ubuntu image also filters with iptables. `scripts/oracle-bootstrap.sh` (step 3) handles this, or do it by hand:

  ```bash
  sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
  sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
  sudo netfilter-persistent save   # requires: sudo apt install iptables-persistent
  ```

### 3. Bootstrap the instance

From your machine, stream the bootstrap script over SSH. It installs Docker if missing, adds your user to the `docker` group, opens 80/443 in iptables, and persists the rules:

```bash
ssh ubuntu@<public-ip> 'bash -s' < scripts/oracle-bootstrap.sh
```

### 4. Configure and deploy

The deploy script rsyncs the working tree to the server and (re)builds the stack. Secrets stay on the server — create `.env` there first, from `.env.prod.example`:

```bash
ssh ubuntu@<public-ip> 'sudo mkdir -p /opt/codetogether && sudo chown $USER: /opt/codetogether'
scp .env.prod.example ubuntu@<public-ip>:/opt/codetogether/.env
ssh ubuntu@<public-ip> 'cd /opt/codetogether && $EDITOR .env'   # fill in real values
```

Generate the random values locally so you can keep a copy:

```bash
openssl rand -hex 32   # use for SECRET_KEY, POSTGRES_PASSWORD, and inside DATABASE_URL
```

Then deploy from this checkout (re-run the same command for every update):

```bash
DEPLOY_HOST=<public-ip> scripts/deploy.sh
```

The server needs: `DOMAIN` (your domain), `POSTGRES_*`, `DATABASE_URL` pointing at `db:5432`, `SECRET_KEY`, `CORS_ORIGINS=https://your-domain.com`, and `NEXT_PUBLIC_API_URL=/api/v1`. The compose file fails fast if any are missing.

Caddy fetches a Let's Encrypt certificate automatically once DNS resolves and the ports are open. Visit `https://your-domain.com`.

### 5. Backups and restore

A `backup` sidecar dumps the database with `pg_dump` into `./backups/` on the host every `BACKUP_INTERVAL_SECONDS` (default 24h) and deletes files older than `BACKUP_RETENTION_DAYS` (default 14). Backups are gitignored. Restore with:

```bash
gunzip -c backups/codetogether_<timestamp>.sql.gz \
  | docker compose -f docker-compose.prod.yml exec -T db \
      sh -c 'exec psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

For offsite safety, sync `./backups/` to Oracle Object Storage (or any remote) with a host cron job using `rclone` or the `oci` CLI.

### Production hardening notes

- `/auth/register` and `/auth/login` are rate limited per client IP (`AUTH_RATE_LIMIT_REQUESTS`, `AUTH_RATE_LIMIT_WINDOW_SECONDS`). The limiter is in-memory per worker; with 2 workers the effective limit is roughly 2x — use Redis if you need a strict global limit.
- The backend and frontend images run as non-root users.
- API docs (`/docs`, `/redoc`, `/openapi.json`) are disabled when `ENVIRONMENT=production`.

## Weekly Leaderboard Methodology

- Counts **unique accepted problem slugs** per member between **Monday 00:00:00 and Sunday 23:59:59** in the group's configured IANA timezone.
- Repeated accepted submissions for the same problem in the same week are counted only once.
- Manual synchronization timestamps (`last_synced_at`) are shown next to every member.
- If a member's tracked submission window does not cover the start of the week (due to upstream recent-submission window limits or not yet syncing), the leaderboard explicitly marks coverage as **Incomplete** rather than silently inferring missing activity as zero.
