$script:EduNestSsmConfig = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../../backups/aws-ssm-client/ssh_config') -ErrorAction Stop).Path
$script:EduNestSsmTarget = 'edunest-pilot-ssm'
$script:EduNestSsmOptions = @('-F', $script:EduNestSsmConfig)
