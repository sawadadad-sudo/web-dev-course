$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$log = "docker-check-$(Get-Date -Format yyyyMMdd-HHmmss).log"
Start-Transcript -Path $log
function Invoke-DockerCheck {
    Write-Host "docker $args"
    & docker @args
    if ($LASTEXITCODE -ne 0) { throw "Docker returned $LASTEXITCODE" }
}
try {
    Invoke-DockerCheck compose version
    Invoke-DockerCheck compose config -q
    Invoke-DockerCheck compose up --build -d --wait
    Invoke-DockerCheck compose ps
    Invoke-DockerCheck compose exec -T app node scripts/smoke.mjs
    Invoke-DockerCheck compose exec -T db psql -U postgres -d pharma -c "SELECT COUNT(*) FROM products;"
    Write-Host 'PASS'
} finally {
    Stop-Transcript
}
