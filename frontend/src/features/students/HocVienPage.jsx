import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, FileSpreadsheet, Plus, Search, Upload } from 'lucide-react'
import { importExcelHocVien, kiemTraNhapHocVien, layDanhSachLop, layGioiHanNhapHocVien, layTrangHocVien, previewExcelHocVien } from '../../api/giaiDoan2Api'
import { useApiData } from '../../hooks/useApiData'
import { formatDate } from '../../lib/format'
import PageHeader from '../../components/layout/PageHeader'
import SearchSelect from '../../components/ui/SearchSelect'
import ApiState from '../../components/ui/ApiState'
import Card from '../../components/ui/Card'
import DataTable from '../../components/ui/DataTable'
import HocVienDialog from './HocVienDialog'

const COLUMNS = [
    { key: 'dob', header: 'Ngày sinh', sort: row => row.ngaySinh || '', cell: row => row.ngaySinh ? formatDate(row.ngaySinh) : '—' },
    { key: 'parent', header: 'Phụ huynh', sort: row => row.tenPhuHuynh || '', cell: row => row.tenPhuHuynh || '—' },
    { key: 'phone', header: 'Số điện thoại', cell: row => row.sdtZalo || '—' },
    { key: 'email', header: 'Email', cell: row => row.email || '—' },
    { key: 'status', header: 'Trạng thái', cell: row => <span className={`ax-badge ${row.luuTru ? '' : 'tone-success'}`}>
        {row.luuTru ? 'Đã lưu trữ' : 'Hoạt động'}</span> },
]
const PREVIEW_COLUMNS = [
    { key: 'line', header: 'Dòng', cell: row => row.rowNumber },
    { key: 'student', header: 'Học viên', cell: row => row.hoTenHocVien },
    { key: 'parent', header: 'Phụ huynh', cell: row => row.hoTenPhuHuynh },
    { key: 'phone', header: 'Số điện thoại', cell: row => row.sdtZalo || '—' },
    { key: 'email', header: 'Email', cell: row => row.email || '—' },
    { key: 'date', header: 'Ngày sinh', cell: row => row.hopLe && row.ngaySinh ? formatDate(row.ngaySinh) : row.ngaySinh || '—' },
    { key: 'status', header: 'Kết quả', cell: row => row.hopLe ? <span className="ax-badge tone-success">Hợp lệ</span> : <span className="ax-badge tone-danger">{row.loi}</span> },
]
const PAGE_SIZE = 10

export default function HocVienPage() {
    const [params, setParams] = useSearchParams()
    const [search, setSearch] = useState('')
    const [result, setResult] = useState('')
    const [student, setStudent] = useState(null)
    const [filters, setFilters] = useState({ page: 0, q: '', sort: 'name', dir: 'asc' })
    useEffect(() => {
        const q = search.trim()
        const timer = setTimeout(() => setFilters(current => current.q === q ? current : { ...current, q, page: 0 }), 250)
        return () => clearTimeout(timer)
    }, [search])
    const loadPage = useCallback(() => layTrangHocVien({ ...filters, size: PAGE_SIZE }), [filters])
    const listing = useApiData(loadPage)
    const classes = useApiData(layDanhSachLop)
    const columns = [{ key: 'name', header: 'Học viên', sort: row => row.hoTen, cell: row =>
        <button className="student-profile-link" type="button" aria-label={`Xem hồ sơ ${row.hoTen}`}
            onClick={() => { setResult(''); setStudent({ id: row.id }) }}>{row.hoTen}</button> }, ...COLUMNS]
    const showImport = params.has('nhap')
    useEffect(() => {
        if (!listing.data) return
        const last = Math.max(0, Math.ceil(listing.data.total / PAGE_SIZE) - 1)
        if (listing.data.page > last) setFilters(current => ({ ...current, page: last }))
    }, [listing.data])
    return (
        <div className="ax-module">
            <PageHeader crumbs={[{ label: 'Tổng quan', to: '/app' }, { label: 'Học viên' }]}
                title="Quản lý học viên" description="Danh sách học viên và thông tin liên hệ phụ huynh."
                actions={<div className="btn-group">
                    <button className="ax-btn ax-btn-outline" type="button" aria-expanded={showImport} onClick={() => setParams(showImport ? {} : { nhap: '1' })}>
                        <Upload size={16} aria-hidden="true" /> {showImport ? 'Đóng nhập Excel' : 'Nhập Excel'}
                    </button>
                    <button className="ax-btn" type="button" onClick={() => { setResult(''); setStudent({}) }}>
                        <Plus size={16} aria-hidden="true" /> Thêm học viên
                    </button>
                </div>} />
            {result && <p className="notice" role="status">{result}</p>}
            {student && <HocVienDialog id={student.id} onClose={() => setStudent(null)} onChanged={message => {
                setResult(message)
                listing.retry()
            }} />}
            {showImport && <ExcelImport onImported={message => {
                setResult(message)
                setParams({})
                listing.retry()
            }} />}
            <Card title="Danh sách học viên" subtitle={listing.data ? `${listing.data.total} học viên` : undefined}
                actions={<div className="student-filters"><label className="ax-search-field">
                    <Search size={16} aria-hidden="true" />
                    <input type="search" aria-label="Tìm học viên" placeholder="Tên, SĐT hoặc email" value={search}
                        maxLength={200} onChange={event => setSearch(event.target.value)} />
                </label>
                    <select aria-label="Trạng thái học viên" value={String(filters.luuTru ?? '')} onChange={event => {
                        const value = event.target.value
                        setFilters(current => ({ ...current, page: 0, luuTru: value === '' ? undefined : value === 'true' }))
                    }}>
                        <option value="">Mọi trạng thái</option>
                        <option value="false">Hoạt động</option>
                        <option value="true">Đã lưu trữ</option>
                    </select>
                    <SearchSelect label="Lớp từng ghi danh" value={filters.lopId || ''} placeholder="Mọi lớp" clearable
                        loading={!classes.data && !classes.error} options={(classes.data ?? []).map(lop => ({
                            value: lop.id, label: lop.tenLop, detail: lop.tenGiaoVien,
                        }))} onChange={lopId => setFilters(current => ({ ...current, page: 0, lopId }))} />
                    {classes.error && <button type="button" className="ax-btn ax-btn-outline" onClick={classes.retry}>Thử tải lại lớp</button>}
                </div>}>
                {listing.data ? <DataTable label="Danh sách học viên" columns={columns} rows={listing.data.rows}
                    rowKey={row => row.id} pageSize={PAGE_SIZE}
                    server={{
                        page: listing.data.page, total: listing.data.total, sortKey: filters.sort, dir: filters.dir,
                        onPage: page => setFilters(current => ({ ...current, page })),
                        onSort: sort => setFilters(current => ({
                            ...current, sort, page: 0, dir: current.sort === sort && current.dir === 'asc' ? 'desc' : 'asc',
                        })),
                    }}
                    empty={filters.q || filters.luuTru !== undefined || filters.lopId ? 'Không tìm thấy học viên phù hợp.'
                        : 'Chưa có học viên. Bạn có thể thêm hồ sơ hoặc nhập Excel.'} />
                    : <ApiState {...listing} />}
            </Card>
        </div>
    )
}

function ExcelImport({ onImported }) {
    const [file, setFile] = useState(null)
    const [preview, setPreview] = useState(null)
    const [error, setError] = useState('')
    const [status, setStatus] = useState('')
    const [pending, setPending] = useState('')
    const [dragging, setDragging] = useState(false)
    const [onlyIssues, setOnlyIssues] = useState(false)
    const field = useRef(null)
    const panelTitle = useId()
    const limits = useApiData(layGioiHanNhapHocVien)
    const maxRows = limits.data?.maxDataRows

    function choose(candidate) {
        if (pending) return
        setError('')
        setStatus('')
        setPreview(null)
        setOnlyIssues(false)
        if (!candidate || !/\.xlsx$/i.test(candidate.name) || candidate.size === 0 || candidate.size > 2 * 1024 * 1024) {
            setFile(null)
            if (field.current) field.current.value = ''
            setError('Chọn một tệp .xlsx có dữ liệu, dung lượng tối đa 2 MB.')
            return
        }
        setFile(candidate)
    }

    async function submit(commit) {
        if (!file || pending || !maxRows) return
        setError('')
        setPending(commit ? 'import' : 'preview')
        try {
            if (commit) {
                const result = await importExcelHocVien(file)
                onImported(result.thongBao)
            } else {
                setPreview(await previewExcelHocVien(file))
            }
        } catch (error) {
            if (commit && (!error.status || error.status === 408 || error.status >= 500 ||
                (error.status >= 200 && error.status < 300))) {
                setStatus('Chưa xác định kết quả nhập. Hãy kiểm tra biên nhận của chính tệp này trước khi gửi lại.')
            } else {
                setError(error.message)
            }
        } finally {
            setPending('')
        }
    }

    async function checkReceipt() {
        if (!file || pending) return
        setError('')
        setPending('receipt')
        try {
            const result = await kiemTraNhapHocVien(file)
            if (result.status === 'COMMITTED' && result.receipt?.sha256) {
                onImported('Đã xác nhận nhập tệp Excel qua biên nhận.')
            } else {
                setStatus('Chưa tìm thấy biên nhận. Giao dịch có thể vẫn đang xử lý. Kiểm tra lại hoặc gửi lại chính tệp gốc.')
            }
        } catch {
            setError('Chưa kiểm tra được biên nhận. Vui lòng thử kiểm tra lại.')
        } finally {
            setPending('')
        }
    }

    return (
        <section className="card" aria-labelledby={panelTitle}>
            <div className="sub-header">
                <h2 id={panelTitle}>Nhập danh sách từ Excel</h2>
                <Link to="/mau-hoc-vien.xlsx" download reloadDocument className="ax-btn ax-btn-outline"><Download size={15} aria-hidden="true" /> Tải tệp mẫu</Link>
            </div>
            <label className={`ax-upload${dragging ? ' is-dragging' : ''}`}
                onDragOver={event => { event.preventDefault(); if (!pending) setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={event => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files[0]) }}>
                <FileSpreadsheet size={20} aria-hidden="true" />
                <strong>Chọn tệp hoặc kéo thả vào đây</strong>
                <span className="muted">
                    {maxRows ? `Excel .xlsx · tối đa 2 MB và ${maxRows.toLocaleString('vi-VN')} dòng dữ liệu (không tính tiêu đề). Nhập từng lô theo thứ tự.`
                        : limits.loading ? 'Đang xác nhận giới hạn nhập Excel.' : 'Chưa xác nhận được giới hạn nhập Excel.'}
                </span>
                <input ref={field} aria-label="Chọn tệp Excel" type="file" accept=".xlsx" disabled={!!pending}
                    onChange={event => choose(event.target.files[0])} />
                {file && <span>{file.name}</span>}
            </label>
            {limits.error && <ApiState {...limits} />}
            {error && <p className="form-error" role="alert">{error}</p>}
            {status && <p className="notice" role="status">{status}</p>}
            <div className="btn-group" style={{ marginTop: 12 }}>
                <button type="button" className="ax-btn ax-btn-outline" disabled={!file || !!pending || !maxRows} onClick={() => submit(false)}>
                    {pending === 'preview' ? 'Đang kiểm tra…' : 'Kiểm tra và xem trước'}
                </button>
                {file && <button type="button" className="ax-btn ax-btn-outline" disabled={!!pending} onClick={checkReceipt}>
                    {pending === 'receipt' ? 'Đang kiểm tra biên nhận…' : 'Kiểm tra biên nhận'}
                </button>}
                {preview && <button className="ax-btn" type="button" disabled={!preview.soDongHopLe || !!pending} onClick={() => submit(true)}>
                    {pending === 'import' ? 'Đang nhập…' : `Nhập ${preview.soDongHopLe} dòng hợp lệ`}
                </button>}
            </div>
            {preview && <div className="preview-box">
                <div className="sub-header">
                    <p role="status">{preview.tongSoDong} dòng · {preview.soDongHopLe} hợp lệ · {preview.soDongLoi} lỗi</p>
                    <label><input type="checkbox" checked={onlyIssues} onChange={event => setOnlyIssues(event.target.checked)} /> Chỉ hiện dòng lỗi</label>
                </div>
                <DataTable key={String(onlyIssues)} label="Xem trước dữ liệu Excel" columns={PREVIEW_COLUMNS}
                    rows={preview.chiTiet.filter(row => !onlyIssues || !row.hopLe)} rowKey={row => row.rowNumber} pageSize={8}
                    empty={onlyIssues ? 'Không có dòng lỗi.' : 'Tệp chưa có dữ liệu học viên.'} />
            </div>}
        </section>
    )
}

