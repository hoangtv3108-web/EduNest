[CmdletBinding()]
param([switch]$PrepareOnly)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$backend = Join-Path $root 'backend'
$classPathFile = Join-Path $backend 'target/esms-sandbox-classpath.txt'
$maven = (Get-Command mvn.cmd -ErrorAction Stop).Source
$java = (Get-Command java.exe -ErrorAction Stop).Source

Push-Location $backend
try {
    & $maven -o -B '-Dtest=EsmsSandboxProviderTest,SmsProviderTest' test dependency:build-classpath '-Dmdep.includeScope=runtime' "-Dmdep.outputFile=$classPathFile"
    if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $classPathFile)) {
        throw 'Local build or SMS tests failed before any credential was read.'
    }
} finally {
    Pop-Location
}
if ($PrepareOnly) { return }

Write-Host 'eSMS Sandbox only. Enter a Vietnamese mobile number you control. This request does not deliver an SMS.'
$process = $null
$apiKey = $secretKey = $phone = $null
$request = $bytes = $null
try {
    $apiKey = Read-Host 'eSMS ApiKey (hidden)' -AsSecureString
    $secretKey = Read-Host 'eSMS SecretKey (hidden)' -AsSecureString
    $phone = Read-Host 'Sandbox mobile number (hidden)' -AsSecureString
    $request = @{
        apiKey = [Net.NetworkCredential]::new('', $apiKey).Password.Trim()
        secretKey = [Net.NetworkCredential]::new('', $secretKey).Password.Trim()
        phone = [Net.NetworkCredential]::new('', $phone).Password.Trim()
    } | ConvertTo-Json -Compress
    $info = [Diagnostics.ProcessStartInfo]::new()
    $info.FileName = $java
    $libraries = (Get-Content -LiteralPath $classPathFile -Raw).Trim()
    $classes = Join-Path $backend 'target/classes'
    $info.Arguments = '-cp "{0};{1}" com.edunest.backend.nhacno.EsmsSandboxProvider' -f $classes,$libraries
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.RedirectStandardInput = $true
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    $process = [Diagnostics.Process]::Start($info)
    $output = $process.StandardOutput.ReadToEndAsync()
    $errorOutput = $process.StandardError.ReadToEndAsync()
    $bytes = [Text.UTF8Encoding]::new($false).GetBytes($request)
    $process.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
    $process.StandardInput.BaseStream.Close()
    if (!$process.WaitForExit(25000)) {
        $process.Kill()
        throw 'eSMS Sandbox timed out. No automatic retry.'
    }
    $result = $output.GetAwaiter().GetResult().Trim()
    $null = $errorOutput.GetAwaiter().GetResult()
    if ($result -notmatch '^eSMS Sandbox: (SUBMITTED|FAILED|UNKNOWN) \(ESMS_[A-Z0-9_]+\)$') {
        throw 'eSMS Sandbox did not return a recognized status. Check Java and HTTPS connectivity.'
    }
    $evidence = Join-Path $root 'evidence/phase8c/esms-sandbox-result.txt'
    "$(Get-Date -Format o) $result" | Add-Content -LiteralPath $evidence -Encoding UTF8
    Write-Host $result
    if ($process.ExitCode -ne 0) { exit $process.ExitCode }
} finally {
    if ($bytes) { [Array]::Clear($bytes, 0, $bytes.Length) }
    $request = $null
    foreach ($value in $apiKey,$secretKey,$phone) { if ($value) { $value.Dispose() } }
    if ($process) { $process.Dispose() }
}
