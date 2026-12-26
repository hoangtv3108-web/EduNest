const assert = require('node:assert/strict')
const { createHash, randomBytes, randomUUID } = require('node:crypto')
const { readFileSync } = require('node:fs')
const { execFile, execFileSync } = require('node:child_process')
const { request } = require('node:https')
const { setTimeout: delay } = require('node:timers/promises')

const port = Number(process.env.PILOT_PORT || 18443)
assert.ok(Number.isInteger(port) && port >= 1024 && port <= 65535)
const app = 'https://app.phase6.localhost:' + port
const auth = 'https://auth.phase6.localhost:' + port
const issuer = auth + '/realms/edunest'
const ca = readFileSync(process.env.PHASE6_CA_FILE)
const project = process.env.PILOT_PROJECT
const db = process.env.PHASE7A_DB_CONTAINER
assert.match(project, /^edunest-phase7a(?:1-[a-f0-9]{8}|2-vm)$/)
assert.match(db, /^[a-f0-9]{64}$/)
const sshKey = process.env.PILOT_SSH_KEY_FILE
assert.equal(Boolean(sshKey), project === 'edunest-phase7a2-vm')

function dockerCommand(args) {
    if (!sshKey) return ['docker', args]
    const quoted = args.map(arg => "'" + arg.replaceAll("'", "'\"'\"'") + "'")
    return ['ssh', ['-i', sshKey, '-p', '2222', '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes',
        '-o', 'StrictHostKeyChecking=yes', '-o', 'HostKeyAlgorithms=ssh-ed25519',
        'edunest@127.0.0.1', 'cd "$HOME/edunest-phase7a2-final" && docker ' + quoted.join(' ')]]
}

function dockerSync(args, options) {
    const [command, commandArgs] = dockerCommand(args)
    return execFileSync(command, commandArgs, options)
}

const label = dockerSync(['inspect', '--format',
    '{{index .Config.Labels "com.docker.compose.project"}}', db], { encoding: 'utf8' })
assert.equal(label.trim(), project)

const json = value => ({
    body: JSON.stringify(value), headers: { 'Content-Type': 'application/json' },
})
const form = value => ({
    body: new URLSearchParams(value).toString(),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
})

function call(url, { method = 'GET', headers = {}, body, timeoutMs = 15000 } = {}) {
    const target = new URL(url)
    assert.ok([app, auth].includes(target.origin))
    return new Promise((resolve, reject) => {
        const req = request({
            hostname: '127.0.0.1', port, servername: target.hostname,
            path: target.pathname + target.search, method, ca,
            headers: { ...headers, Host: target.host, ...(body && { 'Content-Length': Buffer.byteLength(body) }) },
        }, res => {
            const chunks = []
            res.on('data', chunk => chunks.push(chunk))
            res.on('error', reject)
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }))
        })
        req.setTimeout(timeoutMs, () => req.destroy(new Error('Fixture timeout')))
        req.on('error', reject)
        req.end(body)
    })
}

function sql(database, input) {
    return dockerSync(['exec', '-i', db, 'psql', '-XwAt', '-v', 'ON_ERROR_STOP=1',
        '-U', 'edunest', '-d', database], { input, encoding: 'utf8' }).trim()
}

const client = 'edunest-web'
const endpoint = issuer + '/protocol/openid-connect'
const redirect = app + '/login'

async function tokens(value) {
    const result = await call(endpoint + '/token', { method: 'POST', ...form({ client_id: client, ...value }) })
    assert.equal(result.status, 200, 'OIDC token endpoint')
    return JSON.parse(result.body)
}

async function login(email, password) {
    const verifier = randomBytes(32).toString('base64url')
    const state = randomUUID()
    const query = new URLSearchParams({
        client_id: client, redirect_uri: redirect, response_type: 'code', scope: 'openid', state,
        code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    })
    const page = await call(endpoint + '/auth?' + query)
    assert.equal(page.status, 200, 'OIDC login page')
    const action = page.body.toString().match(/action="([^"]+\/login-actions\/authenticate[^"]+)"/)?.[1]
    assert.ok(action, 'Keycloak login form')
    const headers = { cookie: page.headers['set-cookie'].map(cookie => cookie.split(';')[0]).join('; ') }
    const fields = form({ username: email, password, credentialId: '' })
    const signedIn = await call(action.replaceAll('&amp;', '&'), { method: 'POST', ...fields, headers: { ...headers, ...fields.headers } })
    assert.equal(signedIn.status, 302, 'OIDC login redirect')
    const callback = new URL(signedIn.headers.location)
    assert.equal(callback.origin, app)
    assert.equal(callback.searchParams.get('state'), state)
    return tokens({ grant_type: 'authorization_code', code_verifier: verifier,
        redirect_uri: redirect, code: callback.searchParams.get('code') })
}

async function fixture(index) {
    const emailQuanTri = 'pilot-' + randomUUID() + '@example.invalid'
    const matKhau = randomUUID() + 'Aa9!'
    const registered = await call(app + '/api/public/tenants', { method: 'POST',
        ...json({ tenTrungTam: 'Pilot ' + index, hoTenQuanTri: 'Pilot Fixture', emailQuanTri, matKhau }) })
    assert.equal(registered.status, 201, 'fixture registration')
    const tenant = JSON.parse(registered.body).tenantId
    assert.match(tenant, /^[a-f0-9-]{36}$/)
    assert.equal(sql('keycloak', `WITH verified AS (
        UPDATE user_entity SET email_verified=true WHERE email='${emailQuanTri}' RETURNING id
    ) SELECT count(*) FROM verified;`), '1')
    const session = await login(emailQuanTri, matKhau)
    sql('edunest', `INSERT INTO hoc_vien(tenant_id, ho_ten)
        SELECT '${tenant}', 'Pilot ${index} student ' || n FROM generate_series(1, 100) n;`)
    return { ...session, index, tenant, emailQuanTri, matKhau }
}

const student = '/api/hoc-vien?page=0&size=10'
const paths = [student, '/api/lop', student, '/api/tong-quan', '/api/hoa-don', '/api/nhac-no/lich-su']
const authHeader = session => ({ Authorization: 'Bearer ' + session.access_token })

async function businessWrites(session) {
    const headers = authHeader(session)
    async function api(path, method, expected, body) {
        const options = body ? json(body) : {}
        const result = await call(app + path, { ...options, method, headers: { ...options.headers, ...headers } })
        assert.equal(result.status, expected, `fixture ${method} ${path.replace(/[0-9a-f-]{36}/g, ':id')}`)
        return result.body.length ? JSON.parse(result.body) : null
    }
    const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
    const pupil = (await api(student, 'GET', 200)).rows[0].id
    const lessonClass = await api('/api/lop', 'POST', 201, { tenLop: 'Pilot Class', hocPhiMoiBuoi: 150000 })
    await api('/api/ghi-danh', 'POST', 201, { lopId: lessonClass.id, hocVienIds: [pupil], ngayBatDau: date })
    const lesson = await api(`/api/lop/${lessonClass.id}/buoi-hoc-thu-cong`, 'POST', 201, {
        lopId: lessonClass.id, ngayHoc: date, gioBatDau: '07:00', thoiLuongPhut: 90,
    })
    const attendance = await api('/api/diem-danh', 'POST', 200, {
        buoiHocId: lesson.id, danhSach: [{ hocVienId: pupil, trangThai: 'CO_MAT', version: -1 }],
    })
    assert.equal(attendance[0].trangThai, 'CO_MAT')
    const invoices = await api('/api/hoa-don/tinh-hoc-phi', 'POST', 200, {
        lopId: lessonClass.id, kyHocPhi: 'Pilot tuition', hanDong: date,
    })
    assert.equal(invoices.length, 1)
    const invoice = invoices[0]
    assert.equal(invoice.soTien, 150000)
    await api(`/api/hoa-don/${invoice.id}/trang-thai`, 'PATCH', 204, { trangThai: 'DA_THANH_TOAN', version: invoice.version })
    const updated = await api(`/api/hoa-don?lopId=${lessonClass.id}`, 'GET', 200)
    assert.equal(updated[0].trangThai, 'DA_THANH_TOAN')
    console.log('PASS: class creation, enrolment, attendance, tuition calculation and payment readback')
    return { lessonClass, lesson, invoice, pupil }
}

function makeWorkbook(rows, batch) {
    return execFileSync('python', ['infra/deployment/pilot-students.py', String(rows), ...(batch ? [batch] : [])])
}

async function uploadWorkbook(session, workbook, mode, timeoutMs = 120000) {
    const boundary = 'pilot-' + randomUUID()
    const body = Buffer.concat([
        Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="fixture.xlsx"\r\n` +
            'Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n'),
        workbook, Buffer.from(`\r\n--${boundary}--\r\n`),
    ])
    const result = await call(app + '/api/hoc-vien/excel/' + mode, {
        method: 'POST', body, timeoutMs,
        headers: { ...authHeader(session), 'Content-Type': 'multipart/form-data; boundary=' + boundary },
    })
    return { ...result, workbookBytes: workbook.length }
}

async function excelImport(session, rows) {
    const workbook = makeWorkbook(rows)
    const started = performance.now()
    for (const count of [rows, 0]) {
        const result = await uploadWorkbook(session, workbook, 'import')
        console.log(JSON.stringify({ excelRequestedRows: rows, http: result.status, elapsedMs: performance.now() - started,
            utc: new Date().toISOString() }))
        assert.equal(result.status, 200, 'fixture Excel import')
        assert.equal(JSON.parse(result.body).soHocVienTaoMoi, count)
    }
    console.log(JSON.stringify({ excelRows: rows, workbookBytes: workbook.length, importAndRetryMs: performance.now() - started }))
}

async function load(sessions, vus, seconds, { concurrentBackup = false, excelRows = 0 } = {}) {
    const stop = performance.now() + seconds * 1000
    const times = []
    const errors = {}
    let requests = 0
    let slot = performance.now()
    const importJob = excelRows ? delay(1000).then(() => excelImport(sessions[0], excelRows)).then(
        () => true, error => { console.error(error.message); return false },
    ) : Promise.resolve(true)
    const backup = concurrentBackup ? delay(5000).then(() => new Promise(resolve => {
        const args = ['compose', '--env-file', '.env.example', '-p', project, '-f', 'docker-compose.prod.yml',
            '-f', 'infra/performance/compose.loopback.yml', '-f', 'infra/deployment/compose.2gb.yml',
            '-f', 'infra/deployment/compose.2gb-lab.yml', '--profile', 'backup',
            'run', '--rm', '--pull', 'never', '--no-deps', '--entrypoint', '/bin/sh', 'backup', '-c',
            '/bin/sh /backup.sh --once && printf "backup_peak_bytes=" && cat /sys/fs/cgroup/memory.peak']
        execFile('docker', args, { timeout: 120000 }, (error, stdout) => {
            const peak = stdout.match(/backup_peak_bytes=(\d+)/)?.[1]
            const verified = !error && stdout.includes('[backup] VERIFIED') && Boolean(peak)
            console.log(JSON.stringify({ backup: verified, peakBytes: peak ? Number(peak) : null, exitCode: error?.code ?? 0 }))
            resolve(verified)
        })
    })) : Promise.resolve(true)

    await Promise.all(Array.from({ length: vus }, async (_, id) => {
        const session = sessions[id % sessions.length]
        for (let step = id; performance.now() < stop; step++) {
            slot = Math.max(slot, performance.now()) + 1000 / Math.min(20, vus * 2)
            if (slot >= stop) break
            await delay(Math.max(0, slot - performance.now()))
            const path = paths[step % paths.length]
            const started = performance.now()
            requests++
            try {
                const result = await call(app + path, { headers: authHeader(session) })
                assert.equal(result.status, 200, 'HTTP ' + result.status)
                if (path === student) {
                    const body = JSON.parse(result.body)
                    const total = session.total ?? 100
                    const expectedTotals = session.index === 1 && excelRows ? [total, total + excelRows] : [total]
                    assert.ok(expectedTotals.includes(body.total), 'unexpected tenant total')
                    assert.equal(body.rows.length, 10, 'unexpected page size')
                    assert.ok(body.rows.every(row => row.hoTen.startsWith(`Pilot ${session.index} student `)), 'tenant scope')
                    times.push(performance.now() - started)
                }
            } catch (error) {
                errors[error.message] = (errors[error.message] || 0) + 1
            }
        }
    }))
    times.sort((a, b) => a - b)
    const p95 = times[Math.ceil(times.length * .95) - 1] ?? null
    console.log(JSON.stringify({ vus, seconds, requests, errors, studentRequests: times.length, studentP95Ms: p95,
        concurrentImport: Boolean(excelRows), excelRows }))
    assert.ok(requests > 0 && Object.keys(errors).length === 0 && p95 !== null && p95 <= 500)
    assert.ok(await backup, 'parallel local backup')
    assert.ok(await importJob, 'parallel Excel import and idempotent retry')
}

async function main() {
    const discovery = await call(issuer + '/.well-known/openid-configuration')
    assert.equal(JSON.parse(discovery.body).issuer, issuer)
    assert.equal((await call(auth + '/admin/')).status, 403)
    assert.equal((await call(app + '/actuator/metrics')).status, 404)
    assert.equal((await call(app + student)).status, 401)
    const sessions = [await fixture(1), await fixture(2)]
    for (const session of sessions) {
        Object.assign(session, await tokens({ grant_type: 'refresh_token', refresh_token: session.refresh_token }))
        const result = await call(app + '/api/nhac-no/cai-dat', { headers: authHeader(session) })
        assert.equal(JSON.parse(result.body).dispatchEnabled, false)
        const excel = await call(app + '/api/bao-cao/doanh-thu/xuat-excel', { headers: authHeader(session) })
        assert.equal(excel.status, 200)
        assert.equal(excel.body.subarray(0, 2).toString(), 'PK')
    }
    console.log('PASS: loopback TLS, two PKCE logins, refresh, notification disabled, Excel export')
    await businessWrites(sessions[0])
    for (const vus of [2, 5, 10, 20]) await load(sessions, vus, 20, { concurrentBackup: vus === 10 })
    await load(sessions, 10, 20, { excelRows: 250 })
    sessions[0].total = 350
    const soak = Number(process.env.PILOT_SOAK_SECONDS)
    assert.ok(Number.isInteger(soak) && soak >= 0 && soak <= 1800)
    for (let elapsed = 0; elapsed < soak; elapsed += 120) {
        for (const session of sessions) {
            Object.assign(session, await tokens({ grant_type: 'refresh_token', refresh_token: session.refresh_token }))
        }
        await load(sessions, 10, Math.min(120, soak - elapsed))
    }
    if (process.env.PILOT_EXCEL_STRESS === 'true') {
        const over = await uploadWorkbook(sessions[0], makeWorkbook(10001), 'import')
        console.log(JSON.stringify({ excelOverLimitRows: 10001, workbookBytes: over.workbookBytes, http: over.status }))
        assert.equal(over.status, 400)
        try {
            console.log(JSON.stringify({ excelStressStartUtc: new Date().toISOString() }))
            await load(sessions, 10, 90, { excelRows: 9900 })
        } finally {
            console.log(JSON.stringify({ excelStressEndUtc: new Date().toISOString() }))
            console.log('EXCEL_FINAL ' + sql('edunest', `SELECT json_build_object(
                'tenants', (SELECT count(*) FROM tenant),
                'studentCounts', (SELECT json_agg(n ORDER BY n) FROM (SELECT count(*) n FROM hoc_vien GROUP BY tenant_id) counts),
                'importReceipts', (SELECT count(*) FROM bien_nhan_nhap_excel)
            );`))
        }
    }
    for (const session of sessions) {
        const logout = await call(endpoint + '/logout', { method: 'POST',
            ...form({ client_id: client, refresh_token: session.refresh_token }) })
        assert.equal(logout.status, 204)
    }
    console.log('PASS: OIDC session logout')
}

if (require.main === module) {
    main().catch(error => { console.error(error.message); process.exitCode = 1 })
}

module.exports = { app, auth, issuer, call, sql, login, tokens, fixture, authHeader, businessWrites,
    dockerCommand, dockerSync, makeWorkbook, uploadWorkbook }
