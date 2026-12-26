$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$env:DOCKER_HOST = 'npipe:////./pipe/dockerDesktopLinuxEngine'
$image = 'cloudflare/cloudflared@sha256:cfe98613e211b393c5dd7dfd7adc4d302a16d87d7601b5f193edf343cc1e0254'
$network = 'edunest-phase8c-fixture'
$name = 'edunest-phase8c-cloudflared'
$tunnelId = '84fd853f-6300-4e55-a6fb-987a93b8e0a1'
$ownerLabel = 'com.edunest.phase8c.connector'
$profile = Join-Path $env:LOCALAPPDATA 'EduNest/Phase8C'
$secret = Join-Path $profile ('tunnel-token-' + [guid]::NewGuid())

$origin = docker.exe inspect --format '{{.State.Running}} {{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}} {{json .HostConfig.PortBindings}}' edunest-phase8c-caddy
if ($LASTEXITCODE -or $origin -notmatch '^true 10\.203\.86\.14 (null|\{\})$') { throw 'Expected a running private fixture without published ports.' }
$existing = docker.exe ps -a --filter "name=^${name}$" --format '{{.ID}} {{.State}} {{.Label "com.edunest.phase8c.connector"}}'
if ($LASTEXITCODE) { throw 'Unable to list Docker containers.' }
if ($existing -and $existing -notmatch "^[0-9a-f]+ (exited|created|dead) $tunnelId$") {
    throw 'A running or unmanaged connector with this name already exists.'
}
New-Item -ItemType Directory -Path $profile -Force | Out-Null
$token = Read-Host 'Cloudflare tunnel token (local only)' -AsSecureString
$container = $null
$ready = $false

try {
    $tokenValue = [Net.NetworkCredential]::new('', $token).Password.Trim()
    try {
        $tokenData = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($tokenValue)) | ConvertFrom-Json
        $decodedTunnel = [guid]::Parse($tokenData.t).ToString()
        if (!$tokenData.a -or ![Convert]::FromBase64String($tokenData.s).Length) { throw 'Missing tunnel credentials.' }
    } catch {
        throw 'Invalid tunnel token format. Paste only the value after --token from the Docker setup screen.'
    } finally { $tokenData = $null }
    if ($decodedTunnel -ne $tunnelId) { throw 'The token belongs to a different Cloudflare Tunnel.' }

    if ($existing) {
        docker.exe rm ($existing -split ' ')[0] | Out-Null
        if ($LASTEXITCODE) { throw 'Unable to remove the previously stopped fixture connector.' }
    }
    [IO.File]::WriteAllText($secret, $tokenValue)
    $tokenValue = $null
    $container = docker.exe create --pull never --name $name --network $network --label "$ownerLabel=$tunnelId" `
        --mount "type=bind,source=$secret,target=/run/tunnel-token,readonly" `
        $image tunnel --no-autoupdate --protocol http2 --metrics 127.0.0.1:20241 run --token-file /run/tunnel-token
    if ($LASTEXITCODE -or !$container) { throw 'Docker could not create the fixture connector.' }
    docker.exe start $container | Out-Null
    if ($LASTEXITCODE) { throw 'Docker could not start the fixture connector.' }

    $diagnosis = 'No Cloudflare edge registration observed.'
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        $state = docker.exe inspect --format '{{.State.Status}} {{.State.ExitCode}} {{.HostConfig.NetworkMode}} {{json .HostConfig.PortBindings}}' $container
        if ($LASTEXITCODE) { throw 'Could not read Docker status for the connector.' }
        if ($state -notmatch "^(\w+) (\d+) $network (null|\{\})$") { throw 'Unexpected connector network or port binding.' }
        $status = $Matches[1]
        $exitCode = $Matches[2]
        $logs = docker.exe logs $container 2>&1 | Out-String
        if ($LASTEXITCODE) { throw 'Could not read connector logs.' }
        $diagnosis = switch -Regex ($logs) {
            'Failed to read token file' { 'Cloudflared could not read the mounted token file.'; break }
            'token is not valid|unauthorized|invalid tunnel secret|authentication failed|failed to authenticate' { 'Cloudflare rejected the tunnel credentials. Verify the token in the Docker setup screen.'; break }
            'failed to (dial|resolve)|timeout.*7844|no such host|network is unreachable' { 'Cloudflared reported an outbound DNS or transport error.'; break }
            default { 'No recognized Cloudflare startup error in the connector logs.' }
        }
        if ($status -ne 'running') { throw "Connector exited with code $exitCode. $diagnosis" }
        $registrations = [regex]::Matches($logs, 'Registered tunnel connection').Count
        if ($logs -match "tunnelID=$tunnelId\b" -and $registrations -gt 0) {
            $ready = $true
            "PASS: expected fixture tunnel registered over HTTP/2 ($registrations edge connection(s)); no host ports published."
            break
        }
        Start-Sleep -Seconds 2
    }
    if (!$ready) { throw "Connector did not register within 40 seconds. $diagnosis" }
} finally {
    $token.Dispose()
    $tokenValue = $null
    if ($container -and !$ready -and (docker.exe inspect --format '{{.State.Running}}' $container 2>$null) -eq 'true') {
        docker.exe stop $container 2>$null | Out-Null
    }
    if (Test-Path -LiteralPath $secret) { Remove-Item -LiteralPath $secret }
}
