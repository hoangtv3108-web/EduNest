. "$PSScriptRoot/EduNest.Common.ps1"
Invoke-EduNestLocked {
    $process = Get-EduNestManagedProcess
    if ($process) {
        $process.Kill()
        if (!$process.WaitForExit(5000)) { throw 'The managed SSH tunnel did not exit.' }
        Write-Output 'Managed EduNest tunnel stopped.'
    } else { Write-Output 'No managed EduNest tunnel is running.' }
    Remove-Item -LiteralPath $script:EduNestState -ErrorAction SilentlyContinue
}
