param(
    [Parameter(Mandatory)]
    [string]$AcmeEmail
)

$ErrorActionPreference = 'Stop'
$env:DOCKER_HOST = 'npipe:////./pipe/dockerDesktopLinuxEngine'
$image = 'goacme/lego@sha256:d8c8e7e1aa065077f9f8dedbf205219c637d29b727de25baf907eb2d112040f4'
$stage = Join-Path $env:LOCALAPPDATA 'EduNest/Phase8C/acme-staging'
$secret = Join-Path $stage ('duckdns-token-' + [guid]::NewGuid())
$domains = 'edunest-app.duckdns.org', 'edunest-auth.duckdns.org'

docker.exe image inspect $image --format '{{index .RepoTags 0}}' | Out-Null
if ($LASTEXITCODE) { throw 'Install the pinned lego image first.' }
New-Item -ItemType Directory -Path $stage -Force | Out-Null
$token = Read-Host 'DuckDNS API token (local only)' -AsSecureString
$tokenValue = [Net.NetworkCredential]::new('', $token).Password
if ($tokenValue -notmatch '^[0-9A-Fa-f-]{36}$') { throw 'Unexpected DuckDNS token format.' }

try {
    [IO.File]::WriteAllText($secret, $tokenValue)
    foreach ($name in $domains) {
        # Discard raw ACME logs since they may include provider request details.
        docker.exe run --rm --pull never `
            --mount "type=bind,source=$secret,target=/run/duckdns-token,readonly" `
            --mount "type=bind,source=$stage,target=/state" `
            -e DUCKDNS_TOKEN_FILE=/run/duckdns-token -e DUCKDNS_PROPAGATION_TIMEOUT=180 `
            $image run --path /state --server https://acme-staging-v02.api.letsencrypt.org/directory `
            --email $AcmeEmail --accept-tos --dns duckdns --domains $name *> $null
        if ($LASTEXITCODE) { throw "ACME staging failed for $name (exit $LASTEXITCODE)." }
        $certificate = Join-Path $stage "certificates/$name.crt"
        if (!(Test-Path -LiteralPath $certificate)) { throw "Missing staging certificate for $name." }
        $cert = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($certificate)
        try {
            $dns = $cert.GetNameInfo([System.Security.Cryptography.X509Certificates.X509NameType]::DnsName, $false)
            if ($dns -ne $name -or $cert.Issuer -notmatch 'STAGING') {
                throw "Unexpected certificate identity or staging issuer for $name."
            }
            "PASS: staging certificate identity/issuer for $name. Verify Caddy SNI before requesting production."
        } finally { $cert.Dispose() }
    }
} finally {
    $token.Dispose()
    $tokenValue = $null
    if (Test-Path -LiteralPath $secret) { Remove-Item -LiteralPath $secret }
}
