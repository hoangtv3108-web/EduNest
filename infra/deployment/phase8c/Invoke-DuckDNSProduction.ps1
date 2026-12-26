param(
    [string]$AcmeEmail,
    [switch]$Renew
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$env:DOCKER_HOST = 'npipe:////./pipe/dockerDesktopLinuxEngine'
$image = 'goacme/lego@sha256:d8c8e7e1aa065077f9f8dedbf205219c637d29b727de25baf907eb2d112040f4'
$state = Join-Path $env:LOCALAPPDATA 'EduNest/Phase8C/acme-production'
$domains = 'edunest-app.duckdns.org', 'edunest-auth.duckdns.org'
$directory = 'https://acme-v02.api.letsencrypt.org/directory'

docker.exe image inspect $image --format '{{.Architecture}}' | Out-Null
if ($LASTEXITCODE) { throw 'Pinned lego image is unavailable.' }
New-Item -ItemType Directory -Path $state -Force | Out-Null
$stateDirectory = [IO.DirectoryInfo]::new($state)
$acl = [IO.FileSystemAclExtensions]::GetAccessControl($stateDirectory, [Security.AccessControl.AccessControlSections]::Access)
$acl.SetAccessRuleProtection($true, $false)
$principal = [Security.Principal.WindowsIdentity]::GetCurrent().User
foreach ($sid in $principal, ([Security.Principal.SecurityIdentifier]::new('S-1-5-18'))) {
    $rule = [Security.AccessControl.FileSystemAccessRule]::new(
        $sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
    $acl.SetAccessRule($rule)
}
[IO.FileSystemAclExtensions]::SetAccessControl($stateDirectory, $acl)

$lockPath = Join-Path $state '.issuance.lock'
$lock = [IO.File]::Open($lockPath, 'CreateNew', 'ReadWrite', 'None')
$secret = Join-Path $state ('duckdns-token-' + [guid]::NewGuid())
$token = $null
try {
    $pending = foreach ($domain in $domains) {
        $path = Join-Path $state "certificates/$domain.crt"
        if (!$Renew -and (Test-Path -LiteralPath $path)) {
            $cert = [Security.Cryptography.X509Certificates.X509Certificate2]::new($path)
            try {
                $dns = $cert.GetNameInfo('DnsName', $false)
                if ($dns -ne $domain -or $cert.Issuer -notmatch "Let's Encrypt" -or $cert.Issuer -match 'STAGING' -or $cert.NotAfter -le (Get-Date)) {
                    throw "Existing certificate for $domain requires review. Use the controlled renewal workflow."
                }
                "SKIP: valid production certificate already exists for $domain." | Write-Host
            } finally { $cert.Dispose() }
        } else { $domain }
    }
    if (!$pending) { return }

    if (!$AcmeEmail) {
        $emailInput = Read-Host 'ACME email (local only)' -AsSecureString
        try {
            $AcmeEmail = [Net.NetworkCredential]::new('', $emailInput).Password.Trim()
        } finally { $emailInput.Dispose() }
    }
    if ($AcmeEmail -notmatch '^[^@\s]+@[^@\s]+\.[^@\s]+$') { throw 'Enter a valid ACME email address.' }

    $token = Read-Host 'DuckDNS API token (local only)' -AsSecureString
    $value = [Net.NetworkCredential]::new('', $token).Password.Trim()
    if ($value -notmatch '^[0-9A-Fa-f-]{36}$') { throw 'Unexpected DuckDNS token format.' }
    [IO.File]::WriteAllText($secret, $value)
    $value = $null

    foreach ($domain in $pending) {
        # Separate orders are sequential. Lego waits for DNS propagation and cleans up its TXT challenge.
        $result = docker.exe run --rm --pull never `
            --mount "type=bind,source=$secret,target=/run/duckdns-token,readonly" `
            --mount "type=bind,source=$state,target=/state" `
            -e DUCKDNS_TOKEN_FILE=/run/duckdns-token -e DUCKDNS_PROPAGATION_TIMEOUT=180 `
            $image run --path /state --server $directory --email $AcmeEmail `
            --accept-tos --dns duckdns --domains $domain 2>&1 | Out-String
        $exitCode = $LASTEXITCODE
        if ($exitCode) {
            $reason = switch -Regex ($result) {
                'rateLimited|too many certificates|429 Too Many' { 'ACME rate limit'; break }
                'propagation|timed out waiting for' { 'DNS TXT propagation'; break }
                'unauthorized|invalid response|forbidden' { 'DuckDNS or ACME authorization'; break }
                default { 'unclassified ACME error' }
            }
            throw "ACME production failed for $domain (exit $exitCode, $reason)."
        }
        "PASS: production ACME command completed for $domain. Verify chain and SNI before serving."
    }
} finally {
    $value = $null
    if ($token) { $token.Dispose() }
    if (Test-Path -LiteralPath $secret) { Remove-Item -LiteralPath $secret }
    $lock.Dispose()
    Remove-Item -LiteralPath $lockPath
}
