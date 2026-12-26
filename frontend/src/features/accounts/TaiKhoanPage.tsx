import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CircleHelp, Clock3, LockKeyhole, Plus, Search, ShieldCheck, Users } from 'lucide-react'
import { capTaiKhoan, doiKhoaTaiKhoan, ganTaiKhoanHocVien, guiEmailTaiKhoan, layHocVienLienKet, layTaiKhoan,
    type AccountRole, type AccountRow, type AccountStatus, type ChoiceRow } from '../../api/taiKhoanApi'
import PageHeader from '../../components/layout/PageHeader'
import ApiState from '../../components/ui/ApiState'
import Card from '../../components/ui/Card'
import ChoiceChips from '../../components/ui/ChoiceChips'
import DataTable, { type Column } from '../../components/ui/DataTable'
import KpiCard, { type Tone } from '../../components/ui/KpiCard'
import SearchSelect from '../../components/ui/SearchSelect'
import StatusBadge from '../../components/ui/StatusBadge'
import WorkDialog from '../../components/ui/WorkDialog'
import { useApiData } from '../../hooks/useApiData'
import { useBusy } from '../../hooks/useBusy'
import { foldSearch } from '../../lib/format'

const roles: Record<AccountRole, string> = { CENTER_ADMIN: 'Quản trị trung tâm', TEACHER: 'Giáo viên', PARENT: 'Phụ huynh' }
const states: Record<AccountStatus, { label: string; tone: Exclude<Tone, 'primary'> }> = {
    ACTIVE: { label: 'Hoạt động', tone: 'success' }, PENDING: { label: 'Chờ xác minh', tone: 'warning' },
    SETUP: { label: 'Chờ đặt mật khẩu', tone: 'warning' },
    LOCKED: { label: 'Đã khóa', tone: 'danger' }, UNKNOWN: { label: 'Chưa đối soát', tone: 'neutral' },
}
type GrantRole = 'PARENT' | 'TEACHER'
type Action = 'invite' | 'reset' | 'lock' | 'unlock' | 'link'
const labels: Record<Action, string> = { invite: 'Gửi lời mời xác minh', reset: 'Gửi liên kết đặt lại mật khẩu',
    lock: 'Khóa tài khoản', unlock: 'Mở khóa tài khoản', link: 'Liên kết thêm học viên' }
const emailKey = (email?: string | null) => email?.trim().toLowerCase() ?? ''

export default function TaiKhoanPage() {
    const [params, setParams] = useSearchParams()
    const result = useApiData(layTaiKhoan, true)
    const [query, setQuery] = useState('')
    const [role, setRole] = useState('')
    const [state, setState] = useState('')
    const [message, setMessage] = useState('')
    const data = result.data ?? []
    const grant = params.get('cap')
    const notMatched = data.filter(row => row.trangThai === 'UNKNOWN').length
    const shortcutStudent = params.get('hoc-vien')
    const selected = data.find(row => row.id === params.get('tai-khoan') ||
        (grant === 'PARENT' && shortcutStudent && row.vaiTro === 'PARENT' && row.lienKet.some(link => link.id === shortcutStudent)))
    const shown = data.filter(row => (!role || row.vaiTro === role) && (!state || row.trangThai === state)
        && foldSearch([row.hoTen, row.email, ...row.lienKet.map(link => link.ten)].join(' ')).includes(foldSearch(query.trim())))
    const columns: Column<AccountRow>[] = [
        { key: 'name', header: 'Tài khoản', sort: row => row.hoTen, cell: row => <><strong>{row.hoTen}</strong><span className="ax-cell-secondary">{row.email || '—'}</span></> },
        { key: 'role', header: 'Vai trò', cell: row => <StatusBadge tone={row.vaiTro === 'TEACHER' ? 'info' : 'neutral'}>
            {roles[row.vaiTro]}
        </StatusBadge> },
        { key: 'state', header: 'Trạng thái', cell: row => <StatusBadge tone={states[row.trangThai].tone}>{states[row.trangThai].label}</StatusBadge> },
        { key: 'verified', header: 'Email', cell: row => row.daXacMinh === null ? 'Chưa đối soát' : row.daXacMinh ? 'Đã xác minh' : 'Chưa xác minh' },
        { key: 'links', header: 'Liên kết', cell: row => row.lienKet.length ? <>
            <strong>{row.lienKet.length} {row.vaiTro === 'PARENT' ? 'học viên' : 'lớp'}</strong>
            <span className="ax-cell-secondary">{row.lienKet.slice(0, 2).map(link => link.ten).join(', ')}
                {row.lienKet.length > 2 ? ` và ${row.lienKet.length - 2} liên kết khác` : ''}</span>
        </> : '—' },
        { key: 'actions', header: 'Thao tác', cell: row => <button type="button" className="ax-text-button"
            aria-label={`Xem tài khoản ${row.hoTen}`} onClick={() => setParams({ 'tai-khoan':row.id })}>Xem chi tiết</button> },
    ]

    return <div className="ax-module">
        <PageHeader crumbs={[{label:'Tổng quan',to:'/app'}, {label:'Quản lý tài khoản'}]} title="Quản lý tài khoản"
            description="Cấp quyền cho giáo viên và phụ huynh của trung tâm hiện tại."
            actions={<button type="button" className="ax-btn" onClick={() => { setMessage(''); setParams({cap:'PARENT'}) }}><Plus size={16} aria-hidden />Cấp tài khoản</button>} />
        {message && <p role="status" className="notice">{message}</p>}
        {(!result.data || result.error) && <ApiState {...result} />}
        {!!result.data && <>
            <div className="ax-kpi-grid" aria-label="Thống kê tài khoản">
                <KpiCard icon={Users} label="Tổng tài khoản" value={data.length} />
                <KpiCard icon={ShieldCheck} label="Hoạt động" tone="success" value={data.filter(row => row.trangThai === 'ACTIVE').length} />
                <KpiCard icon={Clock3} label="Chờ thiết lập" tone="warning" value={data.filter(row => row.trangThai === 'PENDING' || row.trangThai === 'SETUP').length} />
                <KpiCard icon={LockKeyhole} label="Đã khóa" tone="danger" value={data.filter(row => row.trangThai === 'LOCKED').length} />
            </div>
            {notMatched > 0 && <p className="notice"><CircleHelp size={15} aria-hidden /> {notMatched} định danh chưa đối soát. Hãy tải lại trước khi gửi email.</p>}
            <Card title="Danh sách tài khoản" subtitle={`${shown.length} tài khoản`}
                actions={<button type="button" className="ax-btn ax-btn-outline" onClick={result.retry}>Làm mới</button>}>
                <div className="ax-filter-grid">
                    <label className="field">Tìm tài khoản<span className="ax-search-field"><Search size={16} aria-hidden /><input type="search"
                        value={query} onChange={event => setQuery(event.target.value)} placeholder="Tên, email hoặc học viên" /></span></label>
                    <label className="field">Vai trò<select value={role} onChange={event => setRole(event.target.value)}>
                        <option value="">Mọi vai trò</option>{Object.entries(roles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                    </select></label>
                    <label className="field">Trạng thái<select value={state} onChange={event => setState(event.target.value)}>
                        <option value="">Mọi trạng thái</option>{Object.entries(states).map(([key, info]) => <option key={key} value={key}>{info.label}</option>)}
                    </select></label>
                </div>
                <DataTable key={JSON.stringify([query,role,state])} label="Danh sách tài khoản" rows={shown} columns={columns}
                    rowKey={row => row.id} pageSize={10} empty="Không có tài khoản phù hợp." />
            </Card>
        </>}
        {!selected && (grant === 'TEACHER' || grant === 'PARENT') && (!shortcutStudent || result.data) && <CapTaiKhoan initial={grant} studentId={shortcutStudent ?? ''}
            classId={params.get('lop') ?? ''} onClose={() => setParams({})} onSaved={id => {
                setMessage('Đã cấp tài khoản. Mở chi tiết để gửi lời mời xác minh.'); result.retry(); setParams({'tai-khoan':id})
            }} />}
        {selected && <AccountDetail key={selected.id} row={selected} onClose={() => setParams({})}
            onChanged={text => { setMessage(text); result.retry() }} />}
    </div>
}

function StudentLinks({ value, onChange, expected, disabled }: {
    value: string[]; onChange: (value: string[], rows: ChoiceRow[]) => void; expected?: string | null; disabled: boolean
}) {
    const result = useApiData(layHocVienLienKet)
    const rows = result.data ?? []
    const chosen = rows.filter(item => value.includes(item.id))
    const email = emailKey(expected ?? chosen[0]?.email)
    return <div>
        {!result.data && <ApiState {...result} />}
        <SearchSelect label="Học viên liên kết" value="" placeholder="Chọn học viên có email phụ huynh"
            disabled={disabled || value.length >= 25} onChange={id => onChange([...value, id], rows)}
            options={rows.filter(item => !value.includes(item.id) && (!email || email === emailKey(item.email)))
                .map(item => ({value:item.id,label:item.ten,detail:[item.chiTiet,item.email].filter(Boolean).join(' · ')}))} />
        <ChoiceChips options={chosen.map(item => ({value:item.id,label:item.ten}))} disabled={disabled}
            onRemove={id => onChange(value.filter(item => item !== id),rows)} />
        {chosen[0] && <p className="ax-sub">{chosen[0].chiTiet} · {chosen[0].email}</p>}
        {!result.loading && value.some(id => !rows.some(item => item.id === id)) &&
            <p className="form-error" role="alert">Hồ sơ này đã được liên kết hoặc thiếu email phụ huynh. Chọn học viên khác trong danh sách tài khoản.</p>}
        <p className="ax-sub">Một tài khoản theo dõi các học viên đã gắn với cùng hồ sơ phụ huynh hoặc cùng email phụ huynh được chọn.</p>
    </div>
}

function CapTaiKhoan({ initial, studentId, classId, onClose, onSaved }: {
    initial: GrantRole; studentId: string; classId: string; onClose: () => void; onSaved: (id: string) => void
}) {
    const [role, setRole] = useState(initial)
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [students, setStudents] = useState(studentId ? [studentId] : [])
    const [error, setError] = useState('')
    const {run,isBusy} = useBusy()
    const busy = isBusy('save')
    return <WorkDialog drawer title="Cấp tài khoản" busy={busy} onClose={onClose}>
        <form className="ax-flow-form" onSubmit={event => {
            event.preventDefault()
            run('save', async () => {
                setError('')
                try {
                    const saved = await capTaiKhoan(role === 'PARENT' ? {vaiTro:role,hocVienIds:students}
                        : {vaiTro:role,hoTen:name.trim(),email:email.trim(),lopId:classId || undefined})
                    onSaved(saved.id)
                } catch (e) { setError((e as Error).message) }
            })
        }}>
            {studentId || classId ? <p><strong>{roles[role]}</strong></p> : <label className="field">Vai trò
                <select value={role} disabled={busy} onChange={event => { setRole(event.target.value as GrantRole); setError('') }}>
                    <option value="PARENT">Phụ huynh</option><option value="TEACHER">Giáo viên</option>
                </select></label>}
            {role === 'PARENT' ? <StudentLinks key={studentId} value={students} onChange={setStudents} disabled={busy} /> : <>
                <label className="field">Họ và tên giáo viên<input value={name} onChange={event => setName(event.target.value)} maxLength={200} disabled={busy} required /></label>
                <label className="field">Email giáo viên<input type="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} disabled={busy} required /></label>
                {classId && <p className="ax-sub">Tài khoản sẽ được phân công cho lớp đã chọn.</p>}
            </>}
            <p className="ax-sub">Sau khi cấp, gửi lời mời để người dùng xác minh email và tự đặt mật khẩu.</p>
            {error && <p role="alert" className="form-error">{error}</p>}
            <footer className="ax-dialog-actions"><button type="button" className="ax-btn ax-btn-outline" onClick={onClose} disabled={busy}>Hủy</button>
                <button type="submit" className="ax-btn" disabled={busy || (role === 'PARENT' && !students.length)}>{busy ? 'Đang cấp…' : 'Cấp tài khoản'}</button></footer>
        </form>
    </WorkDialog>
}

function AccountDetail({row,onClose,onChanged}: {row: AccountRow;onClose: () => void;onChanged: (text: string) => void}) {
    const [action, setAction] = useState<Action | null>(null)
    const [students, setStudents] = useState<string[]>([])
    const [error, setError] = useState('')
    const {run,isBusy} = useBusy()
    const busy = isBusy('action')
    const managed = row.vaiTro !== 'CENTER_ADMIN'
    const canMail = ['ACTIVE','PENDING','SETUP'].includes(row.trangThai)
    const needsSync = row.biKhoaEduNest && row.kichHoatKeycloak !== false
    function confirm() {
        if (!action) return
        run('action', async () => {
            setError('')
            try {
                if (action === 'link') await ganTaiKhoanHocVien(row.id, students)
                else if (action === 'lock' || action === 'unlock') await doiKhoaTaiKhoan(row.id, action === 'lock')
                else await guiEmailTaiKhoan(row.id, action === 'reset')
                const sent = action === 'invite' || action === 'reset'
                onChanged(sent ? 'Keycloak đã tiếp nhận yêu cầu gửi email.' : 'Đã cập nhật tài khoản.')
                setAction(null)
                setStudents([])
            } catch (e) {
                setError((e as Error).message)
                if (action === 'lock' || action === 'unlock') onChanged('')
            }
        })
    }
    const pick = (value: Action) => { setError(''); setAction(value) }
    return <WorkDialog drawer title={row.vaiTro === 'TEACHER' ? 'Hồ sơ giáo viên' : 'Chi tiết tài khoản'} busy={busy} onClose={onClose}>
        <div className="ax-flow-form">
            <dl className="ax-preview-facts">
                <div><dt>Họ và tên</dt><dd>{row.hoTen}</dd></div><div><dt>Vai trò</dt><dd>{roles[row.vaiTro]}</dd></div>
                <div><dt>Email</dt><dd>{row.email || '—'}</dd></div><div><dt>Xác minh email</dt><dd>{row.daXacMinh == null ? 'Chưa đối soát' : row.daXacMinh ? 'Đã xác minh' : 'Chưa xác minh'}</dd></div>
                <div><dt>Keycloak</dt><dd>{row.kichHoatKeycloak == null ? 'Chưa đối soát' : row.kichHoatKeycloak ? 'Đang bật' : 'Đang tắt'}</dd></div>
                <div><dt>Truy cập EduNest</dt><dd><StatusBadge tone={states[row.trangThai].tone}>{states[row.trangThai].label}</StatusBadge></dd></div>
            </dl>
            {!!row.lienKet.length && <section><h3>{row.vaiTro === 'PARENT' ? 'Học viên được liên kết' : 'Lớp được phân công'}</h3>
                <ul className="ax-entity-links">{row.lienKet.map(link => <li key={link.id}>{link.ten}</li>)}</ul></section>}
            {managed && !action && <div className="btn-group">
                {canMail && row.email && <button className="ax-btn" type="button" onClick={() => pick(row.daXacMinh ? 'reset' : 'invite')}>
                    {row.daXacMinh ? labels.reset : 'Gửi / gửi lại lời mời xác minh'}</button>}
                {row.vaiTro === 'PARENT' && row.email && <button className="ax-btn ax-btn-outline" type="button" onClick={() => pick('link')}>{labels.link}</button>}
                {row.trangThai !== 'UNKNOWN' && <button className="ax-btn ax-btn-outline" type="button"
                    onClick={() => pick(row.trangThai === 'LOCKED' && !needsSync ? 'unlock' : 'lock')}>
                    {needsSync ? 'Đồng bộ khóa Keycloak' : row.trangThai === 'LOCKED' ? labels.unlock : labels.lock}</button>}
            </div>}
            {action && <section aria-label="Xác nhận thao tác">
                <h3>{labels[action]}</h3>
                {action === 'link' ? <StudentLinks value={students} expected={row.email} onChange={setStudents} disabled={busy} />
                    : <p>{action === 'lock' ? 'Thu hồi phiên truy cập của tài khoản này.' : action === 'unlock' ? 'Cho phép tài khoản này đăng nhập lại.'
                        : `Keycloak sẽ gửi liên kết dùng trong một giờ đến ${row.email}.`}</p>}
            </section>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <footer className="ax-dialog-actions"><button type="button" className="ax-btn ax-btn-outline" disabled={busy}
                onClick={() => { if (action) { setAction(null); setError('') } else onClose() }}>{action ? 'Quay lại' : 'Đóng'}</button>
                {action && <button type="button" className="ax-btn" onClick={confirm} disabled={busy || (action === 'link' && !students.length)}>{busy ? 'Đang xử lý…' : 'Xác nhận'}</button>}</footer>
        </div>
    </WorkDialog>
}
