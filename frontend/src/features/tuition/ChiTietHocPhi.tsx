import { useCallback, useState, type FormEvent } from 'react'
import { Printer } from 'lucide-react'
import { chiTiet, ghiGiaoDich, type ButToan, type ChiTiet, type ChungTu, type DieuChinh, type Loai } from '../../api/soHocPhi'
import WorkDialog from '../../components/ui/WorkDialog'
import ApiState from '../../components/ui/ApiState'
import StatusBadge from '../../components/ui/StatusBadge'
import { useApiData } from '../../hooks/useApiData'
import { formatDate, formatVND, todayISO } from '../../lib/format'

export const PHIEU = { THU: 'Phiếu thu', HOAN: 'Phiếu hoàn', GIAM: 'Phiếu điều chỉnh giảm' }
const METHODS: Record<string, string> = { TIEN_MAT: 'Tiền mặt', CHUYEN_KHOAN: 'Chuyển khoản' }
export function TrangThaiThu({ state, late }: { state: string; late: boolean }) {
    const names: Record<string, string> = {
        DA_THANH_TOAN: 'Đã tất toán', MOT_PHAN: 'Đã đóng một phần', CHUA_THANH_TOAN: 'Chưa thanh toán', CAN_DOI_CHIEU: 'Cần đối chiếu',
    }
    return <div className="signature-fee-badges">
        <StatusBadge tone={state === 'DA_THANH_TOAN' ? 'success' : state === 'MOT_PHAN' ? 'info' : 'neutral'}>{names[state] ?? state}</StatusBadge>
        {late && <StatusBadge tone="danger">Quá hạn</StatusBadge>}
    </div>
}

export default function ChiTietHocPhi({ id, parent = false, onClose, onSaved }: {
    id: string; parent?: boolean; onClose: () => void; onSaved?: () => void
}) {
    const load = useCallback(() => chiTiet(id, parent), [id, parent])
    const result = useApiData(load, true)
    const [action, setAction] = useState<{ loai: Loai; origin?: ChungTu; lesson?: DieuChinh }>()
    const [print, setPrint] = useState<ChungTu>()
    const [busy, setBusy] = useState(false)
    const info = result.data
    const bill = info?.hoaDon
    const title = print ? PHIEU[print.loai] : action ? PHIEU[action.loai] : 'Chi tiết hóa đơn'
    return <WorkDialog drawer title={title} onClose={onClose} busy={busy}>
        {!info || !bill ? <ApiState {...result} /> : print ? <Receipt info={info} item={print} onBack={() => setPrint(undefined)} />
            : <div className="ax-flow-form">
                <section className="signature-session-facts">
                    <strong>{bill.tenHocVien} · {bill.tenLop}</strong>
                    <span>Kỳ {bill.kyHocPhi} · Hạn đóng {formatDate(bill.hanDong)}</span>
                    <TrangThaiThu state={bill.thanhToan} late={bill.quaHan} />
                    <dl className="signature-fee-totals">
                        <div><dt>Học phí gốc</dt><dd>{formatVND(bill.soTien)}</dd></div>
                        <div><dt>Miễn giảm</dt><dd>{formatVND(bill.mienGiam)}</dd></div>
                        <div><dt>Đã đóng ròng</dt><dd>{formatVND(bill.daDong)}</dd></div>
                        <div><dt>Còn phải đóng</dt><dd>{formatVND(bill.conNo)}</dd></div>
                    </dl>
                </section>
                {result.error && <p className="form-error" role="alert">{result.error}</p>}
                {action ? <RecordForm info={info} loai={action.loai} origin={action.origin} lesson={action.lesson}
                    onBusy={setBusy} onBack={() => setAction(undefined)} onSaved={doc => {
                        setAction(undefined); setPrint(doc); result.retry(); onSaved?.()
                    }} /> : <>
                    {!parent && bill.conNo > 0 && bill.thanhToan !== 'CAN_DOI_CHIEU' && <div className="ax-toolbar">
                        <button className="ax-btn" onClick={() => setAction({ loai: 'THU' })}>Ghi nhận thu</button>
                        <button className="ax-btn ax-btn-outline" onClick={() => setAction({ loai: 'GIAM' })}>Miễn giảm</button>
                    </div>}
                    {!parent && !!info.buoiCanDieuChinh.length && <section>
                        <h3>Buổi hủy chưa học bù</h3>
                        <ul className="signature-fee-history">{info.buoiCanDieuChinh.map(lesson => <li key={lesson.id}>
                            <span>{formatDate(lesson.ngayHoc)} · {formatVND(lesson.donGia)}</span>
                            <button className="ax-btn ax-btn-outline" onClick={() => setAction({ loai: 'GIAM', lesson })}>Xác nhận giảm học phí</button>
                        </li>)}</ul>
                    </section>}
                    <section>
                        <h3>Lịch sử giao dịch</h3>
                        {!info.chungTu.length && <p className="ax-sub">{bill.daDong > 0 ? 'Số đã đóng từ dữ liệu lịch sử. Chưa có chứng từ trong EduNest.' : 'Chưa có giao dịch.'}</p>}
                        <ul className="signature-fee-history">{info.chungTu.map(doc => <li key={doc.id}>
                            <div><strong>{PHIEU[doc.loai]} · {formatVND(doc.soTien)}</strong>
                                <small>{formatDate(doc.ngayGiaoDich)} · {doc.maChungTu}</small></div>
                            <div className="btn-group">
                                <button className="ax-btn ax-btn-outline" onClick={() => setPrint(doc)}>Xem phiếu</button>
                                {!parent && doc.conHoan > 0 && <button className="ax-btn ax-btn-outline"
                                    onClick={() => setAction({ loai: 'HOAN', origin: doc })}>Hoàn tiền</button>}
                            </div>
                        </li>)}</ul>
                    </section>
                </>}
            </div>}
    </WorkDialog>
}

function RecordForm({ info, loai, origin, lesson, onBusy, onBack, onSaved }: {
    info: ChiTiet; loai: Loai; origin?: ChungTu; lesson?: DieuChinh
    onBusy: (busy: boolean) => void; onBack: () => void; onSaved: (doc: ChungTu) => void
}) {
    const [amount, setAmount] = useState(String(lesson?.donGia ?? origin?.conHoan ?? (loai === 'THU' ? info.hoaDon.conNo : '')))
    const [date, setDate] = useState(todayISO)
    const [method, setMethod] = useState(origin?.phuongThuc && METHODS[origin.phuongThuc] ? origin.phuongThuc : 'CHUYEN_KHOAN')
    const [reason, setReason] = useState('')
    const [paired, setPaired] = useState('')
    const [cancelledLesson, setCancelledLesson] = useState('')
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const [prior, setPrior] = useState<{ shape: string; id: string }>()
    async function submit(event: FormEvent) {
        event.preventDefault()
        if (busy) return
        const body = { loai, soTien: amount, ngay: date, phuongThuc: loai === 'GIAM' ? null : method,
            lyDo: reason, giaoDichGoc: origin?.id ?? null, buoiGocId: lesson?.id ?? (cancelledLesson || null), giamKem: paired || null }
        const shape = JSON.stringify(body)
        const id = prior?.shape === shape ? prior.id : crypto.randomUUID()
        setPrior({ shape, id }); setBusy(true); onBusy(true); setError('')
        try { onSaved(await ghiGiaoDich(info.hoaDon.id, { ...body, requestId: id } satisfies ButToan)) }
        catch (failure) { setError(failure instanceof Error ? failure.message : 'Không ghi được giao dịch.') }
        finally { setBusy(false); onBusy(false) }
    }
    return <form className="ax-flow-form" onSubmit={submit}>
        <label className="field">Số tiền (VNĐ)<input required inputMode="numeric" type="number" min="1" step="1"
            value={amount} onChange={e => setAmount(e.target.value)} readOnly={!!lesson} disabled={busy} /></label>
        <label className="field">Ngày giao dịch<input required type="date" max={todayISO()} value={date}
            onChange={e => setDate(e.target.value)} disabled={busy} /></label>
        {loai !== 'GIAM' && <label className="field">Phương thức<select value={method} onChange={e => setMethod(e.target.value)} disabled={busy}>
            {Object.entries(METHODS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select></label>}
        {loai === 'HOAN' && <>
            <p className="ax-sub">Hoàn từ phiếu {origin?.maChungTu}. Hoàn tiền làm tăng dư nợ trừ khi có điều chỉnh giảm.</p>
            <label className="field">Giảm nghĩa vụ kèm theo (VNĐ)<input inputMode="numeric" type="number" min="1" step="1"
                value={paired} onChange={e => setPaired(e.target.value)} disabled={busy || !!cancelledLesson} /></label>
            {!!info.buoiCanDieuChinh.length && <label className="field">Điều chỉnh do hủy buổi
                <select disabled={busy} value={cancelledLesson} onChange={e => {
                    const chosen = info.buoiCanDieuChinh.find(row => row.id === e.target.value)
                    setCancelledLesson(e.target.value); setPaired(chosen ? String(chosen.donGia) : '')
                }}>
                    <option value="">Chọn nếu hoàn cho buổi hủy</option>
                    {info.buoiCanDieuChinh.map(row => <option key={row.id} value={row.id}>{formatDate(row.ngayHoc)} · {formatVND(row.donGia)}</option>)}
                </select>
            </label>}
        </>}
        <label className="field">Lý do hoặc ghi chú<textarea maxLength={300} required={loai !== 'THU' || date !== todayISO()}
            value={reason} onChange={e => setReason(e.target.value)} disabled={busy} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <footer className="ax-dialog-actions">
            <button type="button" className="ax-btn ax-btn-outline" disabled={busy} onClick={onBack}>Quay lại</button>
            <button type="submit" className="ax-btn" disabled={busy}>{busy ? 'Đang ghi sổ…' : 'Xác nhận giao dịch'}</button>
        </footer>
    </form>
}

function Receipt({ info, item, onBack }: { info: ChiTiet; item: ChungTu; onBack: () => void }) {
    return <div className="ax-flow-form">
        <article className="signature-receipt">
            <p>{info.trungTam}</p><h3>{PHIEU[item.loai]}</h3>
            <dl className="signature-fee-totals">
                <div><dt>Mã chứng từ</dt><dd>{item.maChungTu}</dd></div>
                <div><dt>Ngày giao dịch</dt><dd>{formatDate(item.ngayGiaoDich)}</dd></div>
                <div><dt>Học viên</dt><dd>{info.hoaDon.tenHocVien}</dd></div>
                <div><dt>Lớp và kỳ thu</dt><dd>{info.hoaDon.tenLop} · {info.hoaDon.kyHocPhi}</dd></div>
                <div><dt>Số tiền</dt><dd>{formatVND(item.soTien)}</dd></div>
                {item.phuongThuc && <div><dt>Phương thức</dt><dd>{METHODS[item.phuongThuc] ?? 'Không có trong nguồn đối chiếu'}</dd></div>}
            </dl>
        </article>
        <footer className="ax-dialog-actions">
            <button className="ax-btn ax-btn-outline" onClick={onBack}>Về hóa đơn</button>
            <button className="ax-btn" onClick={() => window.print()}><Printer size={16} /> In phiếu</button>
        </footer>
    </div>
}

