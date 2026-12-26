import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { GraduationCap, Plus } from 'lucide-react'
import {
    capNhatLop, chuyenLopGhiDanh, doiTrangThaiGhiDanh, ghiDanhHocVien, huyGhiDanh,
    layDanhSachGhiDanh, layDanhSachHocVienKhaDung, layDanhSachLop,
    taoLop, xoaLop,
} from '../../api/giaiDoan2Api'
import { useApiData } from '../../hooks/useApiData'
import { useBusy } from '../../hooks/useBusy'
import { layGiaoVien } from '../../api/taiKhoanApi'
import { foldSearch, formatVND, todayISO } from '../../lib/format'
import PageHeader from '../../components/layout/PageHeader'
import ApiState from '../../components/ui/ApiState'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import SearchSelect from '../../components/ui/SearchSelect'
import ChoiceChips from '../../components/ui/ChoiceChips'
import WorkDialog from '../../components/ui/WorkDialog'

const ENROLLMENT_STATUS = { DANG_HOC: 'Đang học', TAM_NGHI: 'Bảo lưu', DA_NGHI: 'Đã nghỉ', HOAN_THANH: 'Hoàn thành' }

export default function LopHocPage() {
    const classes = useApiData(layDanhSachLop, true)
    const [params, setParams] = useSearchParams()
    const selected = classes.data?.find(row => row.id === params.get('lop'))
    const tab = params.get('tab') === 'ghi-danh' ? 'ghi-danh' : 'lop'
    const [editor, setEditor] = useState(null)
    const [confirm, setConfirm] = useState(null)
    const [feedback, setFeedback] = useState(null)
    const [search, setSearch] = useState('')
    const { run, isBusy } = useBusy()

    function select(nextTab, id) {
        setParams({ ...(nextTab === 'ghi-danh' ? { tab: nextTab } : {}), ...(id ? { lop: id } : {}) })
    }

    async function remove(row) {
        setConfirm(null)
        await run('remove', async () => {
            try {
                await xoaLop(row.id)
                if (selected?.id === row.id) select('lop')
                setFeedback({ text: 'Đã xóa lớp học.' })
                classes.retry()
            } catch (error) {
                setFeedback({ error: true, text: error.message })
            }
        })
    }

    const columns = [
        { key: 'class', header: 'Tên lớp', sort: row => row.tenLop, cell: row => <><strong>{row.tenLop}</strong>{row.tenGiaoVien &&
            <Link className="ax-cell-secondary" to={`/app/tai-khoan?tai-khoan=${row.giaoVienId}`}>{row.tenGiaoVien}</Link>}</> },
        { key: 'fee', header: 'Học phí/buổi', sort: row => Number(row.hocPhiMoiBuoi), cell: row => formatVND(row.hocPhiMoiBuoi) },
        { key: 'students', header: 'Học viên', sort: row => row.soHocVien, cell: row => row.soHocVien },
        { key: 'sessions', header: 'Buổi học', sort: row => row.soBuoiHoc, cell: row => row.soBuoiHoc },
        { key: 'status', header: 'Trạng thái', cell: row => row.trangThai === 'DANG_MO' ? <span className="ax-badge tone-success">Đang mở</span> : row.trangThai === 'KET_THUC' ? 'Kết thúc' : row.trangThai || '—' },
        { key: 'actions', header: 'Thao tác', cell: row => <div className="btn-group">
            <Link className="ax-btn ax-btn-outline" to={`/app/lich-hoc?lop=${row.id}`}>Lịch học</Link>
            <button className="ax-btn ax-btn-outline" onClick={() => select('ghi-danh', row.id)}>Ghi danh</button>
            <button className="ax-btn ax-btn-outline" onClick={() => setEditor(row)}>Sửa</button>
            <button className="btn-sm btn-danger" disabled={isBusy('remove')} onClick={() => setConfirm(row)}>Xóa</button>
        </div> },
    ]
    const rows = classes.data?.filter(row => foldSearch(row.tenLop).includes(foldSearch(search.trim())))

    return <div className="ax-module">
        <PageHeader crumbs={[{ label: 'Tổng quan', to: '/app' }, { label: 'Lớp học' }]} title="Lớp học & ghi danh"
            description="Quản lý danh sách lớp, lập lịch buổi học và ghi danh học viên."
            actions={<button className="ax-btn" onClick={() => setEditor({ tenLop: '', hocPhiMoiBuoi: '' })}>
                <Plus size={16} aria-hidden="true" /> Tạo lớp
            </button>} />
        <div className="tabs-nav" role="group" aria-label="Chế độ quản lý lớp">
            <button className={`tab-btn ${tab === 'lop' ? 'active' : ''}`} aria-pressed={tab === 'lop'} onClick={() => select('lop', selected?.id)}>Danh sách lớp</button>
            <button className={`tab-btn ${tab === 'ghi-danh' ? 'active' : ''}`} aria-pressed={tab === 'ghi-danh'} onClick={() => select('ghi-danh', selected?.id)}>Ghi danh</button>
        </div>
        {feedback && <Feedback feedback={feedback} />}
        {editor && <ClassForm key={editor.id ?? 'new'} row={editor} onCancel={() => setEditor(null)} onSaved={() => {
            setEditor(null)
            setFeedback({ text: 'Đã lưu thông tin lớp.' })
            classes.retry()
        }} />}
        {!classes.data ? <ApiState {...classes} /> : tab === 'lop' ? <>
            <Card title="Danh sách lớp" subtitle={`${classes.data.length} lớp`}
                actions={<input type="search" aria-label="Tìm lớp" placeholder="Tìm theo tên lớp" value={search} onChange={event => setSearch(event.target.value)} />}>
                <DataTable key={search} label="Danh sách lớp" columns={columns} rows={rows} rowKey={row => row.id} pageSize={8}
                    empty={search ? 'Không tìm thấy lớp phù hợp.' : 'Chưa có lớp học. Hãy tạo lớp đầu tiên.'} />
            </Card>
            {selected && <div className="ax-toolbar">
                <Link to={`/app/lich-hoc?lop=${selected.id}`}>Xem lịch của {selected.tenLop}</Link>
                {selected.trangThai !== 'KET_THUC' && <Link className="ax-btn ax-btn-outline"
                    to={`/app/lich-hoc?lop=${selected.id}&quy-tac=moi`}>Thiết lập lịch cố định</Link>}
            </div>}
        </> : <Card title="Ghi danh học viên" actions={
            <SearchSelect label="Lớp ghi danh" placeholder="Chọn lớp" value={selected?.id ?? ''}
                onChange={id => select('ghi-danh', id)} clearable options={classes.data.map(row => ({
                    value: row.id, label: row.tenLop, detail: row.tenGiaoVien,
                }))} />
        }>
            {selected ? <Enrollment key={selected.id} row={selected} classes={classes.data ?? []} onSaved={classes.retry} />
                : <EmptyState title="Chọn lớp để quản lý ghi danh" icon={GraduationCap} />}
        </Card>}
        {confirm && <ConfirmDialog title="Xóa lớp học?" description={`Chỉ có thể xóa lớp ${confirm.tenLop} khi chưa có lịch học hoặc ghi danh.`} destructive
            onCancel={() => setConfirm(null)} onConfirm={() => remove(confirm)} />}
    </div>
}

function Feedback({ feedback }) {
    return <p className={feedback.error ? 'form-error' : 'notice'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>
}

function ClassForm({ row, onCancel, onSaved }) {
    const [name, setName] = useState(row.tenLop)
    const [fee, setFee] = useState(row.hocPhiMoiBuoi)
    const [status, setStatus] = useState(row.trangThai || 'DANG_MO')
    const [teacher, setTeacher] = useState(row.giaoVienId ?? '')
    const teachers = useApiData(layGiaoVien)
    const [error, setError] = useState('')
    const { run, isBusy } = useBusy()
    function submit(event) {
        event.preventDefault()
        run('save', async () => {
            setError('')
            const data = { tenLop: name.trim(), hocPhiMoiBuoi: Number(fee), giaoVienId: teacher || null }
            try {
                if (row.id) await capNhatLop(row.id, { ...data, trangThai: status })
                else await taoLop(data)
                onSaved()
            } catch (error) {
                setError(error.message)
            }
        })
    }
    return <Card title={row.id ? 'Sửa lớp' : 'Tạo lớp học'}>
        <form onSubmit={submit}>
            <div className="grid-2">
                <label className="field">Tên lớp<input autoFocus value={name} onChange={event => setName(event.target.value)} required /></label>
                <label className="field">Học phí mỗi buổi (VNĐ)<input type="number" step="0.01" min="0" value={fee} onChange={event => setFee(event.target.value)} required /></label>
                <div>
                    <SearchSelect label="Giáo viên phụ trách" value={teacher} onChange={setTeacher} clearable
                        disabled={!teachers.data || isBusy('save')} loading={teachers.loading} placeholder="Chưa phân công"
                        options={[
                            ...(row.giaoVienId && !teachers.data?.some(item => item.id === row.giaoVienId)
                                ? [{value:row.giaoVienId,label:row.tenGiaoVien ?? 'Giáo viên hiện tại'}] : []),
                            ...(teachers.data ?? []).map(item => ({value:item.id,label:item.ten,detail:item.email})),
                        ]} />
                    {teachers.error && <p className="ax-sub">Chưa tải được giáo viên. <button type="button" className="ax-btn ax-btn-outline" onClick={teachers.retry}>Thử lại</button></p>}
                    {row.id && !row.giaoVienId && row.trangThai === 'DANG_MO' && <Link className="ax-sub" to={`/app/tai-khoan?cap=TEACHER&lop=${row.id}`}>Cấp tài khoản giáo viên cho lớp này</Link>}
                </div>
                {row.id && <label className="field">Trạng thái<select value={status} onChange={event => setStatus(event.target.value)}>
                    <option value="DANG_MO">Đang mở</option>
                    <option value="KET_THUC">Kết thúc</option>
                </select></label>}
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="btn-group">
                <button type="submit" className="ax-btn" disabled={isBusy('save') || !name.trim()}>{isBusy('save') ? 'Đang lưu…' : 'Lưu lớp học'}</button>
                <button type="button" className="ax-btn ax-btn-outline" disabled={isBusy('save')} onClick={onCancel}>Hủy</button>
            </div>
        </form>
    </Card>
}

function Enrollment({ row, classes, onSaved }) {
    const [effective, setEffective] = useState(todayISO)
    const [transfer, setTransfer] = useState(null)
    const [destination, setDestination] = useState('')
    const current = useApiData(useCallback(() => layDanhSachGhiDanh(row.id), [row.id]))
    const available = useApiData(layDanhSachHocVienKhaDung)
    const [selected, setSelected] = useState([])
    const [query, setQuery] = useState('')
    const [feedback, setFeedback] = useState(null)
    const [confirm, setConfirm] = useState(null)
    const { run, isBusy } = useBusy()
    const matching = (available.data ?? []).filter(hv => foldSearch(hv.hoTen).includes(foldSearch(query.trim())))
    const selectedChoices = (available.data ?? []).filter(hv => selected.includes(hv.id))
        .map(hv => ({ value: hv.id, label: hv.hoTen }))
    async function change(action, text) {
        setConfirm(null)
        setTransfer(null)
        await run('enrollment', async () => {
            setFeedback(null)
            try {
                await action()
                setSelected([])
                setFeedback({ text })
                current.retry()
                available.retry()
                onSaved()
            } catch (error) {
                setFeedback({ error: true, text: error.message })
            }
        })
    }
    const columns = [
        { key: 'name', header: 'Học viên', cell: r => <strong>{r.tenHocVien}</strong> },
        { key: 'parent', header: 'Phụ huynh', cell: r => r.tenPhuHuynh || '—' },
        { key: 'state', header: 'Trạng thái', cell: r => <span className={`ax-badge tone-${r.trangThai === 'DANG_HOC' ? 'success' : 'neutral'}`}>{ENROLLMENT_STATUS[r.trangThai] ?? r.trangThai}</span> },
        { key: 'actions', header: 'Thao tác', cell: r => <div className="btn-group">
            {r.trangThai === 'DANG_HOC' && <>
                <button className="ax-btn ax-btn-outline" disabled={isBusy('enrollment') || !effective}
                    onClick={() => change(() => doiTrangThaiGhiDanh(r.id, 'TAM_NGHI', effective), 'Đã ghi nhận bảo lưu.')}>Bảo lưu</button>
                <button className="ax-btn ax-btn-outline" disabled={isBusy('enrollment') || !effective}
                    onClick={() => change(() => doiTrangThaiGhiDanh(r.id, 'DA_NGHI', effective), 'Đã ghi nhận nghỉ học.')}>Nghỉ học</button>
            </>}
            {r.trangThai === 'TAM_NGHI' && <button className="ax-btn ax-btn-outline" disabled={isBusy('enrollment') || !effective}
                onClick={() => change(() => doiTrangThaiGhiDanh(r.id, 'DANG_HOC', effective), 'Đã tiếp tục ghi danh.')}>Học lại</button>}
            {['DANG_HOC','TAM_NGHI'].includes(r.trangThai) && <button className="ax-btn ax-btn-outline"
                onClick={() => {setDestination(''); setTransfer(r)}}>Chuyển lớp</button>}
            <button className="btn-sm btn-danger" disabled={isBusy('enrollment')} onClick={() => setConfirm(r)}>Hủy ghi danh</button>
        </div> },
    ]
    return <>
        {feedback && <Feedback feedback={feedback} />}
        <label className="field ax-select-limited">Ngày hiệu lực ghi danh, bảo lưu hoặc chuyển lớp
            <input type="date" value={effective} onChange={event => setEffective(event.target.value)} /></label>
        <div className="form-box">
            <h3>Học viên có thể ghi danh</h3>
            {!available.data ? <ApiState {...available} /> : !available.data.length ? <p>Chưa có học viên khả dụng.</p> : <>
                <input aria-label="Tìm học viên để ghi danh" type="search" placeholder="Tìm học viên" value={query} onChange={e => setQuery(e.target.value)} />
                <ChoiceChips options={selectedChoices} disabled={isBusy('enrollment')} onRemove={id => setSelected(current => current.filter(value => value !== id))} />
                {matching.length > 40 && <p className="ax-sub">Đang hiển thị 40 trong {matching.length} kết quả. Nhập thêm tên để thu hẹp.</p>}
                {!matching.length && <p className="ax-sub" role="status">Không tìm thấy học viên phù hợp.</p>}
                <div className="ax-enrollment-list">
                    {matching.slice(0, 40).map(hv => <label key={hv.id}><input type="checkbox" disabled={isBusy('enrollment')}
                        checked={selected.includes(hv.id)}
                        onChange={event => setSelected(current => event.target.checked ? [...current, hv.id] : current.filter(id => id !== hv.id))} />
                        <span>{hv.hoTen}{hv.sdtZalo ? ` · ${hv.sdtZalo}` : ''}</span>
                    </label>)}
                </div>
                <button className="ax-btn" disabled={!selected.length || !effective || isBusy('enrollment')} onClick={() =>
                    change(() => ghiDanhHocVien({ lopId: row.id, hocVienIds: selected, ngayBatDau: effective }), 'Đã ghi danh học viên.')}>
                    {isBusy('enrollment') ? 'Đang cập nhật…' : `Ghi danh (${selected.length})`}
                </button>
            </>}
        </div>
        {current.data ? <DataTable label={`Danh sách ghi danh · ${row.tenLop}`} columns={columns} rows={current.data} rowKey={r => r.id} pageSize={10}
            empty="Lớp chưa có học viên ghi danh." /> : <ApiState {...current} />}
        {confirm && <ConfirmDialog title="Hủy ghi danh?" destructive
            description={`${confirm.tenHocVien}. Ghi danh có hóa đơn hoặc điểm danh sẽ chuyển sang trạng thái đã nghỉ.`}
            onCancel={() => setConfirm(null)} onConfirm={() => change(() => huyGhiDanh(confirm.id), 'Đã cập nhật ghi danh.')} />}
        {transfer && <WorkDialog title="Chuyển lớp" onClose={() => setTransfer(null)}>
            <form className="ax-flow-form" onSubmit={event => {
                event.preventDefault()
                change(() => chuyenLopGhiDanh(transfer.id,destination,effective), 'Đã chuyển lớp và lưu ngày hiệu lực.')
            }}>
                <strong>{transfer.tenHocVien}</strong>
                <SearchSelect label="Lớp mới" options={classes.filter(lop => lop.id !== row.id && lop.trangThai === 'DANG_MO')
                    .map(lop => ({ value: lop.id, label: lop.tenLop }))} value={destination} onChange={setDestination} />
                <label className="field">Ngày chuyển lớp<input type="date" value={effective} max={todayISO()}
                    onChange={event => setEffective(event.target.value)} required /></label>
                <button type="submit" className="ax-btn" disabled={!destination || !effective || isBusy('enrollment')}>Xác nhận chuyển lớp</button>
            </form>
        </WorkDialog>}
    </>
}

