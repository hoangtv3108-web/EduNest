import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { BellRing, CalendarClock, CircleAlert, Mail, Smartphone, Users, Wallet } from 'lucide-react'
import { api } from '../../api/http'
import { layDanhSachHoaDon, layDanhSachHocVien } from '../../api/giaiDoan2Api'
import { layLichSuNhacNo } from '../../api/giaiDoan3Api'
import Card from '../../components/ui/Card'
import KpiCard from '../../components/ui/KpiCard'
import DataTable from '../../components/ui/DataTable'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import ApiState from '../../components/ui/ApiState'
import PageHeader from '../../components/layout/PageHeader'
import { useApiData } from '../../hooks/useApiData'
import { daysUntil, foldSearch, formatDate, formatVND, todayISO } from '../../lib/format'
import SearchSelect from '../../components/ui/SearchSelect'
import WorkDialog from '../../components/ui/WorkDialog'
import StatusBadge from '../../components/ui/StatusBadge'
import { useBusy } from '../../hooks/useBusy'

const BASE = '/api/nhac-no'
const STATES = {
    PENDING: 'Đang chờ', PROCESSING: 'Đang xử lý', SUBMITTED: 'Kênh đã tiếp nhận',
    SENT: 'Đã gửi', DELIVERED: 'Đã phát tin', RETRY_PENDING: 'Chờ thử lại',
    FAILED: 'Thất bại', UNKNOWN: 'Cần đối soát', FALLBACK_PENDING: 'Chờ Email dự phòng',
    CANCELLED: 'Đã hủy', DA_GUI: 'Đã ghi nhận gửi (cũ)', DANG_GUI: 'Đang gửi (cũ)', LOI: 'Lỗi (cũ)',
}
const CHANNELS = { SMS: 'SMS', EMAIL: 'Email dự phòng', ZALO_ZNS: 'ZNS (lịch sử)' }
const load = async () => {
    const [settings, overview, history, legacy] = await Promise.all([
        api(BASE + '/cai-dat'), api(BASE + '/tong-quan'), api(BASE + '/thong-bao'), layLichSuNhacNo(100),
    ])
    return { ...settings, overview, rows: [...history, ...legacy]
        .sort((a, b) => new Date(b.ngayTao) - new Date(a.ngayTao)) }
}

export default function NotificationCenter() {
    const data = useApiData(load, true)
    const [tab, setTab] = useState('send')
    const [notice, setNotice] = useState('')
    const [error, setError] = useState('')
    const { run, isBusy } = useBusy()
    const busy = isBusy('notification')
    const context = useOutletContext()
    const tenantName = context?.tenantName ?? ''

    async function action(request, success) {
        return run('notification', async () => {
            setNotice('')
            setError('')
            try {
                await request()
                setNotice(success)
                data.retry()
                return true
            } catch (e) {
                setError(e.message)
                return false
            }
        })
    }

    return <div className="ax-module">
        <PageHeader title="Nhắc học phí"
            crumbs={[{ label: 'Tổng quan', to: '/app' }, { label: 'Nhắc học phí' }]} />
        <div className="ax-view-switch" role="group" aria-label="Quản lý nhắc học phí">
            {[['send', 'Công nợ'], ['history', 'Lịch sử'], ['settings', 'Cài đặt'], ['recipient', 'Người nhận']].map(([key, label]) =>
                <button key={key} type="button" aria-pressed={tab === key} onClick={() => {
                    setTab(key)
                    setError('')
                    setNotice('')
                }}>{label}</button>)}
        </div>
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {!data.data ? <ApiState {...data} /> : <>
            {tab === 'history' && <History model={data.data} reload={data.retry} busy={busy} action={action} />}
            <div hidden={tab !== 'send'}>
                <Manual model={data.data} tenantName={tenantName} action={action} busy={busy} onHistory={() => setTab('history')} />
            </div>
            {tab === 'settings' && <Settings model={data.data} action={action} busy={busy} />}
            {tab === 'recipient' && <Recipient action={action} busy={busy} />}
        </>}
    </div>
}

function History({ model, reload, busy, action }) {
    const [channel, setChannel] = useState('')
    const [status, setStatus] = useState('')
    const [query, setQuery] = useState('')
    const [since, setSince] = useState('')
    const [before, setBefore] = useState('')
    const [cancel, setCancel] = useState(null)
    const totals = Object.fromEntries(model.overview.totals.map(r => [r.state, r.count]))
    const count = (...states) => states.reduce((sum, s) => sum + (totals[s] ?? 0), 0)
    const rows = model.rows.filter(r => (!channel || r.kenhGui === channel) && (!status || r.trangThai === status)
        && (!since || r.ngayNhac >= since) && (!before || r.ngayNhac <= before)
        && [r.tenHocVien, r.tenLop, r.kyHocPhi].some(v => v?.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))))
    const columns = [
        { key: 'time', header: 'Cập nhật', cell: r => new Date(r.ngayTao).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) },
        { key: 'invoice', header: 'Học viên · Lớp / Kỳ', cell: r => <><strong>{r.tenHocVien}</strong><br />{r.tenLop} · {r.kyHocPhi}</> },
        { key: 'channel', header: 'Kênh / Người nhận', cell: r => <>{CHANNELS[r.kenhGui] ?? '—'}<br />{r.nguoiNhan ?? '—'}</> },
        { key: 'status', header: 'Trạng thái', cell: r => <span className="ax-badge tone-neutral">{STATES[r.trangThai] ?? r.trangThai}</span> },
        { key: 'usage', header: 'Lượt thử / Segment', cell: r => r.attempts != null ? r.attempts + ' / ' + (r.actualSegments ?? r.estimatedSegments ?? '—') : '—' },
        { key: 'cost', header: 'Chi phí', cell: r => r.actualPrice != null
            ? r.actualPrice + ' ' + r.actualCurrency : r.estimatedVnd != null ? 'Ước tính ' + formatVND(r.estimatedVnd) : '—' },
        { key: 'cancel', header: 'Thao tác', cell: r => ['PENDING', 'RETRY_PENDING', 'FALLBACK_PENDING'].includes(r.trangThai)
            ? <button className="ax-btn ax-btn-outline" type="button" disabled={busy} onClick={() => setCancel(r)}>Hủy</button> : '—' },
    ]
    return <>
        <div className="ax-kpi-grid">
            <KpiCard icon={BellRing} label="Tổng sự kiện SMS-first" value={count(...Object.keys(totals))} />
            <KpiCard icon={CalendarClock} label="Đang chờ" value={count('PENDING', 'RETRY_PENDING', 'FALLBACK_PENDING')} />
            <KpiCard icon={Smartphone} label="Đã gửi / đã phát tin" value={count('SENT', 'DELIVERED')} hint={count('DELIVERED') + ' đã phát tin'} />
            <KpiCard icon={CircleAlert} label="Thất bại / cần đối soát" value={count('FAILED', 'UNKNOWN')} />
            <KpiCard icon={Mail} label="Lượt Email dự phòng" value={model.overview.emailFallbackAttempts ?? 0} />
            <KpiCard icon={Wallet} label="Dự trù tháng" value={model.overview.reservedMonthVnd == null ? 'Chưa xác định' : formatVND(model.overview.reservedMonthVnd)}
                hint={model.overview.monthSegments + ' segment · ' + model.overview.todaySegments + ' hôm nay'} />
        </div>
        {model.overview.nearingLimit && <p className="notice" role="status">Trung tâm đã dùng ít nhất 80% một giới hạn gửi.</p>}
        <Card title="Lịch sử gửi" actions={<button onClick={reload} className="ax-btn ax-btn-outline" type="button">Làm mới</button>}>
            <div className="ax-toolbar">
                <input aria-label="Tìm học viên, lớp hoặc kỳ" type="search" placeholder="Học viên, lớp hoặc kỳ" value={query} onChange={e => setQuery(e.target.value)} />
                <select aria-label="Kênh gửi" value={channel} onChange={e => setChannel(e.target.value)}>
                    <option value="">Tất cả kênh</option>{Object.entries(CHANNELS).filter(([key]) => key !== 'ZALO_ZNS' || model.rows.some(r => r.kenhGui === key))
                        .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                <select aria-label="Trạng thái" value={status} onChange={e => setStatus(e.target.value)}>
                    <option value="">Tất cả trạng thái</option>{Object.entries(STATES).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                <label>Từ <input type="date" value={since} onChange={e => setSince(e.target.value)} /></label>
                <label>Đến <input type="date" value={before} onChange={e => setBefore(e.target.value)} /></label>
            </div>
            <DataTable columns={columns} rows={rows} rowKey={r => r.id} label="Lịch sử gửi" pageSize={10} empty="Chưa có lần nhắc nào" />
        </Card>
        {cancel && <ConfirmDialog title="Hủy thông báo đang chờ?" description={cancel.kyHocPhi}
            onCancel={() => setCancel(null)} onConfirm={async () => {
                if (await action(() => api(BASE + '/thong-bao/' + cancel.id + '/huy', { method: 'POST' }), 'Đã hủy thông báo.')) setCancel(null)
            }} />}
    </>
}

const OUTSTANDING = 'CHUA_THANH_TOAN'
const DEBT_STATES = { overdue: 'Quá hạn', upcoming: 'Sắp đến hạn', later: 'Chưa đến hạn' }

function debtState(invoice, today) {
    const remaining = daysUntil(invoice.hanDong, today)
    return remaining < 0 ? 'overdue' : remaining <= 7 ? 'upcoming' : 'later'
}
const sumDue = rows => rows.reduce((total, row) => total + Math.round(Number(row.soTien) * 100), 0) / 100

function Manual({ model, tenantName, action, busy, onHistory }) {
    const invoices = useApiData(layDanhSachHoaDon)
    const [query, setQuery] = useState('')
    const [classId, setClass] = useState('')
    const [period, setPeriod] = useState('')
    const [status, setStatus] = useState('')
    const [selected, setSelected] = useState(null)
    const today = todayISO()
    const unpaid = (invoices.data ?? []).map(row => ({ ...row, soTien: row.conNo ?? row.soTien }))
        .filter(row => row.trangThai === OUTSTANDING && Number(row.soTien) > 0)
    const classes = [...new Map(unpaid.map(row => [row.lopId ?? row.tenLop, { value: row.lopId ?? row.tenLop, label: row.tenLop }])).values()]
    const periods = [...new Set(unpaid.map(row => row.kyHocPhi))].sort((a, b) => b.localeCompare(a, 'vi'))
    const rows = unpaid.filter(row =>
        (!classId || (row.lopId ?? row.tenLop) === classId) && (!period || row.kyHocPhi === period)
        && (!status || debtState(row, today) === status) && foldSearch(row.tenHocVien).includes(foldSearch(query.trim())))
        .sort((a, b) => String(a.hanDong).localeCompare(String(b.hanDong)))
    const students = unpaid.every(row => row.hocVienId) ? new Set(unpaid.map(row => row.hocVienId)).size : unpaid.length ? '—' : 0
    const count = state => unpaid.filter(row => debtState(row, today) === state).length
    const demo = /^CMP436\b|^EduNest Demo\b/i.test(tenantName)
    const latest = new Map()
    for (const event of model.rows) {
        if (event.hoaDonId && !latest.has(event.hoaDonId)) latest.set(event.hoaDonId, event)
    }
    const columns = [
        { key: 'student', header: 'Học viên', cell: row => <><strong>{row.tenHocVien}</strong><span className="ax-cell-secondary">{row.tenLop}</span></> },
        { key: 'parent', header: 'Phụ huynh', cell: row => row.tenPhuHuynh || '—' },
        { key: 'period', header: 'Kỳ học phí', cell: row => row.kyHocPhi },
        { key: 'amount', header: 'Còn phải đóng', align: 'right', cell: row => <strong>{formatVND(row.soTien)}</strong> },
        { key: 'due', header: 'Hạn đóng', cell: row => row.hanDong ? formatDate(row.hanDong) : '—' },
        { key: 'status', header: 'Công nợ', cell: row => <span className={`ax-badge tone-${debtState(row, today) === 'overdue' ? 'danger' : 'warning'}`}>{DEBT_STATES[debtState(row, today)]}</span> },
        { key: 'reminder', header: 'Nhắc gần nhất', cell: row => {
            const event = latest.get(row.id)
            return event ? <StatusBadge>{STATES[event.trangThai] ?? event.trangThai}</StatusBadge> : <span className="ax-sub">—</span>
        } },
        { key: 'actions', header: 'Thao tác', cell: row => <button type="button" className="ax-btn ax-btn-outline" onClick={() => setSelected(row)}>Xem trước</button> },
    ]

    if (!invoices.data) return <ApiState {...invoices} />
    return <>
        <div className="ax-kpi-grid">
            <KpiCard icon={Wallet} label="Còn phải thu" value={formatVND(sumDue(unpaid))} tone="primary" />
            <KpiCard icon={Users} label="Học viên còn nợ" value={students} />
            <KpiCard icon={CircleAlert} label="Hóa đơn quá hạn" value={count('overdue')} tone="danger" />
            <KpiCard icon={CalendarClock} label="Hóa đơn sắp đến hạn" value={count('upcoming')} hint="Hôm nay và 7 ngày tới" tone="warning" />
        </div>
        {(!model.dispatchEnabled || demo) && <p className="notice">
            {demo ? 'Trung tâm demo chỉ dùng để xem trước. Không gửi lời nhắc.' : 'Máy chủ đang tắt gửi nhắc học phí.'}
        </p>}
        <Card title="Danh sách cần nhắc" subtitle={`${rows.length} hóa đơn`}
            actions={<button type="button" className="ax-btn ax-btn-outline" onClick={onHistory}>Xem lịch sử gửi</button>}>
            <div className="ax-filter-grid ax-debt-filters">
                <label className="field">Tìm học viên<input type="search" placeholder="Nhập tên học viên" value={query} onChange={e => setQuery(e.target.value)} /></label>
                <SearchSelect label="Lớp" placeholder="Tất cả lớp" value={classId} onChange={setClass} options={classes} clearable />
                <SearchSelect label="Kỳ học phí" placeholder="Tất cả kỳ" value={period} onChange={setPeriod}
                    options={periods.map(value => ({ value, label: value }))} clearable />
                <label className="field">Trạng thái<select value={status} onChange={e => setStatus(e.target.value)}>
                    <option value="">Tất cả trạng thái</option>{Object.entries(DEBT_STATES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select></label>
            </div>
            <DataTable key={JSON.stringify([query, classId, period, status])} label="Danh sách cần nhắc" columns={columns} rows={rows}
                rowKey={row => row.id} pageSize={10} empty={unpaid.length ? 'Không có hóa đơn phù hợp bộ lọc.' : 'Không có hóa đơn còn nợ.'} />
        </Card>
        {selected && <ReminderPreview key={selected.id} invoice={selected} tenantName={tenantName} demo={demo} model={model}
            unpaid={unpaid} action={action} busy={busy} onClose={() => setSelected(null)} />}
    </>
}

function ReminderPreview({ invoice, tenantName, demo, model, unpaid, action, busy, onClose }) {
    const loadPreview = useCallback(() => api(BASE + '/hoa-don/' + invoice.id + '/xem-truoc'), [invoice.id])
    const result = useApiData(loadPreview)
    const [error, setError] = useState('')
    const preview = result.data
    const sendable = !demo && model.dispatchEnabled && model.settings?.enabled && preview?.canSend && !!preview?.fingerprint
        && (preview.channel === 'EMAIL' ? model.smtpConfigured : preview.channel === 'SMS' && model.smsConfigured)
    const related = invoice.hocVienId ? unpaid.filter(row => row.hocVienId === invoice.hocVienId) : [invoice]
    return <WorkDialog title="Xem trước lời nhắc" busy={busy} onClose={onClose}>
        <div className="ax-flow-form">
            <dl className="ax-preview-facts">
                {tenantName && <div><dt>Trung tâm</dt><dd>{tenantName}</dd></div>}
                <div><dt>Học viên</dt><dd>{invoice.tenHocVien} · {invoice.tenLop}</dd></div>
                <div><dt>Phụ huynh</dt><dd>{invoice.tenPhuHuynh || 'Chưa có thông tin'}</dd></div>
                <div><dt>Kỳ được nhắc</dt><dd>{invoice.kyHocPhi}{invoice.hanDong && ' · Hạn ' + formatDate(invoice.hanDong)}</dd></div>
                <div><dt>Đã đóng kỳ này</dt><dd>{formatVND(0)}</dd></div>
                <div><dt>Còn phải đóng kỳ này</dt><dd>{formatVND(invoice.soTien)}</dd></div>
                {invoice.hocVienId && <div><dt>Tổng công nợ học viên</dt><dd>{formatVND(sumDue(related))}</dd></div>}
            </dl>
            {related.length > 1 && <details className="ax-debt-details"><summary>Các kỳ còn nợ ({related.length})</summary>
                {related.map(row => <p key={row.id}>{row.kyHocPhi} · {row.tenLop} · {formatVND(row.soTien)}</p>)}
            </details>}
            {!preview ? <ApiState {...result} /> : <>
                <p><strong>{preview.recipient ?? 'Chưa có người nhận được duyệt'}</strong> · {CHANNELS[preview.channel] ?? 'Chưa có kênh khả dụng'}</p>
                {preview.text ? <div className="ax-message-content">{preview.text}</div> :
                    <p className="ax-sub">Máy chủ chưa trả nội dung gửi cho hóa đơn này.</p>}
                {preview.size && <p className="ax-sub">{preview.size.segments} segment · {preview.estimatedVnd == null ? 'Chưa xác định chi phí' : formatVND(preview.estimatedVnd) + ' dự kiến'}</p>}
            </>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <footer className="ax-dialog-actions">
                <button type="button" className="ax-btn ax-btn-outline" onClick={onClose} disabled={busy}>Quay lại</button>
                <button className="ax-btn" type="button" disabled={!sendable || busy} onClick={async () => {
                    setError('')
                    const accepted = await action(() => api(BASE + '/hoa-don/' + invoice.id + '/yeu-cau', {
                        method: 'POST', body: { fingerprint: preview.fingerprint },
                    }), 'Đã đưa yêu cầu vào hàng đợi. Chưa gửi tin.')
                    if (accepted) onClose()
                    else { setError('Chưa thể tạo yêu cầu. Đang tải lại bản xem trước.'); result.retry() }
                }}>{busy ? 'Đang xác nhận…' : 'Xác nhận đưa vào hàng đợi'}</button>
            </footer>
        </div>
    </WorkDialog>
}

function Settings({ model, action, busy }) {
    const [form, setForm] = useState(model.settings)
    const [offsets, setOffsets] = useState(model.settings.offsets.join(', '))
    const field = (key, value) => setForm(prev => ({ ...prev, [key]: value }))
    return <Card title="Cài đặt thông báo" subtitle="Áp dụng cho trung tâm hiện tại.">
        <form className="ax-settings" onSubmit={e => {
            e.preventDefault()
            action(() => api(BASE + '/cai-dat', { method: 'PUT', body: { ...form, offsets: offsets.split(',').map(v => Number(v.trim())) } }), 'Đã lưu cấu hình nhắc học phí.')
        }}>
            <section className="ax-settings-row" aria-labelledby="reminder-channels">
                <div><h3 id="reminder-channels">Kênh gửi</h3>
                    <ul className="ax-channel-status">
                        <li><Smartphone size={16} aria-hidden="true" /><span>SMS · {model.provider} · {model.smsConfigured ? model.approvedBrandname + ' đã cấu hình' : 'Chưa cấu hình gateway'}</span></li>
                        <li><Mail size={16} aria-hidden="true" /><span>Email dự phòng · {model.smtpConfigured ? 'Đã cấu hình SMTP' : 'Chưa bật hoặc thiếu SMTP'}</span></li>
                    </ul>
                </div>
                <div className="ax-settings-switches">
                    <label className="ax-check"><input type="checkbox" checked={form.enabled} onChange={e => field('enabled',e.target.checked)} /> Bật gửi cho trung tâm</label>
                    <label className="ax-check"><input type="checkbox" checked={form.emailFallback} onChange={e => field('emailFallback',e.target.checked)} /> Cho phép Email dự phòng</label>
                </div>
            </section>
            <section className="ax-settings-row" aria-labelledby="reminder-scheduling">
                <h3 id="reminder-scheduling">Lịch gửi</h3>
                <div className="ax-settings-fields">
                <label className="field">Mốc nhắc (ngày, âm là trước hạn)<input required pattern="-?[0-9]+( *, *-?[0-9]+)*" value={offsets} onChange={e => setOffsets(e.target.value)} /></label>
                <label className="field">Giờ bắt đầu<input required type="time" min="08:00" max="19:59" value={form.from?.slice(0,5)} onChange={e => field('from', e.target.value)} /></label>
                <label className="field">Giờ kết thúc<input required type="time" min="08:01" max="20:00" value={form.until?.slice(0,5)} onChange={e => field('until', e.target.value)} /></label>
                </div>
            </section>
            <section className="ax-settings-row" aria-labelledby="reminder-limits">
                <h3 id="reminder-limits">Giới hạn và ngân sách SMS</h3>
                <div className="ax-settings-fields">
                {[['dailySegments','Segment / ngày',1,10000], ['monthlySegments','Segment / tháng',1,100000],
                    ['perInvoice','Sự kiện / hóa đơn',1,10], ['retries','Số lần thử lại SMS',0,5]].map(([key,label,min,max]) =>
                    <label className="field" key={key}>{label}<input required type="number" min={min} max={max}
                        value={form[key]} onChange={e => field(key,Number(e.target.value))} /></label>)}
                {[['unitPriceVnd', 'Giá dự trù mỗi segment (VNĐ)'],['monthlyBudgetVnd','Ngân sách dự trù tháng (VNĐ)']].map(([key, label]) =>
                    <label className="field" key={key}>{label}<input type="number" min="0.01" step="0.01" value={form[key] ?? ''}
                        onChange={e => field(key,e.target.value === '' ? null : Number(e.target.value))} /></label>)}
                </div>
            </section>
            <section className="ax-settings-row" aria-labelledby="reminder-templates">
                <div><h3 id="reminder-templates">Mẫu SMS</h3>
                    <p className="ax-sub">Dùng {'{brand}'} ở đầu mẫu. Mẫu SMS chỉ nên chứa lời nhắc chung, tránh tên học viên, số tiền và đường dẫn.</p>
                </div>
                <div className="ax-settings-messages">
                    {[['upcoming','Mẫu trước hạn'],['due','Mẫu đến hạn'],['overdue','Mẫu quá hạn']].map(([key,label]) =>
                        <label className="field" key={key}>{label}<textarea required maxLength={250} rows={3} value={form[key]} onChange={e => field(key,e.target.value)} /></label>)}
                </div>
            </section>
            <div className="ax-settings-actions"><button className="ax-btn" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu cấu hình'}</button></div>
        </form>
    </Card>
}

function Recipient({ action, busy }) {
    const students = useApiData(layDanhSachHocVien)
    const [id, setId] = useState('')
    const loadContact = useCallback(() => id ? api(BASE + '/nguoi-nhan/' + id) : Promise.resolve(null), [id])
    const result = useApiData(loadContact)
    const [flags, setFlags] = useState(null)
    useEffect(() => setFlags(result.data && {
        phoneConfirmed: result.data.smsConfirmed, emailApproved: result.data.emailApproved,
    }), [result.data])
    const parents = [...new Map((students.data ?? []).filter(r => r.phuHuynhId).map(r => [r.phuHuynhId, r])).values()]
    return <Card title="Người nhận đã liên kết">
        {!students.data ? <ApiState {...students} /> : <SearchSelect label="Phụ huynh" placeholder="Chọn phụ huynh" value={id}
            onChange={value => { setId(value); setFlags(null) }} clearable options={parents.map(r => ({
                value: r.phuHuynhId, label: r.tenPhuHuynh || 'Chưa có tên', detail: r.hoTen,
            }))} />}
        {id && !flags && <ApiState {...result} />}
        {result.data && flags && <form onSubmit={async e => {
            e.preventDefault()
            if (await action(() => api(BASE + '/nguoi-nhan/' + id, { method: 'PUT', body: flags }), 'Đã lưu quyền liên hệ.')) result.retry()
        }}>
            <p>{result.data.maskedPhone ?? 'Không có số di động hợp lệ'} · {result.data.maskedEmail ?? 'Không có Email hợp lệ'}</p>
            <p className="ax-sub">Chỉ xác nhận sau khi trung tâm đã kiểm tra quyền sở hữu số và quyền liên hệ ngoài hệ thống.</p>
            <label className="field"><span><input type="checkbox" checked={flags.phoneConfirmed} onChange={e => setFlags({ ...flags, phoneConfirmed: e.target.checked })} /> Đã xác minh số và được phép gửi SMS</span></label>
            <label className="field"><span><input type="checkbox" checked={flags.emailApproved} onChange={e => setFlags({ ...flags, emailApproved: e.target.checked })} /> Được phép gửi Email dự phòng</span></label>
            <button className="ax-btn" type="submit" disabled={busy}>Lưu quyền liên hệ</button>
        </form>}
    </Card>
}
