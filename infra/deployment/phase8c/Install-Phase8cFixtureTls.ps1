$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$env:DOCKER_HOST = 'npipe:////./pipe/dockerDesktopLinuxEngine'
$name = 'edunest-phase8c-caddy'
$network = 'edunest-phase8c-fixture'
$address = '10.203.86.14'
$image = 'edunest-caddy:7d-stable-hardened'
$imageId = 'sha256:69d2f4b18e8f8f05438327972e6fb83eab33cd559c38e546fb429469c3fc2d6e'
$config = Join-Path $PSScriptRoot 'Caddyfile.fixture-public-tls'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
$backup = Join-Path $repo 'backups/phase8c/caddy-tls-rollback/Caddyfile'
$certs = Join-Path $env:LOCALAPPDATA 'EduNest/Phase8C/acme-production/certificates'
$hosts = @{
    'edunest-app.duckdns.org' = 'EduNest Phase 8C app fixture'
    'edunest-auth.duckdns.org' = 'EduNest Phase 8C auth fixture'
}

function Invoke-FixtureDocker {
    param([string[]]$DockerArguments)
    $result = docker.exe @DockerArguments 2>&1
    if ($LASTEXITCODE) { throw "Docker $($DockerArguments[0]) failed (exit $LASTEXITCODE)." }
    $result
}

function Test-FixtureHttps {
    param([string]$Container)
    foreach ($hostName in $hosts.Keys) {
        $result = Invoke-FixtureDocker @('exec', $Container, 'curl', '--noproxy', '*', '--silent',
            '--show-error', '--fail', '--max-time', '5', '--resolve', "${hostName}:443:127.0.0.1",
            '--write-out', '\n%{http_code} %{ssl_verify_result}\n%{certs}', "https://$hostName/__phase8c")
        $text = $result -join "`n"
        if (!$text.StartsWith("$($hosts[$hostName])`n200 0`n")) { throw "Unexpected strict TLS or fixture response for $hostName." }
        $match = [regex]::Match($text, '(?s)-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----')
        if (!$match.Success) { throw "Served certificate unavailable for $hostName." }
        $der = [Convert]::FromBase64String(($match.Value -replace '-----[^-]+-----|\s', ''))
        $served = [Security.Cryptography.X509Certificates.X509Certificate2]::new($der)
        try {
            if ($served.GetCertHashString([Security.Cryptography.HashAlgorithmName]::SHA256) -ne $fingerprints[$hostName]) {
                throw "Unexpected served leaf for $hostName."
            }
            "PASS: $Container $hostName HTTP 200; certificate chain, SNI and expected leaf verified."
        } finally { $served.Dispose() }
    }
}

if ((Get-FileHash -LiteralPath $backup -Algorithm SHA256).Hash -ne 'B36D58390B54B4A5ED08052927AED98246D00FAC3C4212ED74C82E74216BEA04') {
    throw 'The saved rollback Caddyfile differs from the verified internal fixture configuration.'
}
if ((Invoke-FixtureDocker @('image','inspect','--format','{{.Id}}',$image)) -ne $imageId) {
    throw 'Pinned fixture Caddy image mismatch.'
}
$state = Invoke-FixtureDocker @('inspect','--format','{{.State.Running}} {{.HostConfig.NetworkMode}} {{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}} {{json .HostConfig.PortBindings}}',$name)
if ($state -notmatch '^true edunest-phase8c-fixture 10\.203\.86\.14 (null|\{\})$') {
    throw 'Current fixture does not match the expected bridge, private address and port bindings.'
}
$priorConfig = Invoke-FixtureDocker @('exec',$name,'cat','/etc/caddy/Caddyfile')
if (($priorConfig -join "`n").Trim() -ne (Get-Content -LiteralPath $backup -Raw).Replace("`r`n","`n").Trim()) {
    throw 'The live fixture no longer matches the rollback configuration.'
}

$fingerprints = @{}
foreach ($hostName in $hosts.Keys) {
    $cert = [Security.Cryptography.X509Certificates.X509Certificate2]::new((Join-Path $certs "$hostName.crt"))
    try {
        $now = Get-Date
        if ($cert.GetNameInfo('DnsName', $false) -ne $hostName -or $cert.Issuer -notmatch "Let's Encrypt" -or
            $cert.Issuer -match 'STAGING' -or $now -lt $cert.NotBefore -or $now -gt $cert.NotAfter) {
            throw "Production certificate identity, issuer or validity failed for $hostName."
        }
        $fingerprints[$hostName] = $cert.GetCertHashString([Security.Cryptography.HashAlgorithmName]::SHA256)
        "$hostName issuer=$($cert.Issuer) validUntilUTC=$($cert.NotAfter.ToUniversalTime().ToString('o')) SHA256=$($fingerprints[$hostName])"
    } finally { $cert.Dispose() }
}

$common = @('--pull','never','--mount',"type=bind,source=$config,target=/etc/caddy/Caddyfile,readonly",
    '--mount',"type=bind,source=$certs,target=/certificates,readonly")
Invoke-FixtureDocker (@('run','--rm','--network','none','--entrypoint','caddy') + $common +
    @($image,'validate','--config','/etc/caddy/Caddyfile','--adapter','caddyfile')) | Out-Null
$test = 'edunest-phase8c-production-sni-check'
Invoke-FixtureDocker (@('run','--rm','-d','--name',$test,'--network','none') + $common + @($image)) | Out-Null
try {
    Start-Sleep -Seconds 1
    Test-FixtureHttps $test
} finally { Invoke-FixtureDocker @('stop',$test) | Out-Null }

Invoke-FixtureDocker @('stop',$name) | Out-Null
try {
    Invoke-FixtureDocker (@('run','--rm','-d','--name',$name,'--network',$network,'--ip',$address) + $common + @($image)) | Out-Null
    Start-Sleep -Seconds 1
    Test-FixtureHttps $name
    $published = Invoke-FixtureDocker @('port',$name)
    if ($published) { throw 'Unexpected host port publication.' }
    'PASS: production TLS fixture on the original private IP with no host port bindings.'
} catch {
    if (docker.exe ps --filter "name=^${name}$" --format '{{.Names}}') { Invoke-FixtureDocker @('stop',$name) | Out-Null }
    Invoke-FixtureDocker @('run','--rm','-d','--pull','never','--name',$name,'--network',$network,'--ip',$address,
        '--tmpfs','/data','--tmpfs','/config','--mount',"type=bind,source=$backup,target=/etc/caddy/Caddyfile,readonly",
        '--env','PHASE8C_APP_HOST=edunest-app.duckdns.org','--env','PHASE8C_AUTH_HOST=edunest-auth.duckdns.org',$image) | Out-Null
    throw 'Fixture cutover failed. The internal-CA rollback container was started.'
}
