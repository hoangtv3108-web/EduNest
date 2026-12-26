$ErrorActionPreference = 'Stop'
$script:EduNestUrl = 'https://app.edunest.test/'
$script:EduNestKey = Join-Path $env:USERPROFILE 'Downloads/edunest-pilot-key.pem'
$script:EduNestCa = Join-Path $env:USERPROFILE 'Downloads/edunest-aws-root.crt'
$script:EduNestFingerprint = '45B4308AA1EBE67C38D50CFB099EE68F4B0674ACF27E7366EC478AFB0ACFCE83'
$script:EduNestState = Join-Path $env:LOCALAPPDATA 'EduNest/AwsPilot/tunnel.json'
$script:EduNestProbe = Join-Path $PSScriptRoot '../../infra/deployment/aws-demo-probe.py'

function Assert-EduNestTrust {
    $hosts = Join-Path $env:SystemRoot 'System32/drivers/etc/hosts'
    $lines = Get-Content -LiteralPath $hosts | ForEach-Object { ($_ -split '#', 2)[0].Trim() }
    foreach ($name in @('app.edunest.test', 'auth.edunest.test')) {
        $matchesForHost = @($lines | Where-Object { ($_ -split '\s+') -contains $name })
        if ($matchesForHost.Count -ne 1 -or ($matchesForHost[0] -split '\s+')[0] -ne '127.0.0.1') {
            throw "Expected exactly one 127.0.0.1 hosts entry for $name. Check the hosts file as Administrator."
        }
        $addresses = @([Net.Dns]::GetHostAddresses($name))
        if (!$addresses -or @($addresses | Where-Object IPAddressToString -ne '127.0.0.1').Count) {
            throw "$name does not resolve exclusively to 127.0.0.1. An Administrator can run ipconfig /flushdns."
        }
    }
    $cert = [Security.Cryptography.X509Certificates.X509Certificate2]::new($script:EduNestCa)
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $fingerprint = [BitConverter]::ToString($sha.ComputeHash($cert.RawData)).Replace('-', '')
        $trusted = Get-Item -LiteralPath "Cert:/CurrentUser/Root/$($cert.Thumbprint)" -ErrorAction SilentlyContinue
        if ($fingerprint -ne $script:EduNestFingerprint -or !$trusted -or
            [BitConverter]::ToString($sha.ComputeHash($trusted.RawData)).Replace('-', '') -ne $script:EduNestFingerprint) {
            throw 'The Caddy CA does not match the verified certificate in Current User Trusted Root.'
        }
    } finally { $sha.Dispose(); $cert.Dispose() }
}

function Test-EduNestListener {
    foreach ($listener in [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()) {
        if ($listener.Port -eq 443 -and $listener.Address.ToString() -in @('127.0.0.1','0.0.0.0','::','::ffff:127.0.0.1')) { return $true }
    }
    return $false
}

function Invoke-EduNestProbe {
    & (Get-Command python.exe -ErrorAction Stop).Source $script:EduNestProbe https $script:EduNestCa
    if ($LASTEXITCODE -ne 0) { throw 'EduNest HTTPS verification failed. Check the tunnel and the remote service.' }
}

function Get-EduNestManagedProcess {
    if (!(Test-Path -LiteralPath $script:EduNestState -PathType Leaf)) { return }
    $state = Get-Content -Raw -LiteralPath $script:EduNestState | ConvertFrom-Json
    $process = Get-Process -Id $state.ProcessId -ErrorAction SilentlyContinue
    if ($process -and $process.ProcessName -eq 'ssh' -and $process.Path -eq $state.Executable -and
        $process.StartTime.ToUniversalTime().Ticks.ToString() -eq $state.StartTicks) { return $process }
}

function Invoke-EduNestLocked([scriptblock]$Action) {
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    $mutex = [Threading.Mutex]::new($false, "Local\EduNestAwsPilot-$sid")
    $owned = $false
    try {
        try { $owned = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $owned = $true }
        if (!$owned) { throw 'Another EduNest tunnel operation is already running.' }
        & $Action
    } finally { if ($owned) { $mutex.ReleaseMutex() }; $mutex.Dispose() }
}
