param(
  [string]$Database = "unity_aid",
  [string]$BackupDirectory = (Join-Path $env:USERPROFILE "UnityAidBackups"),
  [int]$RetentionDays = 30
)

$ErrorActionPreference = "Stop"

if ($RetentionDays -lt 1) {
  throw "RetentionDays must be at least 1."
}
if ($Database -notmatch "^[A-Za-z0-9_]+$") {
  throw "Database must contain only letters, numbers, and underscores."
}

$dumpCommand = Get-Command "mysqldump" -ErrorAction SilentlyContinue
if (-not $dumpCommand) {
  throw "mysqldump was not found. Install the MySQL client tools and add them to PATH."
}

if (-not (Test-Path -LiteralPath $BackupDirectory)) {
  New-Item -ItemType Directory -Path $BackupDirectory -Force | Out-Null
}

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupPath = Join-Path $BackupDirectory "unity-aid-$timestamp.sql"
$partialPath = "$backupPath.partial"

try {
  & $dumpCommand.Source `
    "--login-path=unity-aid-backup" `
    "--ssl-mode=VERIFY_IDENTITY" `
    "--single-transaction" `
    "--no-tablespaces" `
    "--routines" `
    "--events" `
    "--triggers" `
    "--databases" `
    $Database `
    "--result-file=$partialPath"

  if ($LASTEXITCODE -ne 0) {
    throw "mysqldump failed with exit code $LASTEXITCODE."
  }
  if (-not (Test-Path -LiteralPath $partialPath) -or (Get-Item -LiteralPath $partialPath).Length -eq 0) {
    throw "mysqldump produced an empty backup file."
  }

  Move-Item -LiteralPath $partialPath -Destination $backupPath
  $cutoff = (Get-Date).AddDays(-$RetentionDays)
  Get-ChildItem -LiteralPath $BackupDirectory -Filter "unity-aid-*.sql" -File |
    Where-Object { $_.LastWriteTime -lt $cutoff } |
    Remove-Item -Force

  Write-Output "Backup completed: $backupPath"
}
catch {
  if (Test-Path -LiteralPath $partialPath) {
    Remove-Item -LiteralPath $partialPath -Force
  }
  throw
}
