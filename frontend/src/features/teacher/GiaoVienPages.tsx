import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarDays, CheckCheck, ClipboardCheck } from 'lucide-react'
import { capNhatDiemDanh, layBangDiemDanh, layDanhSachBuoiHoc, layDanhSachLop } from '../../api/giaiDoan2Api'
import PageHeader from '../../components/layout/PageHeader'
import ApiState from '../../components/ui/ApiState'
import SearchSelect from '../../components/ui/SearchSelect'
import Card from '../../components/ui/Card'
import EmptyState from '../../components/ui/EmptyState'
import Notice from '../../components/ui/Notice'
import StatusBadge from '../../components/ui/StatusBadge'
import { useApiData } from '../../hooks/useApiData'
import { foldSearch, formatDate, todayISO } from '../../lib/format'
import { useBusy } from '../../hooks/useBusy'

type Lop = { id: string; tenLop: string; tenGiaoVien?: string }
type BuoiHoc = { id: string; ngayHoc: string; gioBatDau: string; gioKetThuc: string; trangThai?: string; buoiGocId?: string }
type DongDiemDanh = { hocVienId: string; tenHocVien: string; trangThai: string | null; ghiChu: string | null; version?: number }
const TRANG_THAI = { CO_MAT: 'Có mặt', VANG: 'Vắng', CO_PHEP: 'Vắng có phép' }

export function LichLopPage() {
    return <LopVaBuoiHoc diemDanh={false} />
}

export function DiemDanhNhanhPage() {
    return <LopVaBuoiHoc diemDanh />
}

function LopVaBuoiHoc({ diemDanh }: { diemDanh: boolean }) {
    const [params, setParams] = useSearchParams()
    const [dirty, setDirty] = useState(false)
    const lop = useApiData<Lop[]>(layDanhSachLop)
    const current = lop.data?.find(row => row.id === params.get('lop')) ?? lop.data?.[0]
    const title = diemDanh ? 'Điểm danh nhanh' : 'Lịch lớp của tôi'

    useEffect(() => {
        if (!dirty) return
        const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
        window.addEventListener('beforeunload', warn)
        return () => window.removeEventListener('beforeunload', warn)
    }, [dirty])

    function change(lopId: string, lessonId = '') {
        if (dirty && !window.confirm('Bỏ thay đổi điểm danh chưa lưu?')) return
        setDirty(false)
        setParams({ lop: lopId, ...(lessonId ? { buoi: lessonId } : {}) })
    }

    return <div className="ax-module">
        <PageHeader crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: title }]} title={title}
            description={diemDanh ? 'Chọn buổi học để ghi nhận có mặt, vắng và vắng có phép.' : 'Tra cứu lịch dạy của các lớp được phân công.'} />
        {!lop.data ? <ApiState {...lop} /> : !current ? <Card title="Lớp học">
            <EmptyState icon={CalendarDays} title="Chưa có lớp học được phép truy cập" />
        </Card> : <>
            <div className="card" style={{ marginBottom: 16 }}>
                <div className="ax-select-limited"><SearchSelect label="Lớp học" value={current.id} onChange={id => change(id)}
                    options={lop.data.map(l => ({ value: l.id, label: l.tenLop, detail: l.tenGiaoVien }))} /></div>
            </div>
            <DanhSachBuoiHoc key={current.id} lop={current} diemDanh={diemDanh} buoiId={params.get('buoi')}
                onSelect={id => change(current.id, id)} onDirty={setDirty} />
        </>}
    </div>
}

function DanhSachBuoiHoc({ lop, diemDanh, buoiId, onSelect, onDirty }: {
    lop: Lop
    diemDanh: boolean
    buoiId: string | null
    onSelect: (id: string) => void
    onDirty: (dirty: boolean) => void
}) {
    const load = useCallback(() => layDanhSachBuoiHoc(lop.id), [lop.id])
    const lich = useApiData<BuoiHoc[]>(load)
    const [date, setDate] = useState('')
    const [mode, setMode] = useState('all')
    if (!lich.data) return <ApiState {...lich} />
    if (!lich.data.length) return <Card title={lop.tenLop}><EmptyState icon={CalendarDays} title="Lớp chưa có buổi học" /></Card>
    const available = lich.data.filter(b => b.trangThai !== 'CANCELLED')
    const selected = available.find(b => b.id === buoiId)

    if (!diemDanh) {
        const day = date || todayISO()
        const anchor = Date.parse(day + 'T00:00:00Z')
        const offset = (new Date(anchor).getUTCDay() + 6) % 7
        const visible = lich.data.filter(b => {
            if (!date) return true
            if (mode === 'month') return b.ngayHoc.startsWith(date.slice(0, 7))
            if (mode === 'week') {
                const difference = (Date.parse(b.ngayHoc + 'T00:00:00Z') - anchor) / 86400000
                return difference >= -offset && difference < 7 - offset
            }
            return b.ngayHoc === date
        })
        return <Card title={lop.tenLop}>
            <div className="ax-toolbar" style={{ marginBottom: 14 }}>
                <label className="ax-calendar-filter">Chế độ <select value={mode} onChange={e => { setMode(e.target.value); setDate(e.target.value === 'all' ? '' : day) }}>
                    <option value="all">Danh sách</option><option value="day">Ngày</option><option value="week">Tuần</option><option value="month">Tháng</option>
                </select></label>
                {mode !== 'all' && <label className="ax-calendar-filter">Ngày tham chiếu <input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>}
            </div>
            {visible.length === 0 ? <EmptyState icon={CalendarDays} title="Không có buổi học trong khoảng đã chọn" /> :
                <ul className="ax-schedule-list">{visible.map(b => <li key={b.id} className="ax-schedule-item">
                    <span className="ax-time-badge">{b.gioBatDau.slice(0, 5)} – {b.gioKetThuc.slice(0, 5)}</span>
                    <div className="ax-schedule-meta"><strong>{lop.tenLop}</strong><span>{formatDate(b.ngayHoc)}</span></div>
                    {b.trangThai === 'CANCELLED' ? <StatusBadge tone="warning">Đã hủy</StatusBadge> : <>
                        {b.buoiGocId && <StatusBadge>Học bù</StatusBadge>}
                        <Link className="ax-btn ax-btn-outline" to={`/app/diem-danh?lop=${lop.id}&buoi=${b.id}`}>Điểm danh</Link>
                    </>}
                </li>)}</ul>}
        </Card>
    }

    return <>
        <div className="card" style={{ marginBottom: 16 }}>
            <div className="ax-select-limited"><SearchSelect label="Buổi học" placeholder="Chọn buổi học" value={selected?.id ?? ''}
                onChange={onSelect} clearable options={available.map(b => ({
                    value: b.id, label: formatDate(b.ngayHoc), detail: b.gioBatDau.slice(0, 5) + ' – ' + b.gioKetThuc.slice(0, 5),
                }))} /></div>
        </div>
        {selected ? <BangDiemDanh key={selected.id} buoi={selected} className={lop.tenLop} onDirty={onDirty} />
            : <Card title="Danh sách điểm danh"><EmptyState icon={ClipboardCheck} title="Chọn buổi học để bắt đầu điểm danh" /></Card>}
    </>
}

function BangDiemDanh({ buoi, className, onDirty }: { buoi: BuoiHoc; className: string; onDirty: (dirty: boolean) => void }) {
    const load = useCallback(() => layBangDiemDanh(buoi.id), [buoi.id])
    const result = useApiData<DongDiemDanh[]>(load)
    const [daLuu, setDaLuu] = useState<DongDiemDanh[]>()
    const [sua, setSua] = useState<Record<string, DongDiemDanh>>({})
    const { run, isBusy } = useBusy()
    const dangLuu = isBusy('attendance')
    const [loi, setLoi] = useState('')
    const [xungDot, setXungDot] = useState(false)
    const [thanhCong, setThanhCong] = useState(false)
    const [search, setSearch] = useState('')
    const [onlyOpen, setOnlyOpen] = useState(false)
    const rows = daLuu ?? result.data
    if (!rows) return <ApiState {...result} />

    async function luu() {
        if (!Object.keys(sua).length || xungDot) return
        await run('attendance', async () => {
        setLoi('')
        setThanhCong(false)
        try {
            const danhSach = Object.values(sua).map(({ hocVienId, trangThai, ghiChu, version }) => ({ hocVienId, trangThai, ghiChu, version }))
            setDaLuu(await capNhatDiemDanh({ buoiHocId: buoi.id, danhSach }))
            setSua({})
            onDirty(false)
            setThanhCong(true)
        } catch (e) {
            const error = e as Error & { status?: number }
            setXungDot(error.status === 409)
            setLoi(error.message)
        }
        })
    }

    const all = rows.map(r => sua[r.hocVienId] ?? r)
    const visible = all.filter(r => (!onlyOpen || !r.trangThai) && foldSearch(r.tenHocVien).includes(foldSearch(search.trim())))
    const incomplete = all.filter(r => !r.trangThai)
    const counts = [['Tổng', all.length], ...Object.entries(TRANG_THAI).map(([value, label]) =>
        [label, all.filter(r => r.trangThai === value).length]), ['Chưa điểm danh', incomplete.length]]
    const countChanged = Object.keys(sua).length
    const marked = all.length - incomplete.length

    function markPresent() {
        setSua(previous => ({ ...previous, ...Object.fromEntries(incomplete.map(r => [r.hocVienId, { ...r, trangThai: 'CO_MAT' }])) }))
        onDirty(true)
        setThanhCong(false)
    }

    return <Card title={`Điểm danh · ${className}`}
        subtitle={`${formatDate(buoi.ngayHoc)} · ${buoi.gioBatDau.slice(0, 5)}–${buoi.gioKetThuc.slice(0, 5)}`}
        actions={<button type="button" className="ax-btn"
            disabled={dangLuu || xungDot || !countChanged || Object.values(sua).some(r => !r.trangThai)}
            onClick={luu}>{dangLuu ? 'Đang lưu…' : 'Lưu điểm danh'}</button>}>
        {loi && <p className="form-error" role="alert">{loi}</p>}
        {xungDot && <button type="button" className="ax-btn ax-btn-outline" onClick={() => {
            setDaLuu(undefined)
            setSua({})
            onDirty(false)
            result.retry()
            setLoi('')
            setXungDot(false)
        }}>Bỏ bản nháp và tải lại bảng điểm danh</button>}
        {thanhCong && <div role="status"><Notice tone="success">Đã lưu kết quả điểm danh.</Notice></div>}
        {all.length === 0 ? <EmptyState icon={ClipboardCheck} title="Buổi học chưa có học viên ghi danh" /> : <>
            <div className="ax-attendance-progress">
                <label htmlFor="attendance-progress">{marked}/{all.length} học viên đã chọn trạng thái</label>
                <progress id="attendance-progress" max={all.length} value={marked} />
            </div>
            <div className="ax-attendance-summary">{counts.map(([label, count]) => <span key={label} className="ax-badge tone-neutral">{label} · {count}</span>)}</div>
            <div className="ax-toolbar" style={{ marginBottom: 12 }}>
                <input aria-label="Tìm học viên điểm danh" type="search" placeholder="Tìm học viên" value={search} onChange={e => setSearch(e.target.value)} />
                <div className="ax-attendance-actions">
                    <label><input type="checkbox" checked={onlyOpen} onChange={e => setOnlyOpen(e.target.checked)} /> Chưa điểm danh</label>
                    <button type="button" className="ax-btn ax-btn-outline" disabled={dangLuu || !incomplete.length} onClick={markPresent}>
                        <CheckCheck size={16} aria-hidden="true" /> Đánh dấu có mặt cho dòng trống
                    </button>
                </div>
            </div>
            {countChanged > 0 && <p className="ax-sub" role="status">{countChanged} thay đổi chưa lưu</p>}
            {visible.length === 0 ? <p className="ax-empty">Không có học viên phù hợp.</p> : <div className="ax-table-scroll">
                <table className="ax-table ax-attendance-table" aria-label="Danh sách điểm danh">
                    <thead><tr><th scope="col">Học viên</th><th scope="col">Trạng thái</th><th scope="col">Ghi chú</th></tr></thead>
                    <tbody>{visible.map(r => {
                        const update = (edit: Partial<DongDiemDanh>) => {
                            setThanhCong(false)
                            onDirty(true)
                            setSua(prev => ({ ...prev, [r.hocVienId]: { ...r, ...edit } }))
                        }
                        return <tr key={r.hocVienId}>
                            <td><strong>{r.tenHocVien}</strong></td>
                            <td><select className="ax-attendance-status" data-status={r.trangThai ?? ''}
                                aria-label={`Điểm danh ${r.tenHocVien}`} disabled={dangLuu} value={r.trangThai ?? ''}
                                onChange={e => update({ trangThai: e.target.value })}>
                                <option value="" disabled>Chưa điểm danh</option>
                                {Object.entries(TRANG_THAI).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select></td>
                            <td><input aria-label={`Ghi chú ${r.tenHocVien}`} disabled={dangLuu} placeholder="Ghi chú"
                                value={r.ghiChu ?? ''} onChange={e => update({ ghiChu: e.target.value })} /></td>
                        </tr>
                    })}</tbody>
                </table>
            </div>}
        </>}
    </Card>
}
