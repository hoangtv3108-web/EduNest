import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { capNhatHocVien, layHoSoHocVien, luuTruHocVien, taoHocVien, xoaHocVien } from '../../api/giaiDoan2Api'
import { formatDate } from '../../lib/format'

const emptyContact = { hoTen: '', sdtZalo: '', email: '' }

export default function HocVienDialog({ id, onClose, onChanged }) {
    const dialog = useRef(null)
    const title = useId()
    const busy = useRef(false)
    const [student, setStudent] = useState(null)
    const [form, setForm] = useState(id ? null : { hoTen: '', ngaySinh: '', phuHuynh: emptyContact })
    const [loading, setLoading] = useState(Boolean(id))
    const [loadVersion, setLoadVersion] = useState(0)
    const [pending, setPending] = useState(false)
    const [confirmation, setConfirmation] = useState(null)
    const [error, setError] = useState('')

    useEffect(() => {
        const element = dialog.current
        element.showModal()
        return () => element.close()
    }, [])

    useEffect(() => {
        if (!id) return
        let active = true
        layHoSoHocVien(id).then(record => { if (active) setStudent(record) })
            .catch(error => { if (active) setError(error.message) })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [id, loadVersion])

    function edit() {
        setError('')
        setForm({ hoTen: student.hoTen, ngaySinh: student.ngaySinh || '',
            phuHuynh: { ...emptyContact, ...student.phuHuynh, email: student.phuHuynh?.email || '', sdtZalo: student.phuHuynh?.sdtZalo || '' } })
    }

    function requestSave(event) {
        event.preventDefault()
        if (busy.current) return
        const hoTen = form.hoTen.trim()
        if (!hoTen) { setError('Nhập họ và tên học viên.'); return }
        const contact = Object.fromEntries(Object.keys(emptyContact).map(field => [field, form.phuHuynh[field].trim()]))
        const unchanged = student?.phuHuynh?.id && Object.keys(contact)
            .every(field => contact[field] === (student.phuHuynh[field] || '').trim())
        const payload = { hoTen, ngaySinh: form.ngaySinh || null, phuHuynh: unchanged
            ? { id: student.phuHuynh.id } : Object.values(contact).some(Boolean) ? contact : null }
        setError('')
        setConfirmation({ text: id ? 'Lưu thay đổi hồ sơ học viên?' : 'Tạo hồ sơ học viên mới?',
            message: id ? 'Đã cập nhật học viên.' : 'Đã thêm học viên.',
            run: () => id ? capNhatHocVien(id, payload) : taoHocVien(payload) })
    }

    async function confirm() {
        if (busy.current) return
        busy.current = true
        setPending(true)
        setError('')
        try {
            await confirmation.run()
            onChanged(confirmation.message)
            onClose()
        } catch (error) {
            setError(error.message)
            setConfirmation(null)
        } finally {
            busy.current = false
            setPending(false)
        }
    }

    function setContact(field, value) {
        setForm(current => ({ ...current, phuHuynh: { ...current.phuHuynh, [field]: value } }))
    }

    const heading = id ? (form ? 'Chỉnh sửa hồ sơ học viên' : 'Hồ sơ học viên') : 'Thêm học viên'
    const dirty = form && (form.hoTen !== (student?.hoTen ?? '') || form.ngaySinh !== (student?.ngaySinh ?? '')
        || Object.keys(emptyContact).some(field => form.phuHuynh[field] !== (student?.phuHuynh?.[field] ?? '')))
    function cancelEditing() {
        if (busy.current || (dirty && !window.confirm('Bỏ thay đổi hồ sơ chưa lưu?'))) return
        if (id && form) { setConfirmation(null); setForm(null); setError('') }
        else onClose()
    }
    return <dialog ref={dialog} className="ax-dialog student-dialog" aria-labelledby={title}
        onCancel={event => { event.preventDefault(); cancelEditing() }}>
        <h2 id={title}>{heading}</h2>
        {error && <p className="form-error" role="alert">{error}</p>}
        {loading && <p role="status">Đang tải hồ sơ…</p>}
        {!loading && id && !student && <div className="btn-group">
            <button className="ax-btn ax-btn-outline" type="button" onClick={onClose}>Đóng</button>
            <button className="ax-btn" type="button" onClick={() => { setError(''); setLoading(true); setLoadVersion(n => n + 1) }}>Thử lại</button>
        </div>}
        {confirmation ? <section aria-label="Xác nhận thao tác">
            <p>{confirmation.text}</p>
            <div className="btn-group">
                <button type="button" className="ax-btn ax-btn-outline" disabled={pending} onClick={() => setConfirmation(null)}>Quay lại</button>
                <button type="button" className="ax-btn" disabled={pending} onClick={confirm}>{pending ? 'Đang xử lý…' : 'Xác nhận'}</button>
            </div>
        </section> : form ? <form onSubmit={requestSave} className="student-form">
            <label>Họ và tên học viên<input required autoFocus maxLength={200} value={form.hoTen}
                onChange={event => setForm({ ...form, hoTen: event.target.value })} /></label>
            <label>Ngày sinh<input type="date" value={form.ngaySinh}
                onChange={event => setForm({ ...form, ngaySinh: event.target.value })} /></label>
            <fieldset disabled={student?.coLichSu}>
                <legend>Phụ huynh <span className="muted">(không bắt buộc)</span></legend>
                {student?.coLichSu && <p>Liên kết phụ huynh được giữ lại vì hồ sơ đã có lịch sử nghiệp vụ.</p>}
                {!student?.coLichSu && <p className="ax-sub">Khi thêm liên hệ, nhập họ tên và số điện thoại. Điền email nếu phụ huynh cần tài khoản.</p>}
                <label>Họ tên phụ huynh<input maxLength={200} value={form.phuHuynh.hoTen}
                    onChange={event => setContact('hoTen', event.target.value)} /></label>
                <label>Số điện thoại phụ huynh<input type="tel" maxLength={32} value={form.phuHuynh.sdtZalo}
                    onChange={event => setContact('sdtZalo', event.target.value)} /></label>
                <label>Email phụ huynh<input type="email" maxLength={254} value={form.phuHuynh.email}
                    onChange={event => setContact('email', event.target.value)} /></label>
            </fieldset>
            {!id && <p className="muted">Có thể xếp lớp cho học viên sau trong mục Lớp học.</p>}
            <div className="btn-group">
                <button type="button" className="ax-btn ax-btn-outline" onClick={cancelEditing}>Hủy</button>
                <button type="submit" className="ax-btn">{id ? 'Lưu thay đổi' : 'Thêm hồ sơ'}</button>
            </div>
        </form> : student && <>
            <dl className="student-details">
                <dt>Họ và tên</dt><dd>{student.hoTen}</dd>
                <dt>Ngày sinh</dt><dd>{student.ngaySinh ? formatDate(student.ngaySinh) : '—'}</dd>
                <dt>Trạng thái</dt><dd>{student.luuTru ? 'Đã lưu trữ' : 'Hoạt động'}</dd>
                <dt>Phụ huynh</dt><dd>{student.phuHuynh?.hoTen || '—'}</dd>
                <dt>Số điện thoại</dt><dd>{student.phuHuynh?.sdtZalo || '—'}</dd>
                <dt>Email</dt><dd>{student.phuHuynh?.email || '—'}</dd>
            </dl>
            {student.dangGhiDanh && <p>Hãy kết thúc ghi danh đang học hoặc tạm nghỉ trước khi lưu trữ.</p>}
            <div className="btn-group">
                <button className="ax-btn ax-btn-outline" type="button" onClick={onClose}>Đóng</button>
                <button className="ax-btn" type="button" onClick={edit}>Chỉnh sửa</button>
                {student.phuHuynh?.email && !student.luuTru && <Link className="ax-btn ax-btn-outline"
                    to={`/app/tai-khoan?cap=PARENT&hoc-vien=${student.id}`} onClick={onClose}>Tài khoản phụ huynh</Link>}
                {!student.dangGhiDanh && <button className="ax-btn ax-btn-outline" type="button" onClick={() => {
                    const restore = student.luuTru
                    setError('')
                    setConfirmation({ text: restore ? 'Khôi phục hồ sơ để có thể ghi danh lại?' : 'Lưu trữ hồ sơ và giữ toàn bộ lịch sử nghiệp vụ?',
                        message: restore ? 'Đã khôi phục học viên.' : 'Đã lưu trữ học viên.', run: () => luuTruHocVien(id, !restore) })
                }}>{student.luuTru ? 'Khôi phục' : 'Lưu trữ'}</button>}
                {!student.coLichSu && <button className="ax-btn ax-btn-outline tone-danger" type="button" onClick={() => {
                    setError('')
                    setConfirmation({ text: 'Xóa vĩnh viễn hồ sơ tạo nhầm chưa có lịch sử nghiệp vụ?',
                        message: 'Đã xóa hồ sơ học viên.', run: () => xoaHocVien(id) })
                }}>Xóa hồ sơ</button>}
            </div>
        </>}
    </dialog>
}
