const assert = require('node:assert/strict')
const { createHash, randomUUID } = require('node:crypto')
const { execFile, spawn } = require('node:child_process')
const { setTimeout: delay } = require('node:timers/promises')
const { app, auth, issuer, call, sql, login, tokens, fixture, authHeader, businessWrites,
    dockerCommand, dockerSync, makeWorkbook, uploadWorkbook } = require('./pilot-workload.cjs')

assert.equal(process.env.PILOT_PROJECT, 'edunest-phase7a2-vm')
const keycloak = process.env.PHASE6_KEYCLOAK_CONTAINER
assert.match(keycloak, /^[a-f0-9]{64}$/)
assert.equal(dockerSync(['inspect', '--format', '{{index .Config.Labels "com.docker.compose.project"}}',
    keycloak], { encoding: 'utf8' }).trim(), process.env.PILOT_PROJECT)
const student = '/api/hoc-vien?page=0&size=10'
const tokenEndpoint = issuer + '/protocol/openid-connect'
const compose = ['compose', '--env-file', '.env.vm-lab', '-p', 'edunest-phase7a2-vm',
    '-f', 'docker-compose.prod.yml', '-f', 'infra/performance/compose.loopback.yml',
    '-f', 'infra/deployment/compose.2gb.yml', '-f', 'infra/deployment/compose.2gb-vm-lab.yml']

async function api(session, path, method = 'GET', data) {
    const started = performance.now()
    const response = await call(app + path, { method, headers: {
        ...authHeader(session), ...(data && { 'Content-Type': 'application/json' }),
    }, body: data && JSON.stringify(data) })
    if (endpointSamples) {
        const route = method + ' ' + path.split('?')[0].replace(/[a-f0-9-]{36}/g, ':id')
        const entry = endpointSamples.get(route) ?? { millis: [], http: {} }
        entry.millis.push(performance.now() - started)
        entry.http[response.status] = (entry.http[response.status] ?? 0) + 1
        endpointSamples.set(route, entry)
    }
    return response
}
let endpointSamples

function roleAccount(center, role) {
    const email = 'pilot-' + randomUUID() + '@example.invalid'
    const password = randomUUID() + 'Aa9!'
    const script = [
        'set -eu', 'umask 077', 'dir=$(mktemp -d)', 'cfg=$dir/kcadm', 'trap \'rm -f "$cfg"; rmdir "$dir"\' EXIT',
        'admin=/opt/keycloak/bin/kcadm.sh',
        '"$admin" config credentials --config "$cfg" --server http://127.0.0.1:8080 --realm master --user "$KEYCLOAK_ADMIN" --password "$KEYCLOAK_ADMIN_PASSWORD"',
        'id=$("$admin" create users --config "$cfg" -r edunest -i -s "username=$1" -s "email=$1" -s enabled=true -s emailVerified=true -s firstName=Pilot -s lastName=Fixture -s "attributes={\\"tenant_id\\":[\\"$3\\"]}")',
        '"$admin" set-password --config "$cfg" -r edunest --userid "$id" --new-password "$2"',
        '"$admin" add-roles --config "$cfg" -r edunest --uid "$id" --rolename "$4"',
        'printf "%s\\n" "$id"',
    ].join('\n')
    let sub
    try {
        sub = dockerSync(['exec', keycloak, 'sh', '-c', script, '_', email, password, center.tenant, role],
            { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 }).trim()
    } catch (error) {
        throw new Error('Fixture Keycloak provisioning failed for role ' + role + ' (exit ' + error.status + ')')
    }
    assert.match(sub, /^[a-f0-9-]{36}$/)
    const id = sql('edunest', `INSERT INTO tai_khoan(tenant_id,keycloak_sub,email,ho_ten,vai_tro)
        VALUES ('${center.tenant}','${sub}','${email}','Pilot Fixture','${role}') RETURNING id;`).split('\n')[0]
    assert.match(id, /^[a-f0-9-]{36}$/)
    return { email, password, id, role, center }
}

async function prepare(index) {
    const admin = await fixture(index)
    const data = await businessWrites(admin)
    const center = { ...data, tenant: admin.tenant, index, expected: 100 }
    const teacher = roleAccount(center, 'TEACHER')
    const parent = roleAccount(center, 'PARENT')
    sql('edunest', `BEGIN;
        UPDATE lop SET giao_vien_id='${teacher.id}' WHERE tenant_id='${center.tenant}' AND id='${data.lessonClass.id}';
        INSERT INTO phu_huynh(id,tenant_id,ho_ten,tai_khoan_id)
        VALUES ('${parent.id}','${center.tenant}','Pilot Parent','${parent.id}');
        UPDATE hoc_vien SET phu_huynh_id='${parent.id}' WHERE tenant_id='${center.tenant}' AND id='${data.pupil}';
        INSERT INTO sms_reminder_event(tenant_id,invoice_id,parent_id,period,milestone,due_on,amount_due,reminder_day,state)
        SELECT tenant_id,id,'${parent.id}',ky_hoc_phi,'0',han_dong,so_tien,han_dong,'UNKNOWN'
        FROM hoa_don_hoc_phi WHERE id='${data.invoice.id}';
        INSERT INTO sms_reminder_attempt(tenant_id,event_id,channel,state,seen_recipient,provider_code)
        SELECT tenant_id,id,'SMS','UNKNOWN','synthetic','FIXTURE' FROM sms_reminder_event WHERE tenant_id='${center.tenant}';
        COMMIT;`)
    return {
        admin: { email: admin.emailQuanTri, password: admin.matKhau, role: 'CENTER_ADMIN', center },
        teacher, parent,
    }
}

async function open(account) {
    const session = await login(account.email, account.password)
    const claim = JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url'))
    assert.equal(claim.tenant_id, account.center.tenant)
    assert.ok(claim.realm_access?.roles.includes(account.role))
    return { ...session, role: account.role, center: account.center }
}

function routes(session) {
    const { lessonClass, lesson } = session.center
    if (session.role === 'TEACHER') {
        return ['/api/lop', `/api/lop/${lessonClass.id}/buoi-hoc`, `/api/diem-danh/buoi-hoc/${lesson.id}`]
    }
    if (session.role === 'PARENT') return ['/api/phu-huynh/diem-danh', '/api/phu-huynh/hoa-don']
    return [student, '/api/lop', '/api/tong-quan', '/api/hoa-don', student, '/api/nhac-no/lich-su']
}

function percentiles(samples) {
    const ordered = [...samples].sort((a, b) => a - b)
    return Object.fromEntries([50, 95, 99].map(p => ['p' + p,
        ordered.length ? +(ordered[Math.ceil(ordered.length * p / 100) - 1].toFixed(2)) : null]))
}

async function writeMixed(session, window) {
    const { lesson, lessonClass } = session.center
    if (session.role === 'TEACHER') {
        const read = await api(session, `/api/diem-danh/buoi-hoc/${lesson.id}`)
        assert.equal(read.status, 200, 'attendance read')
        const [{ hocVienId, trangThai, version }] = JSON.parse(read.body)
        const ghiChu = `Phase 7D mixed ${window + 1}`
        const updated = await api(session, '/api/diem-danh', 'POST', {
            buoiHocId: lesson.id, danhSach: [{ hocVienId, trangThai, version, ghiChu }],
        })
        assert.equal(updated.status, 200, `attendance write HTTP ${updated.status}`)
        assert.equal(JSON.parse(updated.body)[0].ghiChu, ghiChu)
        return 'attendance'
    }
    const hanDong = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
    const created = await api(session, '/api/hoa-don/tinh-hoc-phi', 'POST', {
        lopId: lessonClass.id, kyHocPhi: `Phase 7D ${process.env.PILOT_RUN_ID} ${window + 1}`, hanDong,
    })
    assert.equal(created.status, 200, `invoice write HTTP ${created.status}`)
    const [invoice] = JSON.parse(created.body)
    assert.equal(invoice.soTien, 150000)
    const paid = await api(session, `/api/hoa-don/${invoice.id}/trang-thai`, 'PATCH',  {
        trangThai: 'DA_THANH_TOAN', version: invoice.version,
    })
    assert.equal(paid.status, 204, `payment write HTTP ${paid.status}`)
    const verify = await api(session, `/api/hoa-don?lopId=${lessonClass.id}`)
    assert.equal(verify.status, 200, 'payment readback')
    assert.equal(JSON.parse(verify.body).find(row => row.id === invoice.id)?.trangThai, 'DA_THANH_TOAN')
    return 'payment'
}

async function load(sessions, seconds, phase, allStudents = [], continueAfterLatencyMiss = false, window) {
    const started = performance.now()
    const deadline = started + 1000 * seconds
    const starts = new Map()
    const studentTimes = []
    const failures = {}
    const writes = {}
    let total = 0
    let slot = started
    const interval = 1000 / Math.min(20, sessions.length * 2)
    await Promise.all(sessions.map(async (session, index) => {
        const paths = routes(session)
        starts.set(session.role, (starts.get(session.role) ?? 0) + 1)
        for (let step = index; performance.now() < deadline; step++) {
            slot = Math.max(slot, performance.now()) + interval
            if (slot >= deadline) break
            await delay(Math.max(0, slot - performance.now()))
            const start = performance.now()
            const path = paths[step % paths.length]
            try {
                if (Number.isInteger(window) && index < 6 && step === index + 4 && session.role !== 'PARENT') {
                    const write = await writeMixed(session, window)
                    writes[write] = (writes[write] ?? 0) + 1
                    continue
                }
                const res = await api(session, path)
                assert.equal(res.status, 200, 'HTTP ' + res.status)
                const result = JSON.parse(res.body)
                if (path === student) {
                    const expected = session.center.expected
                    assert.ok(result.total === expected || result.total === session.center.target, 'tenant total')
                    assert.ok(result.rows.every(row => row.hoTen.startsWith(`Pilot ${session.center.index} student `)), 'tenant rows')
                    studentTimes.push(performance.now() - start)
                }
                if (session.role === 'PARENT') {
                    const additionalInvoices = window !== undefined || session.center.allowAdditionalInvoices
                    assert.ok(additionalInvoices ? result.length >= 1 : result.length === 1, 'parent fixture result')
                    assert.ok(result.every(row => row.tenHocVien.startsWith(`Pilot ${session.center.index} student `)), 'parent tenant scope')
                }
            } catch (error) {
                failures[error.message] = (failures[error.message] ?? 0) + 1
            }
            total++
        }
    }))
    allStudents.push(...studentTimes)
    const metrics = { phase, utc: new Date().toISOString(), vus: sessions.length, seconds,
        roles: Object.fromEntries(starts), requests: total, errors: failures, samples: studentTimes.length, writes,
        throughput: +(1000 * total / (performance.now() - started)).toFixed(2), ...percentiles(studentTimes) }
    console.log(JSON.stringify(metrics))
    if (window === undefined) assert.equal(Object.keys(failures).length, 0, phase)
    assert.ok(studentTimes.length, phase + ' Student List samples')
    if (metrics.p95 > 500) {
        if (!continueAfterLatencyMiss) throw new Error(phase + ' Student List p95')
        console.log(JSON.stringify({ phase, latencyGate: 'FAIL', studentP95Ms: metrics.p95 }))
    }
    return window === undefined ? total : metrics
}

async function excel(session, rows, batch) {
    const file = makeWorkbook(rows, batch)
    const hash = createHash('sha256').update(file).digest('hex')
    const lookup = current => api(current, '/api/hoc-vien/excel/import-status', 'POST', { sha256: hash })
    assert.equal(JSON.parse((await lookup(session)).body).status, 'NOT_CONFIRMED')
    session.center.target = session.center.expected + rows
    let http = 0
    const started = performance.now()
    try { http = (await uploadWorkbook(session, file, 'import', 30000)).status } catch (error) {
        if (error.message !== 'Fixture timeout') throw error
    }
    assert.ok([0, 200, 504].includes(http), 'unexpected Excel response ' + http)
    let status = 'NOT_CONFIRMED'
    for (let i = 0; i < 75; i++) {
        const response = await lookup(session)
        assert.equal(response.status, 200)
        const receipt = JSON.parse(response.body)
        status = receipt.status
        if (status === 'COMMITTED') {
            assert.equal(receipt.receipt.sha256, hash)
            break
        }
        await delay(2000)
    }
    console.log(JSON.stringify({ excelRows: rows, initialHttp: http, receipt: status,
        receiptSeconds: +(performance.now() - started).toFixed(2) / 1000 }))
    assert.equal(status, 'COMMITTED')
    const retry = await uploadWorkbook(session, file, 'import', 30000)
    assert.equal(retry.status, 200)
    assert.equal(JSON.parse(retry.body).soHocVienTaoMoi, 0)
    console.log(JSON.stringify({ excelRows: rows, identicalRetryNewStudents: 0 }))
    session.center.expected = session.center.target
    delete session.center.target
    return hash
}

async function backup(volume) {
    const script = '/bin/sh /backup.sh --once && cat /sys/fs/cgroup/memory.peak /sys/fs/cgroup/cpu.stat'
    const [command, args] = dockerCommand([...compose, '--profile', 'backup', 'run', '--rm', '--pull', 'never',
        '--no-deps', ...(volume ? ['-v', `${volume}:/backups`] : []), '--entrypoint', '/bin/sh', 'backup', '-c', script])
    const output = await new Promise((resolve, reject) => execFile(command, args, { timeout: 180000 }, (error, stdout) =>
        error ? reject(new Error('VM backup failed (exit ' + error.code + ')')) : resolve(stdout)))
    assert.match(output, /\[backup\] VERIFIED/)
    console.log(output.trim())
}

async function recovery(account) {
    const before = sql('edunest', 'SELECT count(*) FROM sms_reminder_event;')
    for (const service of ['backend', 'keycloak', 'db']) {
        const started = performance.now()
        dockerSync(['restart', 'edunest-phase7a2-vm-' + service + '-1'], { timeout: 120000 })
        const deadline = performance.now() + 180000
        let recovered = false
        while (performance.now() < deadline) {
            try {
                const active = await open(account)
                const read = await api(active, student)
                if (read.status === 200 && JSON.parse(read.body).total === account.center.expected) {
                    recovered = true
                    break
                }
            } catch { /* Services may still be rejoining the lab network. */ }
            await delay(2000)
        }
        assert.ok(recovered, service + ' recovery')
        assert.equal(sql('edunest', 'SELECT count(*) FROM sms_reminder_event;'), before)
        console.log(JSON.stringify({ phase: 'controlled-restart', service,
            seconds: +(performance.now() - started).toFixed(0) / 1000, login: 'PASS', queue: 'preserved' }))
    }
}

async function main() {
    assert.equal(sql('edunest', 'SELECT count(*) FROM tenant;'), '0', 'initial run requires an empty fixture database')
    const descriptor = await call(issuer + '/.well-known/openid-configuration')
    assert.equal(JSON.parse(descriptor.body).issuer, issuer)
    assert.equal((await call(auth + '/admin/')).status, 403)
    const a = await prepare(1)
    const b = await prepare(2)
    const accounts = [a.admin, b.teacher, a.parent, a.teacher, b.parent, b.admin]
    const sessions = []
    const loginStart = performance.now()
    for (let i = 0; i < 20; i++) sessions.push(await open(accounts[i % accounts.length]))
    assert.equal(new Set(sessions.map(session => session.access_token)).size, 20)
    console.log(JSON.stringify({ phase: 'login', sessions: 20, accounts: 6, seconds: (performance.now() - loginStart) / 1000 }))
    const [admin, otherTeacher, parent, , , otherAdmin] = sessions
    assert.equal((await api(otherTeacher, `/api/lop/${admin.center.lessonClass.id}`)).status, 403)
    assert.equal((await api(parent, '/api/hoc-vien')).status, 403)
    assert.equal(JSON.parse((await api(parent, '/api/phu-huynh/hoa-don')).body)[0].id, admin.center.invoice.id)
    assert.equal(JSON.parse((await api(admin, '/api/nhac-no/cai-dat')).body).dispatchEnabled, false)
    const exported = await api(admin, '/api/bao-cao/doanh-thu/xuat-excel')
    assert.equal(exported.status, 200)
    assert.equal(exported.body.subarray(0, 2).toString(), 'PK')
    const audit = await api(admin, '/api/audit-log/xuat')
    assert.equal(audit.status, 200)
    const hash = await excel(admin, 250)
    assert.equal(JSON.parse((await api(otherAdmin, '/api/hoc-vien/excel/import-status', 'POST',
        { sha256: hash })).body).status, 'NOT_CONFIRMED')
    assert.equal((await api(otherTeacher, '/api/hoc-vien/excel/import-status', 'POST', { sha256: hash })).status, 403)
    assert.equal((await uploadWorkbook(admin, makeWorkbook(10001), 'import', 30000)).status, 400)

    for (const vus of [2, 5, 10, 20]) await load(sessions.slice(0, vus), 20, 'ramp')
    await Promise.all([load(sessions.slice(0, 10), 35, 'backup'), backup()])
    const results = await Promise.allSettled([load(sessions.slice(0, 10), 120, 'excel'), excel(admin, 9900)])
    console.log(JSON.stringify({ excelLoad: results[0].status, excelReceipt: results[1].status,
        errors: results.filter(item => item.status === 'rejected').map(item => item.reason.message) }))
    if (results[1].status === 'rejected') {
        const hash = createHash('sha256').update(makeWorkbook(9900)).digest('hex')
        const lookup = await api(admin, '/api/hoc-vien/excel/import-status', 'POST', { sha256: hash })
        if (lookup.status === 200 && JSON.parse(lookup.body).receipt?.sha256 === hash) {
            admin.center.expected = admin.center.target ?? admin.center.expected
            delete admin.center.target
        }
    }

    const samples = []
    let requests = 0
    for (let i = 0; i < 15; i++) {
        const active = sessions.slice(0, 10)
        for (const session of active) Object.assign(session,
            await tokens({ grant_type: 'refresh_token', refresh_token: session.refresh_token }))
        requests += await load(active, 120, 'soak', samples)
    }
    console.log(JSON.stringify({ phase: 'soak-summary', seconds: 1800, requests,
        samples: samples.length, ...percentiles(samples) }))
    const ended = await call(tokenEndpoint + '/logout', { method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: 'edunest-web', refresh_token: admin.refresh_token }).toString() })
    assert.equal(ended.status, 204)
    console.log('PASS: SSO logout after soak')
    await recovery(a.admin)
}

async function verifyExistingReceipt(session) {
    const tenant = session.center.tenant
    const file = makeWorkbook(9900)
    const hash = createHash('sha256').update(file).digest('hex')
    const receipt = await api(session, '/api/hoc-vien/excel/import-status', 'POST', { sha256: hash })
    assert.equal(receipt.status, 200)
    assert.equal(JSON.parse(receipt.body).receipt?.sha256, hash)
    assert.equal(JSON.parse(receipt.body).status, 'COMMITTED')
    const before = sql('edunest', `SELECT count(*) FROM hoc_vien WHERE tenant_id='${tenant}';`)
    const retry = await uploadWorkbook(session, file, 'import', 30000)
    assert.equal(retry.status, 200)
    assert.equal(JSON.parse(retry.body).soHocVienTaoMoi, 0)
    assert.equal(sql('edunest', `SELECT count(*) FROM hoc_vien WHERE tenant_id='${tenant}';`), before)
    console.log(JSON.stringify({ excelRows: 9900, afterTimeout: 'COMMITTED', identicalRetryNewStudents: 0,
        tenantStudents: Number(before) }))
}

async function soakExisting(mode) {
    console.log('Using existing Pilot 1 and Pilot 2 cohorts for soak')
    const fixtures = JSON.parse(sql('edunest', `SELECT json_agg(json_build_object(
        'tenant', t.id, 'index', right(t.ten_trung_tam,1)::int,
        'expected', (SELECT count(*) FROM hoc_vien h WHERE h.tenant_id=t.id),
        'lessonClass', json_build_object('id',l.id), 'lesson', json_build_object('id',b.id),
        'accounts', (SELECT json_agg(json_build_object('sub',keycloak_sub,'email',email,'role',vai_tro)
                      ORDER BY vai_tro) FROM tai_khoan a WHERE a.tenant_id=t.id))
        ORDER BY t.ten_trung_tam) FROM tenant t JOIN lop l ON l.tenant_id=t.id
        JOIN buoi_hoc b ON b.lop_id=l.id AND b.tenant_id=t.id
        WHERE t.id IN (
            SELECT DISTINCT ON (ten_trung_tam) id FROM tenant
            WHERE ten_trung_tam IN ('Pilot 1','Pilot 2') ORDER BY ten_trung_tam, ngay_tao, id
        );`))
    assert.equal(fixtures.length, 2)
    const timeoutTest = mode === '--excel-timeout-existing'
    const controlled = mode === '--controlled-read' || mode === '--controlled-mixed'
    assert.deepEqual(fixtures.map(center => center.expected), controlled ? [10501, 100] : timeoutTest ? [10500, 100] : [10250, 100])
    if (controlled) {
        assert.deepEqual(fixtures.map(center => center.tenant), [
            'c1ef9184-ad79-48e2-ba7b-e2ee6cee174d', '42684d6e-cecf-436a-a235-dc3f012b2076',
        ])
        for (const center of fixtures) center.allowAdditionalInvoices = true
    }
    const accounts = fixtures.flatMap(center => center.accounts.map(account => ({
        ...account, center, password: randomUUID() + 'Aa9!',
    })))
    assert.equal(accounts.length, 6)
    for (const account of accounts) {
        assert.match(account.sub, /^[a-f0-9-]{36}$/)
        assert.match(account.email, /^pilot-[a-f0-9-]{36}@example\.invalid$/)
        assert.ok(['CENTER_ADMIN', 'TEACHER', 'PARENT'].includes(account.role))
    }
    const script = [
        'set -eu', 'umask 077', 'dir=$(mktemp -d)', 'cfg=$dir/kcadm', 'trap \'rm -f "$cfg"; rmdir "$dir"\' EXIT',
        'admin=/opt/keycloak/bin/kcadm.sh',
        '"$admin" config credentials --config "$cfg" --server http://127.0.0.1:8080 --realm master --user "$KEYCLOAK_ADMIN" --password "$KEYCLOAK_ADMIN_PASSWORD"',
        'while read -r id password; do "$admin" set-password --config "$cfg" -r edunest --userid "$id" --new-password "$password" </dev/null; done',
    ].join('\n')
    const accountsToOpen = timeoutTest ? accounts.filter(account => account.role === 'CENTER_ADMIN') : accounts
    try {
        dockerSync(['exec', '-i', keycloak, 'sh', '-c', script],
            { input: accountsToOpen.map(account => account.sub + ' ' + account.password).join('\n') + '\n',
                stdio: ['pipe', 'pipe', 'pipe'], timeout: 180000 })
    } catch (error) {
        throw new Error('Could not reopen isolated role fixtures (exit ' + error.status + ')')
    }
    const pick = (index, role) => accounts.find(account => account.center.index === index && account.role === role)
    if (timeoutTest) {
        const admin = await open(pick(1, 'CENTER_ADMIN'))
        await verifyExistingReceipt(admin)
        return verifyExcelTimeout(admin, await open(pick(2, 'CENTER_ADMIN')))
    }
    const order = [pick(1, 'CENTER_ADMIN'), pick(2, 'TEACHER'), pick(1, 'PARENT'), pick(1, 'TEACHER'),
        pick(2, 'PARENT'), pick(2, 'CENTER_ADMIN')]
    const sessions = []
    for (let i = 0; i < 10; i++) sessions.push(await open(order[i % order.length]))
    assert.equal(new Set(sessions.map(session => session.access_token)).size, 10)
    await verifyExistingReceipt(sessions[0])

    if (controlled) return controlledLoad(sessions, mode === '--controlled-mixed')
    if (mode === '--mixed-existing') return mixedLoad(sessions)

    const samples = []
    let requests = 0
    for (let i = 0; i < 15; i++) {
        for (const session of sessions) Object.assign(session,
            await tokens({ grant_type: 'refresh_token', refresh_token: session.refresh_token }))
        requests += await load(sessions, 120, 'soak-retest', samples, true)
    }
    console.log(JSON.stringify({ phase: 'soak-retest-summary', seconds: 1800, requests,
        samples: samples.length, ...percentiles(samples) }))
    const logout = await call(tokenEndpoint + '/logout', { method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: 'edunest-web', refresh_token: sessions[0].refresh_token }).toString() })
    assert.equal(logout.status, 204)
    console.log('PASS: SSO logout after soak')
    await recovery(order[0])
}

async function controlledLoad(sessions, mixed) {
    assert.match(process.env.PILOT_RUN_ID, /^vm-evidence-7d-controlled-[a-z0-9-]+$/)
    await load(sessions, 120, 'controlled-warm-up', [], true)
    endpointSamples = new Map()
    const studentSamples = []
    const windows = []
    const phase = mixed ? 'controlled-mixed-10vu' : 'controlled-read-10vu'
    for (let window = 0; window < 15; window++) {
        for (const session of sessions) Object.assign(session,
            await tokens({ grant_type: 'refresh_token', refresh_token: session.refresh_token }))
        windows.push(await load(sessions, 120, phase, studentSamples, true, mixed ? window : null))
    }
    const misses = windows.filter(item => item.p95 > 500).length
    console.log(JSON.stringify({ phase: phase + '-summary', seconds: 1800, requests: windows.reduce((n, item) => n + item.requests, 0),
        missedWindows: misses, worstP95: Math.max(...windows.map(item => item.p95)), ...percentiles(studentSamples) }))
    for (const [endpoint, { millis, http }] of endpointSamples) {
        console.log(JSON.stringify({ endpoint, requests: millis.length, http, ...percentiles(millis) }))
    }
    assert.ok(misses === 0 && windows.every(item => Object.keys(item.errors).length === 0), 'Controlled benchmark gate failed')
}

async function mixedLoad(sessions) {
    const [admin, otherTeacher, parent, , , otherAdmin] = sessions
    assert.match(process.env.PILOT_RUN_ID, /^vm-evidence-[a-z0-9-]+$/)
    const max = await api(admin, '/api/hoc-vien/excel/limits')
    assert.equal(max.status, 200)
    assert.equal(JSON.parse(max.body).maxDataRows, 250)
    assert.equal((await api(parent, '/api/hoc-vien')).status, 403)
    assert.equal((await api(otherTeacher, `/api/lop/${admin.center.lessonClass.id}`)).status, 403)
    assert.equal(JSON.parse((await api(admin, '/api/nhac-no/cai-dat')).body).dispatchEnabled, false)
    const workbook = makeWorkbook(251, 'precloud')
    const hash = createHash('sha256').update(workbook).digest('hex')
    for (const operation of ['preview', 'import']) {
        const res = await uploadWorkbook(admin, workbook, operation)
        assert.equal(res.status, 400, `${operation} rejected 251 rows`)
    }
    assert.equal(JSON.parse((await api(admin, '/api/hoc-vien/excel/import-status', 'POST', { sha256: hash })).body).status,
        'NOT_CONFIRMED')
    assert.equal(JSON.parse((await api(admin, student)).body).total, admin.center.expected)
    console.log('PASS: 250 policy, 251 rejected before write, notification dispatch disabled, role boundaries')

    endpointSamples = new Map()
    const samples = []
    const windows = []
    const sideTasks = []
    for (let i = 0; i < 15; i++) {
        for (const session of sessions) Object.assign(session,
            await tokens({ grant_type: 'refresh_token', refresh_token: session.refresh_token }))
        const work = [load(sessions, 120, 'mixed-10vu', samples, true, i)]
        if (i === 3) work.push((async () => {
            const sha256 = await excel(admin, 250, 'precloud')
            const receipt = await api(otherAdmin, '/api/hoc-vien/excel/import-status', 'POST', { sha256 })
            assert.equal(receipt.status, 200)
            assert.equal(JSON.parse(receipt.body).status, 'NOT_CONFIRMED')
            console.log('PASS: committed 250-row receipt invisible to other center')
        })())
        if (i === 8) work.push(backup('edunest-phase7d-mixed-backups'))
        const [results, ...side] = await Promise.allSettled(work)
        assert.equal(results.status, 'fulfilled', results.reason?.message)
        windows.push(results.value)
        sideTasks.push(...side.map(result => result.status === 'fulfilled' ? 'PASS' : result.reason.message))
    }
    console.log(JSON.stringify({ phase: 'mixed-10vu-summary', seconds: 1800, windows: windows.length,
        requests: windows.reduce((total, item) => total + item.requests, 0),
        errors: windows.reduce((total, item) => total + Object.values(item.errors).reduce((a, b) => a + b, 0), 0),
        attendance: windows.reduce((total, item) => total + (item.writes.attendance ?? 0), 0),
        payments: windows.reduce((total, item) => total + (item.writes.payment ?? 0), 0),
        peakWindowP95: Math.max(...windows.map(item => item.p95)), sideTasks,
        samples: samples.length, ...percentiles(samples) }))
    for (const [endpoint, { millis, http }] of endpointSamples) {
        console.log(JSON.stringify({ endpoint, requests: millis.length, http, ...percentiles(millis) }))
    }
    assert.ok(windows.every(item => item.p95 <= 500 && Object.keys(item.errors).length === 0)
        && sideTasks.every(result => result === 'PASS'), 'Mixed workload gate failed; see per-window evidence')
}

async function verifyExcelTimeout(admin, otherAdmin) {
    const tenant = admin.center.tenant
    assert.match(tenant, /^[a-f0-9-]{36}$/)
    const workbook = makeWorkbook(1, 'precloud-timeout')
    const sha256 = createHash('sha256').update(workbook).digest('hex')
    const status = async session => {
        const res = await api(session, '/api/hoc-vien/excel/import-status', 'POST', { sha256 })
        assert.equal(res.status, 200)
        return JSON.parse(res.body).status
    }
    const [command, args] = dockerCommand(['exec', '-i', process.env.PHASE7A_DB_CONTAINER,
        'psql', '-XwAtq', '-v', 'ON_ERROR_STOP=1', '-U', 'edunest', '-d', 'edunest'])
    const lock = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'] })
    const finished = new Promise(resolve => lock.once('close', resolve))
    lock.on('error', () => {})
    lock.stdin.on('error', () => {})
    let ready = false
    lock.stdout.on('data', chunk => { ready ||= chunk.toString().includes('tenant-write-gate-ready') })
    try {
        lock.stdin.write(`BEGIN; SET LOCAL idle_in_transaction_session_timeout='45s';
            SET LOCAL application_name='edunest-7d-excel-timeout-fixture';
            SELECT id FROM tenant WHERE id='${tenant}' FOR UPDATE;
            SELECT 'tenant-write-gate-ready';\n`)
        for (let i = 0; !ready && i < 100; i++) await delay(100)
        assert.ok(ready, 'fixture lock did not become ready')
        const request = assert.rejects(uploadWorkbook(admin, workbook, 'import', 4500), /Fixture timeout/)
        let sawImportWaiting = false
        for (let i = 0; i < 8; i++) {
            sawImportWaiting = sql('edunest', `SELECT EXISTS(SELECT 1 FROM pg_stat_activity holder
                CROSS JOIN pg_stat_activity waiter WHERE holder.application_name='edunest-7d-excel-timeout-fixture'
                AND holder.pid = ANY(pg_blocking_pids(waiter.pid)));`) === 't'
            if (sawImportWaiting) break
            await delay(350)
        }
        await request
        assert.ok(sawImportWaiting, 'did not observe the backend transaction waiting on the fixture lock')
        assert.equal(await status(admin), 'NOT_CONFIRMED')
        assert.equal(JSON.parse((await api(admin, student)).body).total, admin.center.expected)
        console.log('PASS: client timed out before commit; blocked writer observed, no visible student or receipt')
    } finally {
        lock.stdin.end('ROLLBACK;\n')
    }
    assert.equal(await finished, 0, 'fixture lock cleanup')
    let committed = false
    for (let i = 0; i < 60 && !committed; i++) {
        committed = (await status(admin)) === 'COMMITTED'
        if (!committed) await delay(1000)
    }
    assert.ok(committed, 'timed-out import never committed')
    assert.equal(await status(otherAdmin), 'NOT_CONFIRMED')
    const retry = await uploadWorkbook(admin, workbook, 'import', 30000)
    assert.equal(retry.status, 200)
    assert.equal(JSON.parse(retry.body).soHocVienTaoMoi, 0)
    assert.equal(JSON.parse((await api(admin, student)).body).total, admin.center.expected + 1)
    console.log('PASS: timed-out request later committed once; same-file retry creates zero; other tenant remains invisible')
}

const mode = process.argv[2]
assert.ok(process.argv.length === 2 || (process.argv.length === 3
    && ['--soak-existing', '--mixed-existing', '--excel-timeout-existing', '--controlled-read', '--controlled-mixed'].includes(mode)))
const action = mode ? () => soakExisting(mode) : main
action().catch(error => { console.error(error.message); process.exitCode = 1 })
