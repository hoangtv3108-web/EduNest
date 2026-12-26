param(
    [Parameter(Mandatory)] [string] $KeyFile,
    [Parameter(Mandatory)] [string] $EvidenceDirectory,
    [ValidatePattern('^vm-evidence-[a-z0-9-]+$')] [string] $Capture = 'vm-evidence-final',
    [switch] $SoakExisting,
    [switch] $MixedExisting,
    [switch] $ExcelTimeoutExisting,
    [ValidateSet('read','mixed')] [string] $Controlled
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$KeyFile = (Resolve-Path -LiteralPath $KeyFile).Path
$out = (New-Item -ItemType Directory -Force -Path $EvidenceDirectory).FullName
$guest = 'edunest@127.0.0.1'
$options = @('-i',$KeyFile,'-o','IdentitiesOnly=yes','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes',
             '-o','HostKeyAlgorithms=ssh-ed25519','-o','ConnectTimeout=8')
$script = @'
set -eu
umask 077
cd "$HOME/edunest-phase7a2-final"
test ! -e /var/run/reboot-required
test "$(nproc)" = 2
docker run --rm --pull never --network none --entrypoint /bin/sh edunest-keycloak:pilot-2gb -c 'exit 0'
capture=$1
mkdir "$capture"
sampler=infra/deployment/collect-vm-2gb.sh
project=edunest-phase7a2-vm
compose() {
  docker compose --env-file .env.vm-lab -p "$project" -f docker-compose.prod.yml -f infra/performance/compose.loopback.yml -f infra/deployment/compose.2gb.yml -f infra/deployment/compose.2gb-vm-lab.yml "$@"
}
started=$(date +%s)
compose config --quiet
if [ "$2" = start ]; then
    nohup env VM_SAMPLE_COUNT=90 sh "$sampler" "$capture" cold-start "$project" >"$capture/cold-collector.log" 2>&1 </dev/null &
    date -u +startup=%FT%TZ
    compose up -d --force-recreate --pull never --no-build
fi
i=0
until docker cp "$project-caddy-1:/data/caddy/pki/authorities/local/root.crt" ./vm-lab-ca.crt 2>/dev/null; do
    i=$((i+1)); test "$i" -lt 60; sleep 3
done
i=0
while :; do
    app=$(curl --noproxy '*' --cacert vm-lab-ca.crt -s --max-time 3 -o /dev/null -w '%{http_code}' 'https://app.phase6.localhost:18443/api/hoc-vien?page=0' || :)
    auth=$(curl --noproxy '*' --cacert vm-lab-ca.crt -s --max-time 3 -o /dev/null -w '%{http_code}' 'https://auth.phase6.localhost:18443/realms/edunest/.well-known/openid-configuration' || :)
    if test "$app" = 401 && test "$auth" = 200; then break; fi
    i=$((i+1)); test "$i" -lt 100; sleep 3
done
date -u +ready=%FT%TZ
printf 'readiness_seconds=%s\napi_unauthorized=%s\noidc_discovery=%s\n' "$(($(date +%s)-started))" "$app" "$auth"
docker ps --filter "label=com.docker.compose.project=$project" --format '{{.Names}} {{.Ports}}'
VM_SAMPLE_COUNT=24 sh "$sampler" "$capture" app-idle "$project"
nohup env VM_SAMPLE_COUNT=1650 sh "$sampler" "$capture" soak "$project" >"$capture/workload-collector.log" 2>&1 </dev/null &
echo "$!" >"$capture/workload-collector.pid"
exit 0
'@

$tunnel = $null
$captureStarted = $false
try {
    $mode = if ($SoakExisting -or $MixedExisting -or $ExcelTimeoutExisting -or $Controlled) { 'existing' } else { 'start' }
    ($script -replace "`r",'') + "`n" | ssh @options -p 2222 $guest "sh -s -- '$Capture' '$mode'" 2>&1 |
        Tee-Object -FilePath (Join-Path $out 'vm-startup-final.log')
    $captureStarted = $true
    scp @options -P 2222 "${guest}:edunest-phase7a2-final/vm-lab-ca.crt" (Join-Path $out 'vm-lab-ca.crt')
    $startInfo = [Diagnostics.ProcessStartInfo]::new('ssh')
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true
    foreach ($arg in ($options + @('-p','2222','-o','ExitOnForwardFailure=yes','-o','ServerAliveInterval=20',
                                    '-N','-L','127.0.0.1:18443:127.0.0.1:18443',$guest))) {
        $startInfo.ArgumentList.Add($arg)
    }
    $tunnel = [Diagnostics.Process]::Start($startInfo)
    Start-Sleep -Seconds 2
    if ($tunnel.HasExited) { throw 'SSH forward on 18443 could not be opened' }

    $env:PHASE6_CA_FILE = Join-Path $out 'vm-lab-ca.crt'
    $env:PILOT_SSH_KEY_FILE = $KeyFile
    $env:PILOT_PORT = '18443'
    $env:PILOT_PROJECT = 'edunest-phase7a2-vm'
    $env:PILOT_RUN_ID = $Capture
    $env:PHASE7A_DB_CONTAINER = ssh @options -p 2222 $guest 'docker inspect --format "{{.Id}}" edunest-phase7a2-vm-db-1'
    $env:PHASE6_KEYCLOAK_CONTAINER = ssh @options -p 2222 $guest 'docker inspect --format "{{.Id}}" edunest-phase7a2-vm-keycloak-1'
    $log = Join-Path $out 'vm-workload-final.log'
    if ($Controlled) {
        node "$PSScriptRoot/full-vm-workload.cjs" "--controlled-$Controlled" 2>&1 | Tee-Object -FilePath $log
    } elseif ($ExcelTimeoutExisting) {
        node "$PSScriptRoot/full-vm-workload.cjs" '--excel-timeout-existing' 2>&1 | Tee-Object -FilePath $log
    } elseif ($MixedExisting) {
        node "$PSScriptRoot/full-vm-workload.cjs" '--mixed-existing' 2>&1 | Tee-Object -FilePath $log
    } elseif ($SoakExisting) {
        node "$PSScriptRoot/full-vm-workload.cjs" '--soak-existing' 2>&1 | Tee-Object -FilePath $log
    } else {
        node "$PSScriptRoot/full-vm-workload.cjs" 2>&1 | Tee-Object -FilePath $log
    }
} finally {
    if ($tunnel -and !$tunnel.HasExited) { $tunnel.Kill() }
    $PSNativeCommandUseErrorActionPreference = $false
    if ($captureStarted) {
        $stop = @'
set -eu
cd "$HOME/edunest-phase7a2-final"
capture=$1
pid=$(cat "$capture/workload-collector.pid")
case "$pid" in ''|*[!0-9]*) exit 2 ;; esac
case "$(ps -o args= -p "$pid")" in
    *"collect-vm-2gb.sh $capture soak edunest-phase7a2-vm"*) kill -TERM "$pid"; sleep 3 ;;
esac
docker ps -a --filter label=com.docker.compose.project=edunest-phase7a2-vm --format '{{.Names}} {{.Status}}'
exit 0
'@
        ($stop -replace "`r",'') + "`n" | ssh @options -p 2222 $guest "sh -s -- '$Capture'" |
            Set-Content -LiteralPath (Join-Path $out 'vm-final-containers.txt')
    }
    scp @options -P 2222 -r "${guest}:edunest-phase7a2-final/$Capture" $out
}
