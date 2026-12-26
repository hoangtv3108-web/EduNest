[CmdletBinding()]
param([switch]$NoBrowser, [switch]$InstallShortcut)

. "$PSScriptRoot/EduNest.Common.ps1"
. "$PSScriptRoot/EduNest.Ssm.ps1"
$entryPoint = $PSCommandPath
Invoke-EduNestLocked {
    if (!(Test-Path -LiteralPath $script:EduNestKey -PathType Leaf)) { throw 'The EduNest pilot SSH key is missing from Downloads.' }
    Assert-EduNestTrust
    if (!(Test-EduNestListener)) {
        if (Get-EduNestManagedProcess) { throw 'A managed SSH process is already connecting. Use Stop-EduNestTunnel.ps1 if it is stuck.' }
        $ssh = (Get-Command ssh.exe -ErrorAction Stop).Source
        $folder = Split-Path -Parent $script:EduNestState
        New-Item -ItemType Directory -Force -Path $folder | Out-Null
        $stderr = Join-Path $folder 'tunnel.stderr.log'
        $options = @('-F', ('"' + $script:EduNestSsmConfig + '"'), '-o', 'ExitOnForwardFailure=yes',
            '-N', '-L', '127.0.0.1:443:127.0.0.1:443', $script:EduNestSsmTarget)
        $process = Start-Process -FilePath $ssh -ArgumentList $options -WindowStyle Hidden -RedirectStandardError $stderr -PassThru
        try {
            @{ ProcessId = $process.Id; Executable = $ssh; StartTicks = $process.StartTime.ToUniversalTime().Ticks.ToString() } |
                ConvertTo-Json | Set-Content -LiteralPath $script:EduNestState
            $timer = [Diagnostics.Stopwatch]::StartNew()
            while (!(Test-EduNestListener) -and !$process.HasExited -and $timer.Elapsed.TotalSeconds -lt 25) { Start-Sleep -Milliseconds 250 }
            if ($process.HasExited -or !(Test-EduNestListener)) {
                $details = Get-Content -LiteralPath $stderr -Raw -ErrorAction SilentlyContinue
                if ($details -match 'timed out|timeout') {
                    throw "SSH over SSM timed out. Check the edunest-ssm login and EC2 managed node status. See $stderr"
                }
                throw "SSH forwarding failed. See $stderr"
            }
            Invoke-EduNestProbe
        } catch {
            if (!$process.HasExited) { $process.Kill() }
            Remove-Item -LiteralPath $script:EduNestState -ErrorAction SilentlyContinue
            throw
        }
    } else {
        Invoke-EduNestProbe
    }
    if ($InstallShortcut) {
        $desktop = [Environment]::GetFolderPath('DesktopDirectory')
        $path = Join-Path $desktop 'EduNest - AWS Pilot.lnk'
        $shell = New-Object -ComObject WScript.Shell
        $shortcut = $shell.CreateShortcut($path)
        $arguments = '-NoProfile -NoExit -File "' + $entryPoint + '"'
        if ((Test-Path -LiteralPath $path) -and $shortcut.Arguments -ne $arguments) {
            throw 'A different shortcut named EduNest - AWS Pilot already exists.'
        }
        $shortcut.TargetPath = Join-Path $env:SystemRoot 'System32/WindowsPowerShell/v1.0/powershell.exe'
        $shortcut.Arguments = $arguments
        $shortcut.WorkingDirectory = Split-Path -Parent $entryPoint
        $shortcut.Description = 'Open the private EduNest AWS pilot over its SSH tunnel'
        $shortcut.Save()
        Write-Output "Shortcut saved to $path"
    }
    if (!$NoBrowser) { Start-Process $script:EduNestUrl }
}
