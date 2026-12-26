import { BellRing, CalendarCheck, CircleAlert, Download, Receipt, RotateCw, Wallet } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/layout/PageHeader'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { LoadingState } from '../components/ui/ApiState'
import { formatVND, todayISO } from '../lib/format'
import KpiCard from '../components/ui/KpiCard'
import { useCallback, useEffect, useState } from 'react'
import {
    layBaoCaoDoanhThu,
    layBaoCaoChuyenCan,
    layAuditLog,
    chayThuNhacNo,
    layLichSuNhacNo,
    xuatExcelDoanhThu,
    xuatAuditLog,
} from '../api/giaiDoan3Api'

const HANH_DONG_LABEL = {
    XAC_NHAN_NOP_HOC_PHI: 'Xác nhận nộp học phí',
    HUY_XAC_NHAN_NOP_HOC_PHI: 'Hủy xác nhận nộp học phí',
    PHAT_SINH_HOA_DON: 'Phát sinh hóa đơn',
    SUA_HOA_DON_HOC_PHI: 'Sửa hóa đơn học phí',
    SUA_HOC_PHI_MOI_BUOI: 'Sửa học phí mỗi buổi',
    GHI_DIEM_DANH: 'Điểm danh buổi học',
    SUA_DIEM_DANH: 'Sửa điểm danh',
    XUAT_BAO_CAO_HOC_PHI: 'Xuất báo cáo học phí',
    XUAT_NHAT_KY_KIEM_TOAN: 'Xuất nhật ký kiểm toán',
}

const DOI_TUONG_LABEL = { HOA_DON: 'Hóa đơn', DIEM_DANH: 'Điểm danh', BUOI_HOC: 'Buổi học', LOP: 'Lớp học', BAO_CAO: 'Báo cáo' }

const VAI_TRO_LABEL = { CENTER_ADMIN: 'Quản trị', TEACHER: 'Giáo viên', PARENT: 'Phụ huynh' }

const TRANG_THAI_NHAC = {
    DA_GUI: { label: 'Đã gửi', cls: 'badge-success' },
    DANG_GUI: { label: 'Đang gửi', cls: 'badge-info' },
    LOI: { label: 'Lỗi', cls: 'badge-danger' },
}

const KENH_LABEL = { EMAIL: 'Email', ZALO_ZNS: 'Zalo ZNS' }

const FIELD_LABEL = {
    trangThai: 'trạng thái',
    soTien: 'số tiền',
    soBuoi: 'số buổi',
    hanDong: 'hạn đóng',
    ngayThanhToan: 'ngày thanh toán',
    ghiChu: 'ghi chú',
    kyHocPhi: 'kỳ',
    thang: 'tháng',
    dinhDang: 'định dạng',
    soBanGhi: 'số bản ghi',
    soDong: 'số dòng',
}

const tien = (v) => v == null ? '—' : formatVND(v)

const thangHienTai = () => todayISO().slice(0, 7)

const gio = (iso) =>
    iso ? new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '-'

const hienGiaTri = (k, v) => {
    if (v === null || v === undefined || v === '') return '—'
    if (k === 'soTien') return tien(v)
    return String(v)
}

/** Tóm tắt thay đổi cũ -> mới thành một dòng dễ đọc. */
function tomTat(cu, moi) {
    if (Array.isArray(moi)) return `${moi.length} học viên được điểm danh`
    if (cu && moi && typeof cu === 'object' && typeof moi === 'object') {
        const diff = Object.keys(moi)
            .filter((k) => JSON.stringify(cu[k]) !== JSON.stringify(moi[k]))
            .map((k) => `${FIELD_LABEL[k] ?? k}: ${hienGiaTri(k, cu[k])} → ${hienGiaTri(k, moi[k])}`)
        return diff.length ? diff.join('; ') : 'Không đổi'
    }
    if (moi && typeof moi === 'object') {
        return Object.entries(moi)
            .filter(([k]) => FIELD_LABEL[k] || k === 'soHoaDonMoi')
            .map(([k, v]) => `${k === 'soHoaDonMoi' ? 'số hóa đơn mới' : FIELD_LABEL[k]}: ${hienGiaTri(k, v)}`)
            .join('; ')
    }
    return '-'
}

function AuditValues({ before, after }) {
    const structured = [before, after].every(value => value == null || (typeof value === 'object' && !Array.isArray(value)))
    const fields = structured ? [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])] : []
    return <div className="ax-audit-diff">
        {[['Trước', 'danger', before], ['Sau', 'success', after]].map(([label, tone, values]) => (
            <div key={label} className={`tone-${tone}`}>
                <strong>{label}</strong>
                {fields.length ? <dl>{fields.map(field => {
                    const changed = JSON.stringify(before?.[field]) !== JSON.stringify(after?.[field])
                    const value = values?.[field]
                    return <div key={field} className={changed ? 'is-changed' : undefined}>
                        <dt>{FIELD_LABEL[field] ?? field}</dt>
                        <dd>{typeof value === 'object' && value != null ? JSON.stringify(value) : hienGiaTri(field, value)}</dd>
                    </div>
                })}</dl> : <pre>{values == null ? '—' : JSON.stringify(values, null, 2)}</pre>}
            </div>
        ))}
    </div>
}

function TheSoLieu({ nhan, giaTri, phu, tone = 'primary', icon = Receipt }) {
    return <KpiCard label={nhan} value={giaTri} hint={phu} tone={tone} icon={icon} />
}

export default function BaoCaoAuditTab({ section }) {
    const showReport = section === 'bao-cao'
    const showReminder = section === 'nhac'
    const showAudit = section === 'audit'
    const [params, setParams] = useSearchParams()
    const thang = params.get('thang') ?? thangHienTai()
    const setThang = value => setParams(current => {
        const next = new URLSearchParams(current)
        next.set('thang', value)
        return next
    }, { replace: true, preventScrollReset: true })
    const [doanhThu, setDoanhThu] = useState(null)
    const [chuyenCan, setChuyenCan] = useState(null)
    const [loiBaoCao, setLoiBaoCao] = useState('')

    const [nhac, setNhac] = useState(null)
    const [loiNhac, setLoiNhac] = useState('')
    const [ketQuaNhac, setKetQuaNhac] = useState('')
    const [confirmReminder, setConfirmReminder] = useState(false)
    const [dangChayNhac, setDangChayNhac] = useState(false)

    const [hanhDong, setHanhDong] = useState('')
    const [tuNgay, setTuNgay] = useState('')
    const [denNgay, setDenNgay] = useState('')
    const [trang, setTrang] = useState(0)
    const [audit, setAudit] = useState(null)
    const [loiAudit, setLoiAudit] = useState('')

    const [bom, setBom] = useState(false)
    const [dangXuat, setDangXuat] = useState(false)
    const [thongBaoXuat, setThongBaoXuat] = useState('')

    const thongBaoLoi = (e) =>
        e.status === 403 ? 'Chỉ Quản trị trung tâm mới xem được mục này' : e.message

    const [lanTaiBaoCao, setLanTaiBaoCao] = useState(0)
    const [lanTaiAudit, setLanTaiAudit] = useState(0)
    const taiAudit = useCallback(() => setLanTaiAudit(n => n + 1), [])

    useEffect(() => {
        if (!showReport || !thang) return
        let current = true
        setDoanhThu(null)
        setChuyenCan(null)
        setLoiBaoCao('')
        Promise.all([layBaoCaoDoanhThu(thang), layBaoCaoChuyenCan(thang)])
            .then(([dt, cc]) => {
                if (!current) return
                setDoanhThu(dt)
                setChuyenCan(cc)
            })
            .catch(e => { if (current) setLoiBaoCao(thongBaoLoi(e)) })
        return () => { current = false }
    }, [showReport, thang, lanTaiBaoCao])

    useEffect(() => {
        if (!showAudit) return
        let current = true
        setAudit(null)
        setLoiAudit('')
        layAuditLog({ hanhDong, tuNgay, denNgay, page: trang, size: 10 })
            .then(data => { if (current) setAudit(data) })
            .catch(e => { if (current) setLoiAudit(thongBaoLoi(e)) })
        return () => { current = false }
    }, [showAudit, hanhDong, tuNgay, denNgay, trang, lanTaiAudit])

    const taiLichSuNhac = useCallback(() => {
        setNhac(null)
        setLoiNhac('')
        layLichSuNhacNo(20).then(setNhac).catch(e => setLoiNhac(thongBaoLoi(e)))
    }, [])
    useEffect(() => { if (showReminder) taiLichSuNhac() }, [showReminder, taiLichSuNhac])

    const chayNhacNo = async () => {
        setConfirmReminder(false)
        setDangChayNhac(true)
        setKetQuaNhac('')
        try {
            const kq = await chayThuNhacNo()
            setKetQuaNhac(
                `Hóa đơn đến hạn: ${kq.soHoaDonDenHan} | Đã gửi: ${kq.daGui} | Bỏ qua theo điều kiện gửi: ${kq.boQuaDaNhac} | ` +
                `Thiếu thông tin liên lạc: ${kq.boQuaKhongCoLienLac} | Lỗi: ${kq.loi}`,
            )
            taiLichSuNhac()
        } catch (e) {
            setKetQuaNhac(`Lỗi: ${thongBaoLoi(e)}`)
        } finally {
            setDangChayNhac(false)
        }
    }

    const xuatHocPhi = async () => {
        setDangXuat(true)
        setThongBaoXuat('')
        setLoiBaoCao('')
        try {
            const kq = await xuatExcelDoanhThu(thang)
            setThongBaoXuat(`Đã tải ${kq.tenFile}. SHA-256: ${kq.sha256}`)
            taiAudit() // lần xuất cũng được ghi vào nhật ký
        } catch (e) {
            setLoiBaoCao(thongBaoLoi(e))
        } finally {
            setDangXuat(false)
        }
    }

    const xuatNhatKy = async (dinhDang) => {
        setDangXuat(true)
        setThongBaoXuat('')
        setLoiAudit('')
        try {
            const kq = await xuatAuditLog({ dinhDang, bom, hanhDong, tuNgay, denNgay })
            setThongBaoXuat(`Đã tải ${kq.tenFile}. SHA-256: ${kq.sha256}`)
            taiAudit()
        } catch (e) {
            setLoiAudit(thongBaoLoi(e))
        } finally {
            setDangXuat(false)
        }
    }

    const tongTrang = audit ? Math.max(1, Math.ceil(audit.total / audit.size)) : 1

    const title = { 'bao-cao': 'Báo cáo cuối tháng', nhac: 'Nhắc học phí', audit: 'Nhật ký kiểm toán' }[section]
    const description = {
        'bao-cao': 'Theo dõi học phí và chuyên cần theo kỳ báo cáo.',
        nhac: 'Theo dõi kết quả gửi qua Email và Zalo ZNS.',
        audit: 'Tra cứu người thực hiện, hành động và dữ liệu đã thay đổi.',
    }[section]
    return (
        <div className="ax-module">
            <PageHeader crumbs={[{ label: 'Tổng quan', to: '/app' }, { label: title }]}
                title={title} description={description} actions={showReport
                    ? <button className="ax-btn" disabled={dangXuat || !doanhThu || !thang} onClick={xuatHocPhi}>
                        <Download size={16} aria-hidden="true" /> {dangXuat ? 'Đang xuất…' : 'Xuất Excel'}
                    </button>
                    : showReminder
                    ? <button className="ax-btn" disabled={dangChayNhac} onClick={() => setConfirmReminder(true)}>
                        <BellRing size={16} aria-hidden="true" /> {dangChayNhac ? 'Đang quét…' : 'Chạy quét nhắc phí'}
                    </button>
                    : <button className="ax-btn ax-btn-outline" onClick={taiAudit}><RotateCw size={16} aria-hidden="true" /> Làm mới</button>
                } />
            <section className="card">
            {showReport && <div className="sub-header">
                <label className="ax-calendar-filter">Tháng báo cáo <input type="month" value={thang} onChange={e => setThang(e.target.value)} /></label>
            </div>}
            {showReport && !thang && <p className="ax-empty">Chọn tháng để xem báo cáo.</p>}
            {showReport && thongBaoXuat && <p className="notice" role="status">{thongBaoXuat}</p>}

            {showReport && thang && !doanhThu && (loiBaoCao
                ? <div className="form-error" role="alert">{loiBaoCao} <button onClick={() => setLanTaiBaoCao(n => n + 1)}>Thử lại</button></div>
                : <LoadingState />)}
            {doanhThu && loiBaoCao && <p role="alert">{loiBaoCao}</p>}

            {/* ---- 3.1 Doanh thu & học phí ---- */}
            {doanhThu?.thang === thang && (
                <>
                    <h2>Học phí</h2>
                    <div className="ax-kpi-grid">
                        <TheSoLieu nhan="Học phí phát sinh" giaTri={tien(doanhThu.tongHocPhiPhatSinh)}
                            phu={`${doanhThu.soHoaDon} hóa đơn có hạn trong tháng`} />
                        <TheSoLieu nhan="Đã thu" giaTri={tien(doanhThu.tongDaThu)}
                            phu={`${doanhThu.soHoaDonDaThu} hóa đơn · ${doanhThu.tiLeThuPhanTram}% giá trị`} tone="success" icon={Wallet} />
                        <TheSoLieu nhan="Còn nợ" giaTri={tien(doanhThu.tongConNo)}
                            phu={`${doanhThu.soHoaDonConNo} hóa đơn · ${doanhThu.soHoaDonQuaHanChuaThu} quá hạn`} tone="danger" icon={CircleAlert} />
                        <TheSoLieu nhan="Tỉ lệ đóng đúng hạn" giaTri={doanhThu.soHoaDon ? `${doanhThu.tiLeDungHanPhanTram}%` : "—"}
                            phu={`${doanhThu.soHoaDonDungHan}/${doanhThu.soHoaDon} hóa đơn có hạn trong tháng`} tone="info" icon={CalendarCheck} />
                    </div>
                </>
            )}

            {/* ---- 3.2 Chuyên cần ---- */}
            {chuyenCan?.thang === thang && (
                <>
                    <h2>Chuyên cần</h2>
                    <div className="ax-kpi-grid">
                        <TheSoLieu nhan="Số buổi dạy" giaTri={chuyenCan.tongSoBuoiDay}
                            phu={`${chuyenCan.tongSoBuoiDaDiemDanh} buổi đã điểm danh`} icon={CalendarCheck} />
                        <TheSoLieu nhan="Có mặt" giaTri={chuyenCan.tongLuotDiemDanh ? `${chuyenCan.tiLeCoMatPhanTram}%` : "—"}
                            phu={`${chuyenCan.coMat}/${chuyenCan.tongLuotDiemDanh} lượt`} tone="success" icon={CalendarCheck} />
                        <TheSoLieu nhan="Vắng có phép" giaTri={chuyenCan.tongLuotDiemDanh ? `${chuyenCan.tiLeVangCoPhepPhanTram}%` : "—"}
                            phu={`${chuyenCan.vangCoPhep} lượt`} tone="warning" icon={CalendarCheck} />
                        <TheSoLieu nhan="Vắng không phép" giaTri={chuyenCan.tongLuotDiemDanh ? `${chuyenCan.tiLeVangKhongPhepPhanTram}%` : "—"}
                            phu={`${chuyenCan.vangKhongPhep} lượt`} tone="danger" icon={CircleAlert} />
                    </div>
                    <div className="ax-table-scroll" tabIndex={0} role="region" aria-label="Vùng bảng dữ liệu"><table className="data-table">
                        <thead>
                            <tr>
                                <th>Lớp</th>
                                <th>Số buổi dạy</th>
                                <th>Đã điểm danh</th>
                                <th>Có mặt</th>
                                <th>Vắng có phép</th>
                                <th>Vắng không phép</th>
                            </tr>
                        </thead>
                        <tbody>
                            {chuyenCan.theoLop.length === 0 ? (
                                <tr><td colSpan="6" className="muted" style={{ textAlign: 'center' }}>Không có buổi học nào trong tháng này</td></tr>
                            ) : chuyenCan.theoLop.map((l) => (
                                <tr key={l.lopId}>
                                    <td><strong>{l.tenLop}</strong></td>
                                    <td>{l.soBuoiDay}</td>
                                    <td>{l.soBuoiDaDiemDanh}/{l.soBuoiDay}</td>
                                    <td>
                                        {l.soBuoiDaDiemDanh ? <div className="ax-report-meter">
                                            <meter min="0" max="100" value={l.tiLeCoMatPhanTram} aria-label={`Có mặt · ${l.tenLop}`} />
                                            <span>{l.tiLeCoMatPhanTram}% ({l.coMat})</span>
                                        </div> : '—'}
                                    </td>
                                    <td>{l.tiLeVangCoPhepPhanTram}% <span className="muted">({l.vangCoPhep})</span></td>
                                    <td>{l.tiLeVangKhongPhepPhanTram}% <span className="muted">({l.vangKhongPhep})</span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table></div>
                </>
            )}

            {/* ---- 1. Nhắc học phí tự động ---- */}
            {showReminder && <>
            <div className="sub-header"><h2>Lịch sử gửi</h2>
                <button className="ax-btn ax-btn-outline" onClick={taiLichSuNhac}>Làm mới</button>
            </div>
            {ketQuaNhac && <p className={ketQuaNhac.startsWith('Lỗi:') ? 'form-error' : 'notice'} role={ketQuaNhac.startsWith('Lỗi:') ? 'alert' : 'status'}>{ketQuaNhac}</p>}
            {confirmReminder && <ConfirmDialog title="Chạy quét nhắc học phí?"
                description="Hệ thống có thể gửi nhắc học phí qua các kênh đang được cấu hình cho trung tâm."
                onConfirm={chayNhacNo} onCancel={() => setConfirmReminder(false)} />}
            <div className="ax-table-scroll" tabIndex={0} role="region" aria-label="Vùng bảng dữ liệu"><table className="data-table">
                <thead>
                    <tr>
                        <th>Thời gian</th>
                        <th>Học viên</th>
                        <th>Lớp / Kỳ</th>
                        <th>Kênh</th>
                        <th>Người nhận</th>
                        <th>Trạng thái</th>
                    </tr>
                </thead>
                <tbody>
                    {!nhac ? (
                        <tr><td colSpan="6">{loiNhac ? <span role="alert">{loiNhac} <button onClick={taiLichSuNhac}>Thử lại</button></span> : 'Đang tải lịch sử…'}</td></tr>
                    ) : nhac.length === 0 ? (
                        <tr><td colSpan="6" className="muted" style={{ textAlign: 'center' }}>Chưa có lần nhắc nào</td></tr>
                    ) : nhac.map((n) => {
                        const tt = TRANG_THAI_NHAC[n.trangThai] ?? { label: n.trangThai, cls: 'badge-info' }
                        return (
                            <tr key={n.id}>
                                <td>{gio(n.ngayTao)}</td>
                                <td><strong>{n.tenHocVien}</strong></td>
                                <td>{n.tenLop} · {n.kyHocPhi}</td>
                                <td>{KENH_LABEL[n.kenhGui] ?? n.kenhGui}</td>
                                <td>{n.nguoiNhan ?? '-'}</td>
                                <td>
                                    <span className={`badge ${tt.cls}`} title={n.chiTietLoi ?? ''}>{tt.label}</span>
                                </td>
                            </tr>
                        )
                    })}
                </tbody>
            </table></div>

            </>}
            {showAudit && <>
            <h2>Bộ lọc nhật ký</h2>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12, alignItems: 'flex-end' }}>
                <label className="field" style={{ minWidth: 220 }}>
                    <span>Hành động</span>
                    <select value={hanhDong} onChange={(e) => { setHanhDong(e.target.value); setTrang(0) }}>
                        <option value="">Tất cả</option>
                        {Object.entries(HANH_DONG_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                </label>
                <label className="field">
                    <span>Từ ngày</span>
                    <input type="date" value={tuNgay} onChange={(e) => { setTuNgay(e.target.value); setTrang(0) }} />
                </label>
                <label className="field">
                    <span>Đến ngày</span>
                    <input type="date" value={denNgay} onChange={(e) => { setDenNgay(e.target.value); setTrang(0) }} />
                </label>

            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
                <span className="muted">Xuất theo bộ lọc</span>
                <button className="btn-sm secondary" style={{ width: 'auto' }} disabled={dangXuat} onClick={() => xuatNhatKy('csv')}>⬇ CSV (UTF-8)</button>
                <button className="btn-sm secondary" style={{ width: 'auto' }} disabled={dangXuat} onClick={() => xuatNhatKy('json')}>⬇ JSON</button>
                <button className="btn-sm secondary" style={{ width: 'auto' }} disabled={dangXuat} onClick={() => xuatNhatKy('xlsx')}>⬇ Excel</button>
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.85rem' }}>
                    <input type="checkbox" checked={bom} onChange={(e) => setBom(e.target.checked)} />
                    CSV thêm BOM (để bấm đúp mở bằng Excel không lỗi tiếng Việt)
                </label>
            </div>
            {thongBaoXuat && <div className="notice" style={{ marginBottom: 12, wordBreak: 'break-all' }}>{thongBaoXuat}</div>}

            {loiAudit && <div className="form-error">{loiAudit}</div>}

            <div className="ax-table-scroll" tabIndex={0} role="region" aria-label="Vùng bảng dữ liệu"><table className="data-table">
                <thead>
                    <tr>
                        <th>Thời gian</th>
                        <th>Người thực hiện</th>
                        <th>Hành động</th>
                        <th>Đối tượng và thay đổi</th>
                    </tr>
                </thead>
                <tbody>
                    {!audit ? (
                        <tr><td colSpan="4">{loiAudit ? 'Không tải được nhật ký' : 'Đang tải nhật ký…'}</td></tr>
                    ) : audit.items.length === 0 ? (
                        <tr><td colSpan="4" className="muted" style={{ textAlign: 'center' }}>Chưa có thao tác nào được ghi nhận</td></tr>
                    ) : audit.items.map((n) => (
                        <tr key={n.id}>
                            <td style={{ whiteSpace: 'nowrap' }}>{gio(n.thoiGian)}</td>
                            <td>
                                <strong>{n.nguoiThucHienTen ?? 'Không rõ'}</strong>
                                {n.vaiTro && (
                                    <span className="muted"> ({n.vaiTro.split(',').map((r) => VAI_TRO_LABEL[r] ?? r).join(', ')})</span>
                                )}
                            </td>
                            <td><span className="badge badge-info">{HANH_DONG_LABEL[n.hanhDong] ?? n.hanhDong}</span></td>
                            <td>
                                <strong>{DOI_TUONG_LABEL[n.doiTuongLoai] ?? n.doiTuongLoai}</strong>
                                <div className="ax-sub">{tomTat(n.duLieuCu, n.duLieuMoi)}</div>
                                <details>
                                    <summary>Chi tiết thay đổi</summary>
                                    {n.doiTuongId && <small className="ax-sub">Mã đối tượng {n.doiTuongId}</small>}
                                    <AuditValues before={n.duLieuCu} after={n.duLieuMoi} />
                                </details>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table></div>

            {audit && <div style={{ display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'flex-end', marginTop: 12 }}>
                <span className="muted">Tổng {audit.total} bản ghi · Trang {audit.page + 1}/{tongTrang}</span>
                <button className="btn-sm secondary" style={{ width: 'auto' }} disabled={trang === 0}
                    onClick={() => setTrang((t) => Math.max(0, t - 1))}>← Trước</button>
                <button className="btn-sm secondary" style={{ width: 'auto' }} disabled={trang + 1 >= tongTrang}
                    onClick={() => setTrang((t) => t + 1)}>Sau →</button>
            </div>}
            </>}
            </section>
        </div>
    )
}
