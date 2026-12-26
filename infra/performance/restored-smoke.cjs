const { spawnSync } = require('node:child_process')
const path = require('node:path')

function run(file, env) {
    const result = spawnSync(process.execPath, [file], { env, stdio: 'inherit', timeout: 240000 })
    if (result.status !== 0) process.exit(result.status || 1)
}

run(path.join(__dirname, 'http.cjs'), {
    ...process.env, PHASE6_MODE: 'restore',
    PHASE6_VUS: '5', PHASE6_SECONDS: '20', PHASE6_MAX_RPS: '24', PHASE6_MIX: 'read',
    PHASE6_OUTPUT: path.join('evidence', 'phase6-performance', 'http-restored-mixed.json'),
})

if (process.env.PHASE6_REGRESSION_SCRIPT) run(process.env.PHASE6_REGRESSION_SCRIPT, process.env)
