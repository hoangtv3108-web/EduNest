import { useCallback, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarClock, CircleAlert, ClipboardList } from 'lucide-react'
import * as remote from '../../api/lichSignature'
import type { Occurrence, Pattern, Preview, Rule, Session, Slot } from '../../api/lichSignature'
import ApiState from '../../components/ui/ApiState'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/layout/PageHeader'
import SearchSelect from '../../components/ui/SearchSelect'
import StatusBadge from '../../components/ui/StatusBadge'
import WorkDialog from '../../components/ui/WorkDialog'
import { useApiData } from '../../hooks/useApiData'
import { addDays, formatDate, todayISO } from '../../lib/format'

type ClassChoice = { value: string; label: string; detail?: string }
const weekdays = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật']
const shortTime = (value: string) => value.slice(0, 5)
const hours = (row: Session) => shortTime(row.gioBatDau) + ' – ' + shortTime(row.gioKetThuc)
const messages: Record<Occurrence['trangThai'], string> = {
    READY: 'Hợp lệ', CLASS: 'Trùng lịch lớp', TEACHER: 'Trùng lịch giáo viên',
    PAST: 'Khung giờ đã qua', PRESERVED: 'Giữ nguyên buổi hiện có',
}
const backLabel = <><ArrowLeft size={16} /> Về lịch học</>
const selectionId = () => crypto.randomUUID()

function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : 'Không thể xử lý yêu cầu.'
}

function previewFrom(error: unknown): Preview | undefined {
    if (error && typeof error === 'object' && 'data' in error) {
        return (error.data as { preview?: Preview } | null)?.preview
    }
}

export function SessionBadge({ row }: { row: Session }) {
    if (row.trangThai === 'CANCELLED') {
        return <StatusBadge tone={row.buoiBuId ? 'neutral' : 'warning'}>
            {row.buoiBuId ? 'Đã hủy · Có lịch bù' : row.buoiGocId ? 'Đã hủy buổi bù' : 'Chờ xếp học bù'}
        </StatusBadge>
    }
    if (row.daDiemDanh) return <StatusBadge tone="success">{row.buoiGocId ? 'Học bù · Đã điểm danh' : 'Đã điểm danh'}</StatusBadge>
    return <StatusBadge tone={row.buoiGocId ? 'info' : 'neutral'}>
        {row.buoiGocId ? 'Học bù' : row.ngayHoc >= todayISO() ? 'Có lịch' : 'Chưa điểm danh'}
    </StatusBadge>
}

export function RuleWorkflow({ ruleId, classes, classId, day, suggested, onBack, onSaved }: {
    ruleId?: string; classes: ClassChoice[]; classId: string; day: string
    suggested: { start: string; end: string }; onBack: () => void; onSaved: (notice: string, day: string) => void
}) {
    const load = useCallback(() => ruleId ? remote.getRule(ruleId) : Promise.resolve(null), [ruleId])
    const result = useApiData(load)
    if (ruleId && !result.data) return <><button className="ax-btn ax-btn-outline" onClick={onBack}>{backLabel}</button>
        <ApiState {...result} /></>
    return <RuleEditor key={ruleId ?? 'new'} rule={result.data} classes={classes}
        classId={classId} day={day} suggested={suggested} onBack={onBack} onSaved={onSaved} />
}

function RuleEditor({ rule, classes, classId, day, suggested, onBack, onSaved }: {
    rule?: Rule | null; classes: ClassChoice[]; classId: string; day: string
    suggested: { start: string; end: string }; onBack: () => void; onSaved: (notice: string, day: string) => void
}) {
    const today = todayISO()
    const initial = rule ? addDays(today, 1) : day < today ? today : day
    const [lopId, setClass] = useState(rule?.lopId ?? classId)
    const [tuNgay, setFrom] = useState(initial)
    const [denNgay, setTo] = useState(rule && rule.denNgay >= initial ? rule.denNgay : addDays(initial, 28))
    const [slots, setSlots] = useState<Slot[]>(() => rule?.lichTuan ?? [
        { thu: ((new Date(initial + 'T00:00:00Z').getUTCDay() + 6) % 7) + 1, batDau: suggested.start, ketThuc: suggested.end },
    ])
    const [requestId, setRequestId] = useState(selectionId)
    const [preview, setPreview] = useState<Preview>()
    const [skip, setSkip] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const ready = preview?.buoi.filter(item => item.trangThai === 'READY').length ?? 0
    const excluded = (preview?.buoi.length ?? 0) - ready
    const invalid = !lopId || !tuNgay || !denNgay || denNgay < tuNgay || !slots.length
        || slots.some(s => !s.batDau || !s.ketThuc || shortTime(s.batDau) >= shortTime(s.ketThuc))
    function clearPreview() {
        setPreview(undefined)
        setSkip(false)
        setError('')
        setRequestId(selectionId())
    }
    function toggle(thu: number) {
        clearPreview()
        setSlots(prev => prev.some(s => s.thu === thu) ? prev.filter(s => s.thu !== thu)
            : [...prev, { thu, batDau: suggested.start, ketThuc: suggested.end }].sort((a, b) => a.thu - b.thu))
    }
    async function submit(event: FormEvent, commit: boolean) {
        event.preventDefault()
        if (invalid || busy) return
        const pattern: Pattern = { lopId, tuNgay, denNgay, lichTuan: slots }
        setBusy(true)
        setError('')
        try {
            if (!commit) {
                setPreview(await remote.previewPattern(pattern, rule?.id))
                setSkip(false)
            } else if (preview) {
                const saved = await remote.savePattern({
                    requestId, phien: rule?.phien ?? null, lich: pattern, xemTruoc: preview, boQua: skip,
                }, rule?.id)
                onSaved(`Đã tạo ${saved.daTao} buổi. ${saved.boQua} buổi không tạo, ${saved.daThay} buổi được thay thế.`, tuNgay)
            }
        } catch (failure) {
            const fresh = previewFrom(failure)
            if (fresh) {
                setPreview(fresh)
                setSkip(false)
                setRequestId(selectionId())
            }
            setError(errorMessage(failure))
        } finally { setBusy(false) }
    }
    return <>
        <PageHeader crumbs={[{ label: 'Lịch học', to: '/app/lich-hoc' }, { label: 'Lịch cố định' }]}
            title={rule ? 'Sửa lịch học cố định' : 'Thiết lập lịch học cố định'}
            actions={<button className="ax-btn ax-btn-outline" onClick={onBack} disabled={busy}>{backLabel}</button>} />
        <div className="signature-rule-grid">
            <section className="ax-card signature-panel">
                <h2>Quy tắc lặp lại theo tuần</h2>
                <form className="ax-flow-form" onSubmit={event => void submit(event, false)}>
                    <SearchSelect label="Lớp học áp dụng" options={classes} value={lopId}
                        disabled={busy || !!rule} onChange={value => { setClass(value); clearPreview() }} />
                    {classes.find(row => row.value === lopId)?.detail && <small className="ax-sub">{classes.find(row => row.value === lopId)?.detail}</small>}
                    <fieldset className="signature-fieldset" disabled={busy}>
                        <legend>Các ngày học trong tuần</legend>
                        <div className="ax-day-chips">{weekdays.map((label, index) =>
                            <button key={index} type="button" className="ax-btn ax-btn-outline" aria-label={label}
                                aria-pressed={slots.some(s => s.thu === index + 1)} onClick={() => toggle(index + 1)}>
                                {index === 6 ? 'CN' : `Thứ ${index + 2}`}
                            </button>)}</div>
                        {slots.map(s => <div key={s.thu} className="signature-slot">
                            <strong>{weekdays[s.thu - 1]}</strong>
                            <label className="field">Bắt đầu<input type="time" required value={shortTime(s.batDau)}
                                onChange={event => {
                                    const value = event.target.value
                                    setSlots(list => list.map(item => item.thu === s.thu ? { ...item, batDau: value } : item))
                                    clearPreview()
                                }} /></label>
                            <label className="field">Kết thúc<input type="time" required value={shortTime(s.ketThuc)}
                                onChange={event => {
                                    const value = event.target.value
                                    setSlots(list => list.map(item => item.thu === s.thu ? { ...item, ketThuc: value } : item))
                                    clearPreview()
                                }} /></label>
                        </div>)}
                    </fieldset>
                    <div className="ax-form-grid">
                        <label className="field">{rule ? 'Ngày hiệu lực' : 'Ngày bắt đầu'}<input type="date" required min={today}
                            value={tuNgay} onChange={e => { setFrom(e.target.value); clearPreview() }} disabled={busy} /></label>
                        <label className="field">Ngày kết thúc<input type="date" required min={tuNgay}
                            value={denNgay} onChange={e => { setTo(e.target.value); clearPreview() }} disabled={busy} /></label>
                    </div>
                    <small className="ax-sub">Tối đa 6 tháng. Mỗi thứ có thể đặt một khung giờ riêng.</small>
                    {rule && <div className="signature-callout"><CircleAlert size={17} />
                        <span>Chỉ thay thế buổi tương lai thuộc quy tắc và chưa có điểm danh hoặc hóa đơn.</span>
                    </div>}
                    <button type="submit" className="ax-btn ax-btn-outline" disabled={busy || invalid}>Xem trước lịch</button>
                </form>
            </section>
            <section className="ax-card signature-panel" aria-label="Xem trước lịch dự kiến">
                <h2>Xem trước lịch dự kiến</h2>
                {error && <div className="form-error" role="alert">{error}</div>}
                {preview ? <form onSubmit={event => void submit(event, true)} className="ax-flow-form">
                    <div className="signature-preview-stats">
                        <div>Hợp lệ<strong>{ready} buổi</strong></div>
                        <div>Không tạo<strong>{excluded} buổi</strong></div>
                    </div>
                    {rule && <p className="ax-sub">{preview.seThay.length} buổi sẽ thay thế · {preview.baoToan.length} buổi giữ nguyên trong phạm vi thay đổi</p>}
                    <ul className="signature-preview-list" aria-label="Danh sách buổi dự kiến">
                        {preview.buoi.map(item => <li key={item.ngay}>
                            <div><strong>{formatDate(item.ngay)}</strong><small>{shortTime(item.batDau)} – {shortTime(item.ketThuc)}
                                {item.lopTrung && ' · ' + item.lopTrung}</small></div>
                            <StatusBadge tone={item.trangThai === 'READY' ? 'success' : 'warning'}>{messages[item.trangThai]}</StatusBadge>
                        </li>)}
                    </ul>
                    {excluded > 0 && <label className="ax-check"><input type="checkbox" checked={skip} disabled={busy}
                        onChange={event => setSkip(event.target.checked)} /> Tôi đồng ý chỉ tạo các buổi hợp lệ</label>}
                    <button className="ax-btn" disabled={!ready || (!!excluded && !skip) || busy}>
                        {busy ? 'Đang xử lý…' : `Xác nhận và tạo ${ready} buổi`}
                    </button>
                </form> : <EmptyState icon={CalendarClock} title="Chưa có bản xem trước">
                    Chọn ngày và khung giờ, rồi kiểm tra lịch lớp và giáo viên.
                </EmptyState>}
            </section>
        </div>
    </>
}

export function SessionDrawer({ id, initial, onClose, onSaved, onRule, onOpen }: {
    id: string; initial?: 'makeup'; onClose: () => void; onSaved: (text: string, date?: string) => void
    onRule: (id: string) => void; onOpen: (id: string) => void
}) {
    const load = useCallback(() => remote.getSession(id), [id])
    const result = useApiData(load)
    return result.data ? <SessionActions row={result.data} initial={initial} onClose={onClose} onSaved={onSaved}
        onRule={onRule} onOpen={onOpen} /> : <WorkDialog drawer title="Chi tiết buổi học" onClose={onClose}><ApiState {...result} /></WorkDialog>
}

function SessionActions({ row, initial, onClose, onSaved, onRule, onOpen }: {
    row: Session; initial?: 'makeup'; onClose: () => void; onSaved: (text: string, date?: string) => void
    onRule: (id: string) => void; onOpen: (id: string) => void
}) {
    const [mode, setMode] = useState<'detail' | 'move' | 'cancel' | 'makeup'>(initial ?? 'detail')
    const [current, setCurrent] = useState(row)
    const [ngay, setDay] = useState(row.ngayHoc > todayISO() ? row.ngayHoc : addDays(todayISO(), 1))
    const [batDau, setStart] = useState(shortTime(row.gioBatDau))
    const [ketThuc, setEnd] = useState(shortTime(row.gioKetThuc))
    const [reason, setReason] = useState('')
    const [makeNow, setMakeNow] = useState(false)
    const [checked, setChecked] = useState<Occurrence>()
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const canEdit = current.trangThai === 'ACTIVE' && !current.daDiemDanh && current.ngayHoc >= todayISO()
    const canMake = current.trangThai === 'CANCELLED' && !current.buoiGocId && !current.buoiBuId
    const title = { detail: 'Chi tiết buổi học', move: 'Dời một buổi học', cancel: 'Hủy một buổi học', makeup: 'Xếp lịch học bù' }[mode]
    const change = { phien: current.phienLich, ngay, batDau, ketThuc }
    function selectMode(next: typeof mode) {
        setMode(next)
        setChecked(undefined)
        setError('')
    }
    async function act(event: FormEvent, previewOnly = false) {
        event.preventDefault()
        if (busy) return
        setBusy(true)
        setError('')
        try {
            if (mode === 'cancel') {
                const saved = await remote.cancelSession(current.id, current.phienLich, reason)
                if (makeNow && !saved.buoiGocId) { setCurrent(saved); selectMode('makeup') }
                else onSaved('Đã hủy buổi học. Danh sách học bù đã cập nhật.')
            } else if (mode === 'move') {
                const saved = await remote.moveSession(current.id, change)
                onSaved('Đã cập nhật buổi học.', saved.ngayHoc)
            } else if (previewOnly) {
                setChecked(await remote.previewMakeup(current.id, change))
            } else if (mode === 'makeup' && checked?.trangThai === 'READY') {
                const saved = await remote.saveMakeup(current.id, change)
                onSaved('Đã xếp lịch học bù.', saved.ngayHoc)
            }
        } catch (failure) {
            setError(errorMessage(failure))
            setChecked(previewFrom(failure)?.buoi[0])
        } finally { setBusy(false) }
    }
    return <WorkDialog drawer title={title} onClose={onClose} busy={busy}>
        <div className="ax-flow-form">
            <div className="signature-session-facts">
                <SessionBadge row={current} />
                <h3>{current.tenLop}</h3>
                <span>{formatDate(current.ngayHoc)} · {hours(current)}</span>
                <span>{current.tenGiaoVien ?? 'Chưa phân công giáo viên'}</span>
                {current.lyDoHuy && <span>Lý do nội bộ · {current.lyDoHuy}</span>}
            </div>
            {mode === 'detail' && <div className="signature-session-actions">
                {current.buoiGocId && <button className="ax-btn ax-btn-outline" onClick={() => onOpen(current.buoiGocId!)}>Xem buổi gốc</button>}
                {current.buoiBuId && <button className="ax-btn ax-btn-outline" onClick={() => onOpen(current.buoiBuId!)}>Xem buổi học bù</button>}
                {canMake && <button className="ax-btn" onClick={() => selectMode('makeup')}>Xếp lịch học bù</button>}
                {current.trangThai === 'ACTIVE' && <Link className="ax-btn ax-btn-outline"
                    to={`/app/diem-danh?lop=${current.lopId}&buoi=${current.id}`}>Điểm danh</Link>}
                {canEdit && <><button className="ax-btn ax-btn-outline" onClick={() => selectMode('move')}>Dời buổi học</button>
                    <button className="ax-btn signature-danger" onClick={() => selectMode('cancel')}>Hủy buổi học</button></>}
                {current.quyTacId && <button className="ax-btn ax-btn-outline" onClick={() => onRule(current.quyTacId!)}>Sửa lịch cố định</button>}
            </div>}
            {mode !== 'detail' && <form className="ax-flow-form" onSubmit={e => void act(e, mode === 'makeup' && !checked)}>
                {mode === 'cancel' ? <>
                    <div className="signature-callout"><CircleAlert size={17} /><span>Buổi học sẽ dừng điểm danh và có thể được xếp bù. Hóa đơn đã lập được giữ nguyên.</span></div>
                    <label className="field">Lý do hủy (nội bộ)<textarea value={reason} onChange={e => setReason(e.target.value)}
                        required rows={3} maxLength={300} disabled={busy} /></label>
                    {!current.buoiGocId && <label className="ax-check"><input type="checkbox" checked={makeNow} onChange={e => setMakeNow(e.target.checked)} disabled={busy} /> Xếp lịch học bù ngay sau khi hủy</label>}
                </> : <div className="ax-flow-form">
                    <label className="field">Ngày mới<input type="date" required min={todayISO()} value={ngay}
                        onChange={e => { setDay(e.target.value); setChecked(undefined) }} disabled={busy} /></label>
                    <div className="ax-form-grid">
                        <label className="field">Bắt đầu<input type="time" required value={batDau}
                            onChange={e => { setStart(e.target.value); setChecked(undefined) }} disabled={busy} /></label>
                        <label className="field">Kết thúc<input type="time" required value={ketThuc}
                            onChange={e => { setEnd(e.target.value); setChecked(undefined) }} disabled={busy} /></label>
                    </div>
                </div>}
                {checked && <div role="status"><StatusBadge tone={checked.trangThai === 'READY' ? 'success' : 'warning'}>
                    {messages[checked.trangThai]}{checked.lopTrung && ' · ' + checked.lopTrung}</StatusBadge></div>}
                {error && <div role="alert" className="form-error">{error}</div>}
                <footer className="ax-dialog-actions">
                    <button type="button" className="ax-btn ax-btn-outline" onClick={() => selectMode('detail')} disabled={busy}>Quay lại</button>
                    <button className={mode === 'cancel' ? 'ax-btn signature-danger' : 'ax-btn'}
                        disabled={busy || (mode === 'makeup' && !!checked && checked.trangThai !== 'READY')}>
                        {mode === 'cancel' ? 'Xác nhận hủy' : mode === 'move' ? 'Lưu buổi học'
                            : checked ? 'Xác nhận xếp bù' : 'Kiểm tra khung giờ'}
                    </button>
                </footer>
            </form>}
        </div>
    </WorkDialog>
}

export function MakeupBacklog({ classes, teachers, onBack, onOpen, refresh }: {
    classes: ClassChoice[]; teachers: ClassChoice[]; onBack: () => void
    onOpen: (id: string, mode?: 'makeup') => void; refresh: number
}) {
    const [from, setFrom] = useState(addDays(todayISO(), -90))
    const [to, setTo] = useState(addDays(todayISO(), 180))
    const [lop, setClass] = useState('')
    const [teacher, setTeacher] = useState('')
    const [search, setSearch] = useState('')
    const [status, setStatus] = useState<'pending' | 'scheduled' | 'all'>('pending')
    const load = useCallback(() => from && to && from <= to ? remote.backlog(from, to) : Promise.resolve([]),
        [from, to, refresh])
    const result = useApiData(load)
    const query = search.toLocaleLowerCase('vi').trim()
    const filtered = (result.data ?? []).filter(item => (!lop || item.lopId === lop)
        && (!teacher || item.giaoVienId === teacher)
        && [item.tenLop, item.tenGiaoVien].some(value => value?.toLocaleLowerCase('vi').includes(query) || (!query && !value)))
    const scheduled = filtered.filter(item => item.buoiBuId).length
    const shown = filtered.filter(item => status === 'all' || (status === 'scheduled' ? item.buoiBuId : !item.buoiBuId))
    return <>
        <PageHeader crumbs={[{ label: 'Lịch học', to: '/app/lich-hoc' }, { label: 'Cần xếp học bù' }]} title="Cần xếp học bù"
            actions={<button className="ax-btn ax-btn-outline" onClick={onBack}>{backLabel}</button>} />
        <section className="ax-card signature-panel">
            <div className="ax-filter-grid">
                <label className="field">Tìm lớp hoặc giáo viên<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
                <SearchSelect label="Lớp học" value={lop} options={classes} onChange={setClass} clearable />
                <SearchSelect label="Giáo viên" value={teacher} options={teachers} onChange={setTeacher} clearable />
                <label className="field">Từ ngày<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
                <label className="field">Đến ngày<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
            </div>
            <div className="ax-view-switch" role="group" aria-label="Trạng thái học bù">
                <button type="button" aria-pressed={status === 'pending'} onClick={() => setStatus('pending')}>Chờ xếp ({filtered.length - scheduled})</button>
                <button type="button" aria-pressed={status === 'scheduled'} onClick={() => setStatus('scheduled')}>Đã xếp ({scheduled})</button>
                <button type="button" aria-pressed={status === 'all'} onClick={() => setStatus('all')}>Tất cả ({filtered.length})</button>
            </div>
            {(!from || !to || from > to) ? <p className="form-error" role="alert">Chọn khoảng ngày hợp lệ.</p>
                : result.error || !result.data ? <ApiState {...result} /> : shown.length ? <>
                    <ul className="signature-queue">{shown.map(item => <li key={item.id}>
                        <div><strong>{item.tenLop}</strong><small>{formatDate(item.ngayHoc)} · {hours(item)}</small></div>
                        <div>{item.tenGiaoVien ?? 'Chưa phân công'}<small>{item.lyDoHuy}</small></div>
                        <SessionBadge row={item} />
                        {item.buoiBuId
                            ? <button type="button" className="ax-btn ax-btn-outline" onClick={() => onOpen(item.buoiBuId!)}>Xem buổi bù</button>
                            : <button type="button" className="ax-btn" onClick={() => onOpen(item.id, 'makeup')}>Xếp lịch học bù</button>}
                    </li>)}</ul>
                </> : <EmptyState icon={ClipboardList} title={status === 'pending' ? 'Không có buổi nào cần xếp bù' : 'Không có buổi phù hợp'} />}
        </section>
    </>
}


