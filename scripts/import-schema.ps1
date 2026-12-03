param(
  [string]$Database = "unity_aid",
  [string]$LoginPath = "unity-aid-schema-admin"
)

$ErrorActionPreference = "Stop"

if ($Database -notmatch "^[A-Za-z0-9_]+$") {
  throw "Database must contain only letters, numbers, and underscores."
}
if ($LoginPath -notmatch "^[A-Za-z0-9_-]+$") {
  throw "LoginPath must contain only letters, numbers, hyphens, and underscores."
}

$mysqlCommand = Get-Command "mysql" -ErrorAction SilentlyContinue
if (-not $mysqlCommand) {
  throw "mysql was not found. Install the MySQL client tools and add them to PATH."
}

$schemaPath = (Resolve-Path (Join-Path $PSScriptRoot "..\unity_aid_mysql.sql")).Path
$command = 'mysql --login-path={0} --ssl-mode=VERIFY_IDENTITY {1} < "{2}"' -f `
  $LoginPath, $Database, $schemaPath

& $env:ComSpec /d /c $command
if ($LASTEXITCODE -ne 0) {
  throw "Schema import failed with exit code $LASTEXITCODE."
}

Write-Output "Schema imported into database '$Database'."
