const { spawn, spawnSync } = require('node:child_process')
const path = require('node:path')

const runs = [
    { label: 'after-mixed', mode: 'paged', vus: 5, seconds: 20, rate: 24, mix: 'read' },
    { label: 'academic', mode: 'paged', vus: 5, seconds: 20, rate: 24 },
    { label: 'concurrent', mode: 'paged', vus: 15, seconds: 20, rate: 24, mix: 'read' },
    { label: 'stress-gateway', mode: 'paged', vus: 20, seconds: 12, rate: 90, mix: 'read', throttle: true },
    { label: 'soak', mode: 'paged', vus: 10, seconds: 90, rate: 24, mix: 'read' },
]

let failed = false
for (const run of runs) {
    const env = {
        ...process.env, PHASE6_MODE: run.mode, PHASE6_VUS: String(run.vus), PHASE6_SECONDS: String(run.seconds),
        PHASE6_MAX_RPS: String(run.rate), PHASE6_MIX: run.mix || '',
        PHASE6_EXPECT_THROTTLE: String(run.throttle ?? false),
        PHASE6_OUTPUT: path.join('evidence', 'phase6-performance', 'http-' + run.label + '.json'),
    }
    console.log('RUN ' + run.label)
    if (run.label === 'soak' && process.platform === 'win32' && env.PHASE6_BACKEND_PID) {
        const observer = spawn('pwsh', ['-NoProfile', '-File', path.join(__dirname, 'observe.ps1'),
            '-BackendProcessId', env.PHASE6_BACKEND_PID, '-Directory', 'evidence/phase6-performance'],
        { env, stdio: 'inherit' })
        observer.on('error', error => console.error('Resource sampling: ' + error.message))
    }
    const result = spawnSync(process.execPath, [path.join(__dirname, 'http.cjs')], {
        env, stdio: 'inherit', timeout: 120000,
    })
    if (result.status !== 0) {
        console.error('Fixture run failed: ' + run.label)
        failed = true
        if (!run.throttle) break
    }
}
if (failed) process.exitCode = 1
