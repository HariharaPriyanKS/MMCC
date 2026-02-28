$ErrorActionPreference = "Continue"

$ports = @(18180, 19190, 19299, 15101, 14100)
$pids = @()

foreach ($port in $ports) {
  $lines = netstat -ano | Select-String -Pattern (":$port")
  foreach ($line in $lines) {
    $text = ($line.ToString() -replace "\s+", " ").Trim()
    if ($text -match "LISTENING") {
      $parts = $text.Split(" ")
      $ownerPid = $parts[$parts.Length - 1]
      if ($ownerPid -match "^\d+$") {
        $pids += [int]$ownerPid
      }
    }
  }
}

$pids = $pids | Sort-Object -Unique

if (-not $pids -or $pids.Count -eq 0) {
  Write-Output "No emulator listeners found on configured ports."
  exit 0
}

foreach ($procId in $pids) {
  $proc = Get-Process -Id $procId
  if ($proc) {
    Write-Output "Stopping PID $procId ($($proc.ProcessName))"
    Stop-Process -Id $procId -Force
  }
}

Write-Output "Emulator port cleanup complete."
