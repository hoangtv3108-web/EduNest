const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const https = require('node:https')
const { readFileSync } = require('node:fs')
const { spawnSync } = require('node:child_process')
const { performance } = require('node:perf_hooks')
const { chromium } = require(process.env.PHASE6_PLAYWRIGHT || 'playwright-core')
const app = 'https://app.phase6.localhost:18443'
const auth = 'https://auth.phase6.localhost:18443'
const ca = readFileSync(process.env.PHASE6_CA_FILE)
const keycloakContainer = process.env.PHASE6_KEYCLOAK_CONTAINER
assert.match(keycloakContainer, /^(?:[0-9a-f]{12}|[0-9a-f]{64})$/)

function verifyFixtureIdentity(email) {
    assert.match(email, /^phase6-[0-9a-f-]{36}@example\.invalid$/)
    const command = [
        'set -eu',
        'dir=$(mktemp -d)',
        'config="$dir/kcadm.config"',
        'trap \'rm -f -- "$config"; rmdir -- "$dir"\' EXIT',
        'admin=/opt/keycloak/bin/kcadm.sh',
        '"$admin" config credentials --config "$config" --server http://127.0.0.1:8080 --realm master --user "$KEYCLOAK_ADMIN" --password "$KEYCLOAK_ADMIN_PASSWORD"',
        'users=$("$admin" get users --config "$config" -r edunest -q "username=$1" --fields id --format csv --noquotes)',
        'id=$(printf "%s\\n" "$users" | tail -n 1 | tr -d "\\r")',
        'case "$id" in ""|*[!0-9a-f-]*) exit 2;; esac',
        '"$admin" update "users/$id" --config "$config" -r edunest -s emailVerified=true -s lastName=Fixture',
    ].join('\n')
    const result = spawnSync('docker', ['exec', keycloakContainer, 'sh', '-c', command, '_', email], {
        encoding: 'utf8', timeout: 90000,
    })
    assert.equal(result.status, 0, 'verified only the synthetic Keycloak account through the internal admin API')
    console.log('PASS: verified the synthetic identity in Keycloak without SMTP')
}

function call(url, { method = 'GET', headers = {}, data } = {}) {
    const target = new URL(url)
    const body = data === undefined ? undefined : JSON.stringify(data)
    return new Promise((resolve, reject) => {
        const request = https.request({
            hostname: '127.0.0.1', port: 18443, servername: target.hostname,
            path: target.pathname + target.search, method, ca,
            headers: { Host: target.host, ...headers, ...(body && { 'Content-Type': 'application/json' }) },
        }, response => {
            let text = ''
            response.setEncoding('utf8')
            response.on('data', chunk => { text += chunk })
            response.on('error', reject)
            response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, text }))
        })
        request.setTimeout(15000, () => request.destroy(new Error('Fixture HTTP timeout')))
        request.on('error', reject)
        request.end(body)
    })
}

async function phase7a(tenant, headers) {
    const db = process.env.PHASE7A_DB_CONTAINER
    assert.match(db, /^(?:[0-9a-f]{12}|[0-9a-f]{64})$/)
    assert.match(tenant, /^[0-9a-f-]{36}$/)
    const label = spawnSync('docker', ['inspect', '--format', '{{index .Config.Labels "com.docker.compose.project"}}', db],
        { encoding: 'utf8' })
    assert.match(label.stdout.trim(), /^edunest-phase6-run-[a-f0-9]{8}$/)
    const sql = `
        BEGIN;
        CREATE TEMP TABLE fixture_centers AS
          SELECT CASE n WHEN 1 THEN '${tenant}'::uuid ELSE md5('phase7a:' || n)::uuid END id, n
          FROM generate_series(1, 100) n;
        INSERT INTO tenant(id, ten_trung_tam)
          SELECT id, 'Phase7A fixture ' || n FROM fixture_centers WHERE n > 1;
        INSERT INTO hoc_vien(tenant_id, ho_ten)
          SELECT id, 'Phase7A student ' || n || '-' || s FROM fixture_centers CROSS JOIN generate_series(1, 100) s;
        COMMIT;
        ANALYZE;
    `
    const seed = spawnSync('docker', ['exec', '-i', db, 'psql', '-XwAt', '-v', 'ON_ERROR_STOP=1',
        '-U', 'edunest', '-d', 'edunest'], { input: sql, encoding: 'utf8' })
    assert.equal(seed.status, 0, 'synthetic sizing dataset')
    const url = app + '/api/hoc-vien?page=0&size=10'
    async function sample() {
        const start = performance.now()
        const response = await call(url, { headers })
        const ms = performance.now() - start
        assert.equal(response.status, 200)
        const result = JSON.parse(response.text)
        assert.equal(result.total, 100)
        assert.equal(result.rows.length, 10)
        assert.ok(result.rows.every(row => row.hoTen.startsWith('Phase7A student 1-')))
        return ms
    }
    for (let warmup = 0; warmup < 12; warmup++) await sample()
    const started = performance.now()
    let slot = started
    const results = []
    await Promise.all(Array.from({ length: 8 }, async () => {
        while (performance.now() - started < 15000) {
            slot = Math.max(slot, performance.now()) + 1000 / 24
            await new Promise(resolve => setTimeout(resolve, Math.max(0, slot - performance.now())))
            if (performance.now() - started < 15000) results.push(await sample())
        }
    }))
    const elapsedSeconds = (performance.now() - started) / 1000
    const sorted = [...results].sort((a, b) => a - b)
    assert.ok(sorted.length >= 100)
    console.log('PHASE7A_HTTP ' + JSON.stringify({
        tenants: 100, totalStudents: 10000, authenticatedTenants: 1, vus: 8, pageSize: 10,
        elapsedSeconds, requests: sorted.length, p95Ms: sorted[Math.ceil(sorted.length * .95) - 1], rawMs: results,
    }))
}

async function smoke() {
    const browser = await chromium.launch({ executablePath: process.env.PHASE6_CHROME, headless: true })
    try {
        assert.equal((await call(app + '/login')).status, 200)
        const descriptor = await call(auth + '/realms/edunest/.well-known/openid-configuration')
        assert.equal(descriptor.status, 200)
        assert.equal(JSON.parse(descriptor.text).issuer, auth + '/realms/edunest')
        assert.equal((await call(auth + '/admin/')).status, 403)
        assert.equal((await call(app + '/actuator/metrics')).status, 404)
        assert.equal((await call(app + '/api/hoc-vien?page=0')).status, 401)
        console.log('PASS: Caddy TLS certificate and hostname verified against the isolated CA')
        const account = {
            tenTrungTam: 'Phase 6 Container',
            hoTenQuanTri: 'Phase 6 Fixture',
            emailQuanTri: 'phase6-' + randomUUID() + '@example.invalid',
            matKhau: randomUUID() + 'Aa9!',
        }
        const register = await call(app + '/api/public/tenants', { method: 'POST', data: account })
        assert.equal(register.status, 201, 'container fixture registration')
        const tenant = JSON.parse(register.text).tenantId
        verifyFixtureIdentity(account.emailQuanTri)
        const page = await browser.newPage({ ignoreHTTPSErrors: true })
        const network = []
        page.on('response', response => {
            const url = new URL(response.url())
            if (url.pathname.includes('/protocol/openid-connect/') || url.pathname.startsWith('/api/')) {
                network.push({ host: url.host, path: url.pathname, status: response.status() })
            }
        })
        page.on('requestfailed', request => {
            const url = new URL(request.url())
            network.push({ host: url.host, path: url.pathname, error: request.failure()?.errorText })
        })
        try {
            await page.goto(app + '/login')
            await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
            await page.locator('#username').fill(account.emailQuanTri)
            await page.locator('#password').fill(account.matKhau)
            await page.locator('#kc-login').click()
            await page.getByRole('heading', { name: 'Tổng quan', exact: true }).waitFor({ timeout: 30000 })
            const token = await page.evaluate(() => JSON.parse(sessionStorage.getItem('edunest.tokens')).accessToken)
            const headers = { Authorization: 'Bearer ' + token }
            const pupils = await call(app + '/api/hoc-vien?page=0&size=10', { headers })
            assert.equal(pupils.status, 200)
            assert.match(pupils.headers['x-request-id'], /^[a-f0-9]{32}$/)
            assert.equal(JSON.parse(pupils.text).total, 0)
            const search = await call(app + '/api/hoc-vien/search', { method: 'POST', headers, data: { q: 'PHỤ HUYNH' } })
            assert.equal(search.status, 200)
            assert.deepEqual(JSON.parse(search.text).rows, [])
            const settings = await call(app + '/api/nhac-no/cai-dat', { headers })
            assert.equal(settings.status, 200)
            assert.equal(JSON.parse(settings.text).dispatchEnabled, false)
            if (process.env.PHASE7A_BENCHMARK === 'true') await phase7a(tenant, headers)
            console.log('PASS: TLS gateway, hardened Nginx, real PKCE, PostgreSQL tenant registration, paged GET, POST search and settings')
        } catch (error) {
            const current = new URL(page.url())
            console.error(JSON.stringify({ host: current.host, path: current.pathname, network: network.slice(-20) }))
            throw error
        } finally {
            await page.close()
        }
    } finally {
        await browser.close()
    }
}

smoke().catch(error => { console.error(error.message); process.exitCode = 1 })
