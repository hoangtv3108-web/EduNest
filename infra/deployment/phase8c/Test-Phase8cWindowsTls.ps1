$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$hosts = @{
    'edunest-app.duckdns.org' = 'EduNest Phase 8C app fixture'
    'edunest-auth.duckdns.org' = 'EduNest Phase 8C auth fixture'
}
$certDir = Join-Path $env:LOCALAPPDATA 'EduNest/Phase8C/acme-production/certificates'
$warp = warp-cli.exe status | Out-String
if ($LASTEXITCODE -or $warp -notmatch 'Status update: Connected' -or $warp -notmatch 'Network: healthy') {
    throw 'WARP is not connected and healthy.'
}
$warpAddresses = @(Get-NetIPAddress -InterfaceAlias CloudflareWARP -AddressFamily IPv4 |
    Select-Object -ExpandProperty IPAddress)
if (!(curl.exe --version | Select-String -SimpleMatch 'Schannel')) { throw 'Windows curl must use Schannel.' }

foreach ($hostName in $hosts.Keys) {
    $local = [Security.Cryptography.X509Certificates.X509Certificate2]::new((Join-Path $certDir "$hostName.crt"))
    try {
        $expected = $local.GetCertHashString([Security.Cryptography.HashAlgorithmName]::SHA256)
    } finally { $local.Dispose() }

    $request = @('--noproxy','*','--silent','--show-error','--fail','--max-time','10',
        '--write-out','\nCODE=%{http_code} VERIFY=%{ssl_verify_result} LOCAL=%{local_ip} REMOTE=%{remote_ip}\n%{certs}',
        "https://$hostName/__phase8c")
    $response = curl.exe @request 2>&1 | Out-String
    $exit = $LASTEXITCODE
    if ($exit) { throw "$hostName failed Windows strict TLS or HTTP (curl exit $exit)." }
    $m = [regex]::Match($response, '(?m)^CODE=200 VERIFY=0 LOCAL=(\S+) REMOTE=10\.203\.86\.14\s*$')
    if (!$m.Success -or $m.Groups[1].Value -notin $warpAddresses -or !$response.StartsWith($hosts[$hostName])) {
        throw "$hostName failed the WARP source, target IP or origin marker check."
    }
    $leaf = [regex]::Match($response, '(?s)-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----')
    if (!$leaf.Success) { throw "$hostName did not return the served certificate." }
    $der = [Convert]::FromBase64String(($leaf.Value -replace '-----[^-]+-----|\s', ''))
    $certificate = [Security.Cryptography.X509Certificates.X509Certificate2]::new($der)
    try {
        $seen = $certificate.GetCertHashString([Security.Cryptography.HashAlgorithmName]::SHA256)
        if ($seen -ne $expected) { throw "$hostName served a different certificate through WARP." }
        "PASS: $hostName Windows Schannel exit=0, HTTP 200, WARP source, expected origin and SHA256=$seen."
    } finally { $certificate.Dispose() }
}
