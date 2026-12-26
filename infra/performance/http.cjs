const assert = require('node:assert/strict')
const { randomUUID, createHash } = require('node:crypto')
const { writeFileSync, readFileSync } = require('node:fs')
const { spawnSync } = require('node:child_process')
const { chromium } = require(process.env.PHASE6_PLAYWRIGHT || 'playwright-core')

const app = 'http://localhost:5173'
const db = process.env.PHASE6_DB
const mode = process.env.PHASE6_MODE
const workers = Number(process.env.PHASE6_VUS || 5)
const duration = Number(process.env.PHASE6_SECONDS || 10)
const maxRate = Number(process.env.PHASE6_MAX_RPS || 24)
const tenantCount = Number(process.env.PHASE6_TENANTS || 100)
const students = Number(process.env.PHASE6_STUDENTS || 100)
assert.match(db, /^edunest_phase6_[abcdr]_[a-z0-9]+$/)
assert.ok(['baseline', 'legacy-after', 'paged', 'restore'].includes(mode))
assert.ok(Number.isInteger(workers) && workers >= 1 && workers <= 50)
assert.ok(Number.isInteger(duration) && duration >= 3 && duration <= 300)
assert.ok(Number.isInteger(maxRate) && maxRate >= 1 && maxRate <= 100)
assert.ok([1, 10, 100].includes(tenantCount) && [100, 200].includes(students))
const psql = process.env.PHASE6_PSQL || 'psql'
const fixedId = (kind, tenant, row) => createHash('md5').update(`${kind}:${tenant}:${row}`)
    .digest('hex').replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5')

async function getToken(browser, account, performance) {
    const page = await browser.newPage()
    await page.addInitScript(() => {
        window.measurements = { lcp: null, cls: 0, longTaskMsAbove50: 0 }
        new PerformanceObserver(({ getEntries }) => {
            window.measurements.lcp = getEntries().at(-1).startTime
        }).observe({ type: 'largest-contentful-paint', buffered: true })
        new PerformanceObserver(({ getEntries }) => {
            for (const entry of getEntries()) {
                if (!entry.hadRecentInput) window.measurements.cls += entry.value
            }
        }).observe({ type: 'layout-shift', buffered: true })
        new PerformanceObserver(({ getEntries }) => {
            for (const entry of getEntries()) window.measurements.longTaskMsAbove50 += Math.max(0, entry.duration - 50)
        }).observe({ type: 'longtask', buffered: true })
    })
    try {
        await page.goto(app + '/login')
        await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
        await page.locator('#username').fill(account.emailQuanTri)
        await page.locator('#password').fill(account.matKhau)
        await page.locator('#kc-login').click()
        await page.getByRole('heading', { name: 'Tổng quan', exact: true }).waitFor()
        await page.evaluate(async () => {
            await document.fonts.ready
            await new Promise(resolve => setTimeout(resolve, 250))
        })
        const browserMetrics = await page.evaluate(() => ({
            ...window.measurements,
            navigation: performance.getEntriesByType('navigation').map(({ responseStart, domContentLoadedEventEnd }) =>
                ({ responseStart, domContentLoadedEventEnd })),
            api: performance.getEntriesByType('resource').filter(entry => new URL(entry.name).pathname.startsWith('/api/'))
                .map(({ name, startTime, duration, encodedBodySize }) =>
                    ({ path: new URL(name).pathname, startTime, duration, encodedBodySize })),
        }))
        performance.push(browserMetrics)
        return await page.evaluate(() => JSON.parse(sessionStorage.getItem('edunest.tokens')).accessToken)
    } finally {
        await page.close()
    }
}

async function setup() {
    const file = process.env.PHASE6_ACCOUNTS
    if (mode !== 'baseline') return JSON.parse(readFileSync(file, 'utf8'))
    const accounts = []
    for (let index = 1; index <= Math.min(tenantCount, 4); index++) {
        const account = {
            tenTrungTam: 'Phase6 benchmark ' + index,
            hoTenQuanTri: 'Phase6 fixture',
            emailQuanTri: 'phase6-' + randomUUID() + '@example.invalid',
            matKhau: randomUUID() + 'Ab0!',
        }
        const response = await fetch('http://127.0.0.1:8080/api/public/tenants', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(account),
            redirect: 'error', signal: AbortSignal.timeout(10000),
        })
        assert.equal(response.status, 201)
        account.tenant = (await response.json()).tenantId
        accounts.push(account)
    }
    const args = ['-X', '-h', '127.0.0.1', '-p', '55432', '-U', 'edunest', '-d', db,
        '-v', `tenants=${tenantCount}`, '-v', `students=${students}`, '-f', 'infra/performance/seed.sql']
    for (let index = 0; index < 4; index++) {
        args.push('-v', `tenant${index + 1}=${(accounts[index] || accounts[0]).tenant}`)
    }
    const seed = spawnSync(psql, args, { stdio: 'inherit' })
    assert.equal(seed.status, 0)
    writeFileSync(file, JSON.stringify(accounts), { flag: 'wx', mode: 0o600 })
    return accounts
}

function summarize(samples) {
    const sorted = samples.map(sample => sample.ms).sort((a, b) => a - b)
    const percentile = p => sorted[Math.ceil(p * sorted.length) - 1]
    return {
        count: sorted.length, avg: sorted.reduce((sum, val) => sum + val, 0) / sorted.length,
        median: percentile(.5), p90: percentile(.9), p95: percentile(.95), p99: percentile(.99),
        errors: samples.filter(sample => sample.status !== 200).length,
        timeouts: samples.filter(sample => sample.timeout).length,
        averageBytes: samples.reduce((sum, sample) => sum + sample.bytes, 0) / samples.length,
    }
}

async function main() {
    const browser = await chromium.launch({ executablePath: process.env.PHASE6_CHROME, headless: true })
    const browserMetrics = []
    let tokens
    try {
        const accounts = await setup()
        tokens = []
        for (const account of accounts) tokens.push(await getToken(browser, account, browserMetrics))
    } finally {
        await browser.close()
    }
    const paged = mode === 'paged' || mode === 'restore'
    const student = '/api/hoc-vien' + (paged ? '?page=0&size=10' : '')
    const routes = {
        students: () => student,
        dashboard: () => '/api/tong-quan',
        tuition: () => '/api/hoa-don?kyHocPhi=2026-12',
        classes: () => '/api/lop',
        schedule: tenant => `/api/lop/${fixedId('class', tenant, 1)}/buoi-hoc`,
        attendance: tenant => `/api/diem-danh/buoi-hoc/${fixedId('lesson', tenant, 1)}`,
        enrollment: tenant => `/api/ghi-danh/lop/${fixedId('class', tenant, 1)}`,
        tuitionReport: () => '/api/bao-cao/doanh-thu?thang=2026-12',
        attendanceReport: () => '/api/bao-cao/chuyen-can?thang=2026-12',
        audit: () => '/api/audit-log',
        notificationHistory: () => '/api/nhac-no/thong-bao',
        notificationSettings: () => '/api/nhac-no/cai-dat',
    }
    const endpoints = process.env.PHASE6_MIX === 'read' ? Object.keys(routes) : ['students']
    async function request(endpoint, index) {
        const tenant = index + 1
        const start = performance.now()
        let status = 0
        let bytes = 0
        let timeout = false
        try {
            const response = await fetch(app + routes[endpoint](tenant), {
                headers: { Authorization: 'Bearer ' + tokens[index] },
                signal: AbortSignal.timeout(3000),
                redirect: 'error',
            })
            const body = await response.text()
            status = response.status
            bytes = Buffer.byteLength(body)
            if (status === 200 && endpoint === 'students') {
                const json = JSON.parse(body)
                const rows = paged ? json.rows : json
                assert.equal(rows.length, paged ? 10 : students)
                assert.ok(rows.every(row => row.hoTen.startsWith(`Phase6 ${tenant} student `)), 'tenant boundary')
            }
        } catch (error) {
            if (error.code === 'ERR_ASSERTION') throw error
            status = 0
            timeout = error.name === 'TimeoutError'
        }
        return { endpoint, tenant, ms: performance.now() - start, status, timeout, bytes }
    }
    for (let round = 0; round < 12; round++) {
        const warmup = await request('students', round % tokens.length)
        assert.equal(warmup.status, 200)
    }
    const samples = []
    const start = performance.now()
    let stopped = false
    let errors = 0
    const intervalMs = 1000 / maxRate
    let nextRequest = start
    await Promise.all(Array.from({ length: workers }, async (_, worker) => {
        let index = worker
        while (!stopped && performance.now() - start < duration * 1000) {
            const slot = nextRequest = Math.max(nextRequest, performance.now()) + intervalMs
            await new Promise(resolve => setTimeout(resolve, Math.max(0, slot - performance.now())))
            if (stopped || performance.now() - start >= duration * 1000) break
            const sample = await request(endpoints[index % endpoints.length], index % tokens.length)
            samples.push(sample)
            if (sample.status !== 200) errors++
            if (errors >= 5 && errors / samples.length > .05) stopped = true
            index++
        }
    }))
    const elapsedSeconds = (performance.now() - start) / 1000
    const result = {
        mode, workers, maxRate, authenticatedTenants: tokens.length, tenantCount, studentsPerTenant: students,
        pageSize: paged ? 10 : null, elapsedSeconds, stopped, requestsPerSecond: samples.length / elapsedSeconds,
        endpoints: Object.fromEntries(endpoints.map(key => [key, summarize(samples.filter(s => s.endpoint === key))])),
        browserMetrics, samples,
    }
    writeFileSync(process.env.PHASE6_OUTPUT, JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify({ ...result, samples: undefined }))
    if (process.env.PHASE6_EXPECT_THROTTLE === 'true') {
        assert.ok(stopped && samples.some(sample => sample.status === 429))
        assert.ok(samples.every(sample => [200, 429].includes(sample.status)))
    } else {
        assert.ok(!stopped && errors === 0 && samples.length >= 20)
    }
}

module.exports = { getToken, fixedId }
if (require.main === module) {
    main().catch(error => { console.error(error.message); process.exitCode = 1 })
}
