param(
    [Parameter(Mandatory)] [int] $BackendProcessId,
    [Parameter(Mandatory)] [string] $Directory,
    [ValidateRange(1, 40)] [int] $Samples = 12
)
$ErrorActionPreference = 'Stop'
$db = $env:PHASE6_DB
if ($db -notmatch '^edunest_phase6_[abcd]_[a-z0-9]+$') { throw 'Synthetic database required' }
$psql = $env:PHASE6_PSQL
for ($sample = 0; $sample -lt $Samples; $sample++) {
    $process = Get-Process -Id $BackendProcessId -ErrorAction SilentlyContinue
    if (!$process) { break }
    $processSample = @{
        utc = [DateTime]::UtcNow.ToString('o')
        cpu_seconds = $process.CPU
        rss_bytes = $process.WorkingSet64
        threads = $process.Threads.Count
    }
    Add-Content -LiteralPath (Join-Path $Directory 'backend-process.jsonl') ($processSample | ConvertTo-Json -Compress)
    & jstat -gc $BackendProcessId |
        Add-Content -LiteralPath (Join-Path $Directory 'jvm-gc.txt')
    & $psql -XwAt -h 127.0.0.1 -p 55432 -U edunest -d $db -c @'
SELECT json_build_object(
  'utc', now() AT TIME ZONE 'UTC',
  'connections', count(*),
  'active', count(*) FILTER (WHERE state='active'),
  'lock_wait', count(*) FILTER (WHERE wait_event_type='Lock'),
  'deadlocks', (SELECT deadlocks FROM pg_stat_database WHERE datname=current_database()),
  'queue_open', (SELECT count(*) FROM sms_reminder_event WHERE
                   state IN ('PENDING','RETRY_PENDING','FALLBACK_PENDING','PROCESSING')),
  'queue_unknown', (SELECT count(*) FROM sms_reminder_event WHERE state='UNKNOWN'))
FROM pg_stat_activity WHERE datname=current_database() AND pid <> pg_backend_pid()
'@ | Add-Content -LiteralPath (Join-Path $Directory 'postgres-resources.jsonl')
    Start-Sleep -Seconds 8
}
