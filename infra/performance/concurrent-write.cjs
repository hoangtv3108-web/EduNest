// This script writes only to the dedicated synthetic restore clone.
const assert = require('node:assert/strict')
const { readFileSync, writeFileSync } = require('node:fs')
const { execFileSync } = require('node:child_process')
const { chromium } = require(process.env.PHASE6_PLAYWRIGHT || 'playwright-core')
const { getToken, fixedId } = require('./http.cjs')

const db = process.env.PHASE6_DB
assert.match(db, /^edunest_phase6_r_[a-z0-9]+$/)
const accounts = JSON.parse(readFileSync(process.env.PHASE6_ACCOUNTS, 'utf8'))
assert.equal(accounts.length, 4)
assert.ok(accounts.every(account => account.emailQuanTri.endsWith('@example.invalid')))
const psql = process.env.PHASE6_PSQL
const port = process.env.PHASE6_DB_PORT || '55432'
assert.ok(['55432', '55433'].includes(port))
const base = 'http://localhost:5173'

function sql(statement) {
    return execFileSync(psql, ['-XwAt', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-p', port,
        '-U', 'edunest', '-d', db, '-c', statement], { encoding: 'utf8' }).trim()
}

async function main() {
    assert.equal(sql("SELECT count(*) FROM tenant WHERE ten_trung_tam LIKE 'Phase6 benchmark %'"), '4')
    const browser = await chromium.launch({ executablePath: process.env.PHASE6_CHROME, headless: true })
    let tokens = []
    try {
        for (const account of accounts) tokens.push(await getToken(browser, account, []))
    } finally {
        await browser.close()
    }
    async function request(index, route, method = 'GET', data) {
        const clock = performance.now()
        const response = await fetch(base + route, {
            method, headers: { Authorization: 'Bearer ' + tokens[index], 'Content-Type': 'application/json' },
            body: data === undefined ? undefined : JSON.stringify(data), redirect: 'error', signal: AbortSignal.timeout(6000),
        })
        const text = await response.text()
        return { status: response.status, ms: performance.now() - clock, body: text ? JSON.parse(text) : null }
    }
    const lesson = fixedId('lesson', 2, 1)
    const pupil = fixedId('student', 2, 1)
    const classId = fixedId('class', 4, 1)
    const invoices = await request(3, '/api/hoa-don?kyHocPhi=2026-12')
    const invoice = invoices.body.find(row => row.ghiDanhId === fixedId('enroll', 4, 3))
    assert.match(invoice.id, /^[0-9a-f-]{36}$/)
    const registration = { lopId: classId, kyHocPhi: 'phase6-concurrent', hanDong: '2026-12-31' }
    const attendance = state => ({ buoiHocId: lesson, danhSach: [{ hocVienId: pupil, trangThai: state, version: 0 }] })
    const payment = { trangThai: 'DA_THANH_TOAN', version: invoice.version }
    assert.equal(sql(`SELECT version FROM diem_danh WHERE buoi_hoc_id='${lesson}' AND hoc_vien_id='${pupil}'`), '0')
    assert.equal(invoice.trangThai, 'CHUA_THANH_TOAN')
    const work = [
        ['student', request(0, '/api/hoc-vien?page=0')],
        ['attendance-a', request(1, '/api/diem-danh', 'POST', attendance('VANG'))],
        ['attendance-b', request(1, '/api/diem-danh', 'POST', attendance('CO_PHEP'))],
        ['report', request(2, '/api/bao-cao/doanh-thu?thang=2026-12')],
        ['queue-history', request(3, '/api/nhac-no/thong-bao')],
        ['payment-a', request(3, `/api/hoa-don/${invoice.id}/trang-thai`, 'PATCH', payment)],
        ['payment-b', request(3, `/api/hoa-don/${invoice.id}/trang-thai`, 'PATCH', payment)],
        ['billing-a', request(3, '/api/hoa-don/tinh-hoc-phi', 'POST', registration)],
        ['billing-b', request(3, '/api/hoa-don/tinh-hoc-phi', 'POST', registration)],
    ]
    const result = Object.fromEntries(await Promise.all(work.map(async ([label, call]) => [label, await call])))
    assert.ok(result.student.body.rows.every(row => row.hoTen.startsWith('Phase6 1 student ')))
    assert.deepEqual([result['attendance-a'].status, result['attendance-b'].status].sort(), [200, 409])
    for (const label of ['payment-a', 'payment-b']) assert.equal(result[label].status, 204)
    for (const label of ['student', 'report', 'queue-history', 'billing-a', 'billing-b']) assert.equal(result[label].status, 200)
    const persisted = {
        attendanceVersion: sql(`SELECT version FROM diem_danh WHERE buoi_hoc_id='${lesson}' AND hoc_vien_id='${pupil}'`),
        paymentState: sql(`SELECT trang_thai FROM hoa_don_hoc_phi WHERE id='${invoice.id}'`),
        paymentAudit: sql(`SELECT count(*) FROM nhat_ky_kiem_toan
            WHERE hanh_dong='XAC_NHAN_NOP_HOC_PHI' AND doi_tuong_id='${invoice.id}'`),
        newInvoices: sql(`SELECT count(*) FROM hoa_don_hoc_phi h JOIN ghi_danh g ON g.id=h.ghi_danh_id
            WHERE g.lop_id='${classId}' AND h.ky_hoc_phi='phase6-concurrent'`),
        queueEvents: sql('SELECT count(*) FROM sms_reminder_event'),
    }
    assert.deepEqual(persisted, { attendanceVersion: '1', paymentState: 'DA_THANH_TOAN', paymentAudit: '1', newInvoices: '20', queueEvents: '200' })
    const timing = Object.fromEntries(Object.entries(result).map(([label, { status, ms }]) => [label, { status, ms }]))
    writeFileSync('evidence/phase6-performance/mixed-concurrency.json', JSON.stringify({ timing, persisted }, null, 2) + '\n')
    console.log('PASS: four tenants mixed reads/writes, single payment audit, attendance version conflict, no duplicate invoices')
}

main().catch(error => { console.error(error.message); process.exitCode = 1 })
