import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarClock, CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { layDanhSachBuoiHoc, layDanhSachLop, taoBuoiHocThuCong } from '../../api/giaiDoan2Api'
import * as schedule from '../../api/lichSignature'
import { MakeupBacklog, RuleWorkflow, SessionBadge, SessionDrawer } from './SignatureSchedule'
import PageHeader from '../../components/layout/PageHeader'
import SearchSelect from '../../components/ui/SearchSelect'
import WorkDialog from '../../components/ui/WorkDialog'
import ApiState from '../../components/ui/ApiState'
import EmptyState from '../../components/ui/EmptyState'
import { useApiData } from '../../hooks/useApiData'
import { useBusy } from '../../hooks/useBusy'
import { addDays, formatDate, todayISO } from '../../lib/format'

const WEEK = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật']
const PERIODS = [
    { label: 'Sáng', from: 0, to: 12 },
    { label: 'Chiều', from: 12, to: 17 },
    { label: 'Tối', from: 17, to: 24 },
]
const timeMinutes = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
const sameDate = (a, b) => a.ngayHoc.localeCompare(b.ngayHoc) || a.gioBatDau.localeCompare(b.gioBatDau)
const weekday = date => new Date(date + 'T00:00:00Z').getUTCDay()
const defaultHours = { start: '18:00', end: '19:30' }
const classChoices = classes => classes.map(row => ({
    value: row.id, label: row.tenLop, detail: [row.maLop, row.tenGiaoVien].filter(Boolean).join(' · '),
}))

function suggestedHours(sessions, date) {
    const recent = sessions.filter(item => item.trangThai !== 'CANCELLED' && item.ngayHoc <= date).sort((a, b) => sameDate(b, a))
    const session = recent.find(item => weekday(item.ngayHoc) === weekday(date)) ?? recent[0]
    return session ? { start: session.gioBatDau.slice(0, 5), end: session.gioKetThuc.slice(0, 5), date: session.ngayHoc } : defaultHours
}

function timeAfter(time, duration) {
    const minutes = timeMinutes(time) + duration
    if (minutes >= 1440) return null
    return [Math.floor(minutes / 60), minutes % 60].map(part => String(part).padStart(2, '0')).join(':')
}

export default function CalendarPage() {
    const [params, setParams] = useSearchParams()
    const today = todayISO()
    const [day, setDay] = useState(() => {
        const date = params.get('ngay')
        return date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : today
    })
    const [view, setView] = useState('week')
    const [teacher, setTeacher] = useState('')
    const [status, setStatus] = useState('')
    const [editor, setEditor] = useState(null)
    const [drawer, setDrawer] = useState(() => params.get('buoi') ? { id: params.get('buoi') } : null)
    const [feedback, setFeedback] = useState('')
    const [revision, setRevision] = useState(0)
    const classes = useApiData(layDanhSachLop)
    const all = classes.data ?? []
    const openClasses = all.filter(row => row.trangThai !== 'KET_THUC')
    const classId = params.get('lop') ?? ''
    const rule = params.get('quy-tac')
    const queue = params.get('hoc-bu') === '1'
    const teachers = [...new Map(all.filter(row => row.giaoVienId && row.tenGiaoVien)
        .map(row => [row.giaoVienId, { value: row.giaoVienId, label: row.tenGiaoVien }])).values()]
    const weekStart = addDays(day, -((weekday(day) + 6) % 7))
    const weekEnd = addDays(weekStart, 6)
    const monthStart = day.slice(0, 7) + '-01'
    const [year, month] = day.split('-').map(Number)
    const monthEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
    const from = view === 'list' ? monthStart : weekStart
    const to = view === 'list' ? monthEnd : weekEnd
    const load = useCallback(() => queue || rule ? Promise.resolve([]) : schedule.calendar(from, to),
        [from, to, queue, rule, revision])
    const result = useApiData(load)
    const loadSuggestions = useCallback(() => classId && rule ? layDanhSachBuoiHoc(classId) : Promise.resolve([]),
        [classId, rule, revision])
    const suggestions = useApiData(loadSuggestions)
    const visible = (result.data ?? []).filter(item => item.ngayHoc >= from && item.ngayHoc <= to
        && (!classId || item.lopId === classId) && (!teacher || item.giaoVienId === teacher)
        && (!status || (status === 'MAKEUP' ? item.buoiGocId && item.trangThai === 'ACTIVE' : item.trangThai === status)))
    const groups = view === 'list' ? [...new Set(visible.map(item => item.ngayHoc))] : WEEK.map((_, index) => addDays(weekStart, index))

    function route(key, value) {
        setParams(prev => {
            const next = new URLSearchParams(prev)
            if (value) next.set(key, value)
            else next.delete(key)
            return next
        })
    }
    function open(date = day) {
        setEditor({ date, classId: openClasses.some(row => row.id === classId) ? classId : openClasses.length === 1 ? openClasses[0].id : '' })
        setFeedback('')
    }
    function saved(message, date) {
        setFeedback(message)
        if (date) setDay(date)
        setDrawer(null)
        setEditor(null)
        setRevision(value => value + 1)
    }
    function navigate(direction) {
        if (view === 'list') setDay(new Date(Date.UTC(year, month - 1 + direction, 1)).toISOString().slice(0, 10))
        else setDay(addDays(day, direction * 7))
    }

    return <div className="ax-module ax-planner signature-calendar">
        {feedback && <div className="notice" role="status">{feedback}</div>}
        {rule ? (classId && suggestions.loading || classes.loading) ? <ApiState error={suggestions.error} retry={suggestions.retry} /> :
            <RuleWorkflow key={rule} ruleId={rule === 'moi' ? undefined : rule}
            classes={classChoices(openClasses)} classId={classId} day={day} suggested={suggestedHours(suggestions.data ?? [], day)}
            onBack={() => route('quy-tac', '')} onSaved={(message, date) => { route('quy-tac', ''); saved(message, date) }} />
        : queue ? <MakeupBacklog classes={classChoices(all)} teachers={teachers} refresh={revision}
            onBack={() => route('hoc-bu', '')} onOpen={(id, initial) => setDrawer({ id, initial })} />
        : <>
            <PageHeader crumbs={[{ label: 'Tổng quan', to: '/app' }, { label: 'Lịch học' }]} title={view === 'list' ? 'Lịch học tháng' : 'Lịch học tuần'}
                actions={<>
                    <button type="button" className="ax-btn ax-btn-outline" disabled={!openClasses.length} onClick={() => route('quy-tac', 'moi')}>
                        <CalendarClock size={16} /> Lịch cố định
                    </button>
                    <button type="button" className="ax-btn" disabled={!openClasses.length} onClick={() => open()}><Plus size={16} /> Tạo lịch học</button>
                </>} />
            {!classes.data && <ApiState {...classes} />}
            <section className="ax-card signature-calendar-toolbar" aria-label="Điều hướng lịch">
                <div className="ax-planner-tools">
                    <div className="ax-period-controls">
                        <button type="button" className="ax-icon-btn" aria-label="Kỳ trước" onClick={() => navigate(-1)}><ChevronLeft size={18} /></button>
                        <button type="button" className="ax-btn ax-btn-outline" onClick={() => setDay(today)}>Hôm nay</button>
                        <button type="button" className="ax-icon-btn" aria-label="Kỳ sau" onClick={() => navigate(1)}><ChevronRight size={18} /></button>
                        <h2>{view === 'list' ? 'Tháng ' + day.slice(5, 7) + '/' + day.slice(0, 4) : formatDate(weekStart) + ' – ' + formatDate(weekEnd)}</h2>
                    </div>
                    <div className="ax-view-switch" role="group" aria-label="Chế độ xem lịch">
                        <button type="button" aria-pressed={view === 'day'} onClick={() => setView('day')}>Ngày</button>
                        <button type="button" aria-pressed={view === 'week'} onClick={() => setView('week')}>Tuần</button>
                        <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>Tháng</button>
                    </div>
                </div>
                <div className="ax-filter-grid">
                    <SearchSelect label="Lọc theo lớp" placeholder="Tất cả lớp" options={classChoices(all)} value={classId} onChange={value => route('lop', value)} clearable />
                    <SearchSelect label="Lọc theo giáo viên" placeholder="Tất cả giáo viên" options={teachers} value={teacher} onChange={setTeacher} clearable />
                    <label className="field">Trạng thái<select value={status} onChange={e => setStatus(e.target.value)}>
                        <option value="">Tất cả trạng thái</option><option value="ACTIVE">Đang có lịch</option>
                        <option value="CANCELLED">Đã hủy</option><option value="MAKEUP">Học bù</option>
                    </select></label>
                    <label className="field">Ngày tham chiếu<input type="date" value={day} onChange={e => { if (e.target.value) setDay(e.target.value) }} /></label>
                </div>
                <div className="signature-calendar-legend">
                    <span><i /> Lịch học</span><span><i /> Học bù</span><span><i /> Đã hủy</span>
                    <button type="button" className="ax-btn ax-btn-outline" onClick={() => route('hoc-bu', '1')}>Cần xếp học bù</button>
                </div>
            </section>
            {view !== 'list' && <div className={'signature-day-nav' + (view === 'day' ? ' is-always' : '')} role="group" aria-label="Chọn ngày trong tuần">
                {groups.map((date, index) => <button key={date} type="button" aria-pressed={date === day}
                    aria-label={WEEK[index] + ' ' + formatDate(date)} onClick={() => setDay(date)}>
                    <small>{index === 6 ? 'CN' : 'T' + (index + 2)}</small><strong>{date.slice(-2)}</strong>
                </button>)}
            </div>}
            {result.error || !result.data ? <ApiState {...result} /> : groups.length === 0 ?
                <EmptyState icon={CalendarDays} title="Không có buổi học trong tháng này" /> :
                <div className={view === 'list' ? 'ax-month-list' : view === 'day' ? 'ax-week-grid signature-day-view' : 'ax-week-grid signature-week-view'}>
                    {view === 'week' && <div className="signature-time-rail" aria-hidden="true">
                        <span>Ca</span>{PERIODS.map(period => <span key={period.label}>{period.label}</span>)}
                    </div>}
                    {groups.map(date => {
                        const label = WEEK[(weekday(date) + 6) % 7]
                        const entries = visible.filter(item => item.ngayHoc === date)
                        return <section key={date} className={'ax-calendar-day' + (date === day ? ' is-selected' : '')} aria-label={label + ' ' + formatDate(date)}>
                            <header className={date === today ? 'is-today' : undefined}>
                                <div><small>{label}</small><strong>{view === 'week' ? formatDate(date).slice(0, 5) : formatDate(date)}</strong></div>
                                {!!openClasses.length && <button type="button" className="ax-icon-btn" title="Tạo buổi học"
                                    aria-label={`Tạo lịch ngày ${formatDate(date)}`} onClick={() => open(date)}><Plus size={15} /></button>}
                            </header>
                            {(view === 'week' ? PERIODS : [{ label: '', from: 0, to: 24 }]).map(period => {
                                const items = entries.filter(item => {
                                    const hour = Number(item.gioBatDau.slice(0, 2))
                                    return hour >= period.from && hour < period.to
                                })
                                return <div key={period.from} className="ax-day-sessions"
                                    data-empty={items.length === 0} aria-label={period.label || undefined}>
                                {items.length ? items.map(item => <article key={item.id}
                                    className={`ax-session signature-session ${item.trangThai === 'CANCELLED' ? 'is-cancelled' : item.buoiGocId ? 'is-makeup' : ''}`}>
                                    <button className="signature-session-open" type="button" onClick={() => setDrawer({ id: item.id })}>
                                        <span>{item.gioBatDau.slice(0, 5)} – {item.gioKetThuc.slice(0, 5)}</span>
                                        <strong>{item.tenLop}</strong>
                                        {item.tenGiaoVien && <small>{item.tenGiaoVien}</small>}
                                    </button>
                                    <SessionBadge row={item} />
                                    {item.trangThai === 'ACTIVE' && <Link to={`/app/diem-danh?lop=${item.lopId}&buoi=${item.id}`}>Điểm danh</Link>}
                                </article>) : view !== 'week' || !entries.length && period.from === 0 ?
                                    <small className="ax-calendar-empty">Không có buổi học</small> : null}
                            </div>})}
                        </section>
                    })}
                </div>}
        </>}
        {editor && <ScheduleEditor initial={editor} classes={openClasses} today={today}
            onClose={() => setEditor(null)} onSaved={saved} />}
        {drawer && <SessionDrawer key={drawer.id} id={drawer.id} initial={drawer.initial}
            onClose={() => setDrawer(null)} onSaved={saved} onOpen={id => setDrawer({ id })}
            onRule={id => { setDrawer(null); route('quy-tac', id) }} />}
    </div>
}

function ScheduleEditor({ initial, classes, today, onClose, onSaved }) {
    const [classId, setClassId] = useState(initial.classId)
    const [date, setDate] = useState(initial.date)
    const [customHours, setCustomHours] = useState(null)
    const [past, setPast] = useState(false)
    const [error, setError] = useState('')
    const { run, isBusy } = useBusy()
    const busy = isBusy('save')
    const row = classes.find(item => item.id === classId)
    const load = useCallback(() => classId ? layDanhSachBuoiHoc(classId) : Promise.resolve([]), [classId])
    const history = useApiData(load)
    const suggested = suggestedHours(history.data ?? [], date)
    const { start, end } = customHours ?? suggested
    const duration = start && end ? timeMinutes(end) - timeMinutes(start) : 0
    const rangeError = start && end && duration <= 0
    const pastError = date && date < today && !past
    const dirty = classId !== initial.classId || date !== initial.date || !!customHours || past

    function changeStart(value) {
        const previousDuration = duration > 0 ? duration : timeMinutes(suggested.end) - timeMinutes(suggested.start)
        setCustomHours({ start: value, end: value ? timeAfter(value, previousDuration) ?? end : end })
    }
    function close() {
        if (!busy && (!dirty || window.confirm('Bỏ thay đổi lịch học chưa lưu?'))) onClose()
    }
    function submit(event) {
        event.preventDefault()
        if (!row || !date || !start || !end || rangeError || pastError) return
        run('save', async () => {
            setError('')
            try {
                await taoBuoiHocThuCong(classId, { lopId: classId, ngayHoc: date, gioBatDau: start + ':00',
                    gioKetThuc: end + ':00', thoiLuongPhut: duration, choPhepNgayQuaKhu: past })
                onSaved('Đã tạo buổi học.', date)
            } catch (failure) { setError(failure.message) }
        })
    }
    return <WorkDialog title="Tạo lịch học" busy={busy} onClose={close}>
        <form onSubmit={submit} className="ax-flow-form">
            <SearchSelect label="Lớp học" placeholder="Chọn lớp học" options={classChoices(classes)} value={classId}
                onChange={value => { setClassId(value); setCustomHours(null) }} disabled={busy} />
            {row?.tenGiaoVien && <p className="ax-sub">Giáo viên phụ trách · {row.tenGiaoVien}</p>}
            <fieldset className="ax-schedule-time" disabled={busy}>
                <legend>Ngày và giờ</legend>
                <div className="ax-form-grid">
                    <label className="field">Ngày học<input type="date" required value={date} onChange={e => setDate(e.target.value)}
                        aria-invalid={!!pastError} aria-describedby={pastError ? 'schedule-date-error' : undefined} />
                        {pastError && <small id="schedule-date-error" className="ax-field-error">Chọn ngày từ hôm nay hoặc bật nhập bù.</small>}
                    </label>
                    <label className="field">Giờ bắt đầu<input type="time" required value={start} onChange={e => changeStart(e.target.value)} /></label>
                    <label className="field">Giờ kết thúc<input type="time" required value={end} onChange={e => setCustomHours({ start, end: e.target.value })}
                        aria-invalid={!!rangeError} aria-describedby={rangeError ? 'schedule-range-error' : undefined} />
                        {rangeError && <small id="schedule-range-error" className="ax-field-error">Giờ kết thúc phải sau giờ bắt đầu.</small>}
                    </label>
                </div>
                <div className="ax-schedule-hint">
                    {date && duration > 0 && <output className="ax-schedule-summary">{formatDate(date)} · {start}–{end} · {duration} phút</output>}
                    <small>{suggested.date && !customHours ? `Lấy khung giờ từ buổi ${formatDate(suggested.date)}.` : 'Đổi giờ bắt đầu sẽ giữ nguyên thời lượng nếu có thể.'}</small>
                    {customHours && row && <button type="button" className="ax-text-button" onClick={() => setCustomHours(null)}>
                        {suggested.date ? 'Dùng lại giờ của lớp' : 'Dùng lại giờ mặc định'}
                    </button>}
                </div>
            </fieldset>
            <label className="ax-check"><input type="checkbox" checked={past} onChange={e => setPast(e.target.checked)} /> Cho phép nhập bù ngày đã qua</label>
            {error && <p role="alert" className="form-error">{error}</p>}
            <footer className="ax-dialog-actions">
                <button type="button" className="ax-btn ax-btn-outline" disabled={busy} onClick={close}>Hủy</button>
                <button type="submit" className="ax-btn" disabled={busy || !classId || !date || !start || !end || !!rangeError || !!pastError}>
                    {busy ? 'Đang lưu…' : 'Lưu lịch'}
                </button>
            </footer>
        </form>
    </WorkDialog>
}

