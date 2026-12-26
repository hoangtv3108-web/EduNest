import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Clock3, Receipt, Wallet } from 'lucide-react'
import { dsHoaDon, dsKy, moKy, khoaKy, phatHanh, soKy } from '../../api/soHocPhi'
import { layDanhSachLop } from '../../api/giaiDoan2Api'
import { useApiData } from '../../hooks/useApiData'
import { useBusy } from '../../hooks/useBusy'
import { foldSearch, formatDate, formatVND, todayISO } from '../../lib/format'
import PageHeader from '../../components/layout/PageHeader'
import SearchSelect from '../../components/ui/SearchSelect'
import ApiState from '../../components/ui/ApiState'
import Card from '../../components/ui/Card'
import DataTable from '../../components/ui/DataTable'
import KpiCard from '../../components/ui/KpiCard'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import ChiTietHocPhi, { PHIEU, TrangThaiThu } from './ChiTietHocPhi'

const STATES = { DA_THANH_TOAN: 'Đã tất toán', MOT_PHAN: 'Đã đóng một phần', CHUA_THANH_TOAN: 'Chưa thanh toán', CAN_DOI_CHIEU: 'Cần đối chiếu' }

export default function HocPhiPage() {
    const invoices = useApiData(dsHoaDon, true)
    const periods = useApiData(dsKy, true)
    const classes = useApiData(layDanhSachLop)
    const [params, setParams] = useSearchParams()
    const [period, setPeriod] = useState(todayISO().slice(0, 7))
    const [due, setDue] = useState(todayISO())
    const [lop, setClass] = useState('')
    const [month, selectMonth] = useState('')
    const [open, setOpen] = useState(false)
    const [closeMonth, setCloseMonth] = useState('')
    const [ledger, setLedger] = useState('')
    const [payment, setPayment] = useState('')
    const [invoice, setInvoice] = useState('')
    const [feedback, message] = useState(null)
    const { run, isBusy } = useBusy()
    const filter = params.get('trang-thai') ?? ''
    const text = params.get('q') ?? ''
    const selectedPeriod = params.get('ky') ?? ''
    const availablePeriods = [...new Set((invoices.data ?? []).map(row => row.kyHocPhi))].sort().reverse()
    const filtered = invoices.data?.filter(row => (!selectedPeriod || row.kyHocPhi === selectedPeriod)
        && (!payment || row.thanhToan === payment) && (filter !== 'late' || row.quaHan)
        && [row.tenHocVien,row.tenLop,row.kyHocPhi].some(value => foldSearch(value).includes(foldSearch(text.trim()))))
    const sum = (key, rows = invoices.data ?? []) => formatVND(rows.reduce((total,row) => total + Number(row[key]), 0))
    const changeParam = (key, value) => setParams(previous => {
        const next = new URLSearchParams(previous)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
    }, { replace: true })
    function update(task, success) {
        run('save', async () => {
            message(null)
            try {
                const result = await task()
                message({ text: typeof success === 'function' ? success(result) : success })
                periods.retry()
                invoices.retry()
            } catch (error) { message({ text: error.message, error: true }) }
        })
    }

    const columns = [
        { key: 'student', header: 'Học viên', sort: r => r.tenHocVien, cell: r => <><strong>{r.tenHocVien}</strong><span className="ax-cell-secondary">{r.tenLop}</span></> },
        { key: 'month', header: 'Kỳ học phí', cell: r => <>{r.kyHocPhi}<small className="ax-cell-secondary">Hạn {formatDate(r.hanDong)}</small></> },
        { key: 'total', header: 'Phải thu', align: 'right', cell: r => formatVND(r.phaiThu) },
        { key: 'paid', header: 'Đã đóng ròng', align: 'right', cell: r => formatVND(r.daDong) },
        { key: 'due', header: 'Còn thiếu', align: 'right', cell: r => <strong>{formatVND(r.conNo)}</strong> },
        { key: 'status', header: 'Trạng thái', cell: r => <TrangThaiThu state={r.thanhToan} late={r.quaHan} /> },
        { key: 'actions', header: 'Thao tác', cell: r => {
            const canCollect = r.conNo > 0 && r.thanhToan !== 'CAN_DOI_CHIEU'
            const label = canCollect ? 'Thu học phí' : 'Xem hóa đơn'
            return <button className={'ax-btn ' + (canCollect ? '' : 'ax-btn-outline')}
                aria-label={`${label} · ${r.tenHocVien}`} onClick={() => setInvoice(r.id)}>{label}</button>
        } },
    ]
    return <div className="ax-module">
        <PageHeader crumbs={[{ label: 'Tổng quan', to: '/app' }, { label: 'Học phí' }]} title="Học phí & thu tiền"
            actions={<><Link to="/app/nhac-no" className="ax-btn ax-btn-outline">Nhắc học phí</Link>
                <button className="ax-btn" aria-expanded={open} onClick={() => setOpen(!open)}><Receipt size={16} /> Quản lý kỳ thu</button></>} />
        {feedback && <p className={feedback.error ? 'form-error' : 'notice'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        {invoices.data && <div className="ax-kpi-grid">
            <KpiCard icon={Receipt} label="Tổng phải thu" value={sum('phaiThu')} />
            <KpiCard icon={Wallet} label="Đã đóng ròng" tone="success" value={sum('daDong')} />
            <KpiCard icon={Wallet} label="Còn phải thu" value={sum('conNo')} />
            <KpiCard icon={Clock3} label="Nợ quá hạn" tone="danger" value={sum('conNo', invoices.data.filter(row => row.quaHan))} />
        </div>}
        {open && <Card title="Kỳ thu và phát hành hóa đơn">
            {!periods.data ? <ApiState {...periods} /> : <>
                <form className="signature-fee-period" onSubmit={event => {
                    event.preventDefault()
                    update(async () => { const ky = await moKy({ thang: period + '-01', hanDong: due }); selectMonth(ky.thang) }, 'Đã mở kỳ thu.')
                }}>
                    <label className="field">Tháng thu<input type="month" value={period} required onChange={event => setPeriod(event.target.value)} /></label>
                    <label className="field">Hạn đóng<input type="date" min={period + '-01'} value={due} required onChange={event => setDue(event.target.value)} /></label>
                    <button className="ax-btn ax-btn-outline" disabled={isBusy('save')}>Mở kỳ thu</button>
                </form>
                <form className="signature-fee-period" onSubmit={event => {
                    event.preventDefault()
                    update(() => phatHanh(month, lop), rows => `Kỳ thu có ${rows.length} hóa đơn mới hoặc đã phát hành của lớp này.`)
                }}>
                    <SearchSelect label="Kỳ phát hành" value={month} onChange={selectMonth}
                        options={periods.data.filter(row => !row.daKhoa).map(row => ({ value: row.thang, label: row.thang.slice(0,7) }))} />
                    <SearchSelect label="Lớp học" value={lop} onChange={setClass}
                        options={(classes.data ?? []).map(row => ({ value: row.id, label: row.tenLop }))} />
                    <button className="ax-btn" disabled={isBusy('save') || !month || !lop}>Phát hành hóa đơn</button>
                </form>
                <ul className="signature-fee-history">{periods.data.map(row => <li key={row.thang}>
                    <div><strong>{row.thang.slice(0, 7)}</strong><small>Hạn {formatDate(row.hanDong)} · {row.daKhoa ? 'Đã khóa' : 'Đang mở'}</small></div>
                    <div className="btn-group">
                        <button className="ax-btn ax-btn-outline" onClick={() => setLedger(row.thang)}>Xem sổ kỳ</button>
                        {!row.daKhoa && row.thang.slice(0,7) < todayISO().slice(0,7) &&
                            <button className="ax-btn ax-btn-outline" disabled={isBusy('save')} onClick={() => setCloseMonth(row.thang)}>Khóa sổ</button>}
                    </div>
                </li>)}</ul>
                {ledger && <Ledger key={ledger} month={ledger} locked={periods.data.find(row => row.thang === ledger)?.daKhoa} />}
            </>}
        </Card>}
        <Card title="Danh sách hóa đơn" subtitle={filtered ? `${filtered.length} hóa đơn` : undefined}>
            <div className="ax-filter-grid">
                <label className="field">Tìm hóa đơn<input type="search" value={text} onChange={e => changeParam('q', e.target.value)} /></label>
                <SearchSelect label="Kỳ học phí" value={selectedPeriod} onChange={value => changeParam('ky', value)} clearable
                    options={availablePeriods.map(value => ({ value, label: value }))} />
                <label className="field">Thanh toán<select aria-label="Thanh toán" value={payment} onChange={e => setPayment(e.target.value)}>
                    <option value="">Tất cả</option>{Object.entries(STATES).map(([key,label]) => <option value={key} key={key}>{label}</option>)}
                </select></label>
                <label className="ax-check"><input type="checkbox" checked={filter === 'late'}
                    onChange={e => changeParam('trang-thai',e.target.checked ? 'late' : '')} /> Chỉ xem khoản quá hạn</label>
            </div>
            {filtered ? <DataTable key={JSON.stringify([payment, filter, text, selectedPeriod])} label="Danh sách hóa đơn"
                columns={columns} rows={filtered} rowKey={row => row.id} pageSize={10} empty="Không có hóa đơn phù hợp." /> : <ApiState {...invoices} />}
        </Card>
        {invoice && <ChiTietHocPhi id={invoice} onClose={() => setInvoice('')} onSaved={invoices.retry} />}
        {closeMonth && <ConfirmDialog title="Khóa sổ kỳ thu?"
            description="Số liệu kỳ sẽ được chốt. Thu hoặc hoàn sau thời điểm này được ghi vào kỳ đang mở."
            onCancel={() => setCloseMonth('')} onConfirm={() => {
                const value = closeMonth
                setCloseMonth('')
                update(() => khoaKy(value), 'Đã khóa sổ kỳ thu.')
            }} />}
    </div>
}
function Ledger({ month, locked }) {
    const load = useCallback(() => soKy(month), [month, locked])
    const data = useApiData(load)
    if (!data.data) return <ApiState {...data} />
    const sum = field => data.data.hoaDon.reduce((v,r) => v + Number(r[field]),0)
    const cash = type => data.data.dongTien.filter(r => r.loai === type).reduce((v,r) => v + Number(r.so_tien),0)
    return <section>
        <h3>Sổ kỳ {month.slice(0,7)} · {locked ? 'Số liệu lúc khóa' : 'Số liệu hiện tại'}</h3>
        <dl className="signature-fee-totals">
            <div><dt>Phát sinh</dt><dd>{formatVND(sum('so_tien'))}</dd></div>
            <div><dt>Miễn giảm</dt><dd>{formatVND(sum('mien_giam'))}</dd></div>
            <div><dt>Đã đóng ròng theo hóa đơn</dt><dd>{formatVND(sum('da_dong'))}</dd></div>
            <div><dt>Công nợ theo hóa đơn</dt><dd>{formatVND(sum('con_no'))}</dd></div>
            <div><dt>Thu ghi sổ trong tháng</dt><dd>{formatVND(cash('THU'))}</dd></div>
            <div><dt>Hoàn ghi sổ trong tháng</dt><dd>{formatVND(cash('HOAN'))}</dd></div>
            <div><dt>Dòng tiền ròng</dt><dd>{formatVND(cash('THU')-cash('HOAN'))}</dd></div>
        </dl>
        <DataTable label="Giao dịch kỳ thu" rows={data.data.dongTien} rowKey={r => r.id} empty="Chưa có giao dịch trong tháng."
            columns={[
                { key:'ma', header:'Chứng từ', cell:r=>r.ma_chung_tu },
                { key:'ngay', header:'Ngày ghi sổ', cell:r=>formatDate(r.ngay_giao_dich) },
                { key:'loai', header:'Loại', cell:r=>PHIEU[r.loai] },
                { key:'tien', header:'Số tiền', align:'right', cell:r=>formatVND(r.so_tien) },
            ]} />
    </section>
}

