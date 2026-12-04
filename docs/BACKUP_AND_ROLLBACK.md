# Backup and Rollback Runbook

## 1. Database Backups (PostgreSQL)

Always run a verified backup before deploying schema migrations or releasing a new API version.

### PowerShell (Docker Compose)
```powershell
./scripts/ops/backup-postgres.ps1
```

### Bash / Linux / CI
```bash
./scripts/ops/backup-postgres.sh
```

Store encrypted backup dumps off-host (e.g., private S3 bucket with Server-Side Encryption and lifecycle retention).

## 2. Database Restore / Rollback

Because Flyway Community uses forward-only migrations (`V1`–`V4`), database rollback must restore the pre-release `pg_dump` snapshot:

```bash
./scripts/ops/restore-postgres.sh ./backups/kalasathi_YYYYMMDD_HHMMSS.dump
```

## 3. Application Rollback

### Docker Compose
1. Tag or retain the previous `kalasathi-api` image before upgrading (`docker tag kalagiri-api:latest kalagiri-api:previous`).
2. To roll back:
   ```bash
   docker compose -f docker-compose.prod.yml stop api
   docker tag kalagiri-api:previous kalagiri-api:latest
   docker compose -f docker-compose.prod.yml up -d api
   ```

### Render / Vercel
- **Render (Spring Boot API):** Use Render Dashboard -> *Deploys* -> *Rollback to this deploy* for the previous passing image, after restoring the database snapshot if a migration changed columns/constraints.
- **Vercel (Frontend SPA):** Use Vercel Dashboard -> *Deployments* -> *Instant Rollback* to the previous production deployment.
