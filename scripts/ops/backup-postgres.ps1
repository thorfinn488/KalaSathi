param(
    [string]$Container = "kalagiri-postgres-1",
    [string]$Database = "kalasathi",
    [string]$Username = "kalasathi",
    [string]$BackupDir = ".\backups"
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $BackupDir "${Database}_${timestamp}.dump"

Write-Host "Creating compressed PostgreSQL backup at $outFile..."
docker exec $Container pg_dump -U $Username -d $Database -Fc > $outFile
if ($LASTEXITCODE -ne 0) {
    throw "pg_dump failed with exit code $LASTEXITCODE"
}

Write-Host "Verifying backup archive integrity..."
docker exec -i $Container pg_restore --list < $outFile | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw "pg_restore verification failed with exit code $LASTEXITCODE"
}

Write-Host "Backup completed and verified: $outFile"
