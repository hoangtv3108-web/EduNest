import { useMemo, useState } from 'react'
import { Bell, Calendar, LogOut, Menu, Search } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { useSession } from '../../hooks/useSession'
import { rutGonId } from '../../lib/format'
import { KHOA_TRUNG_TAM } from '../../mock/trungTam'
import { useDemo } from '../../mock/DemoContext'
import { tinhDashboard } from '../../services/dashboardService'
import type { VaiTro } from '../../types'
import { NHAN_VAI_TRO } from './nav'

const TEN_KHOA: Record<string, string> = {
    'phap-anh': 'Anh ngữ Pháp Anh',
    'thuy-tien': 'Tin học & Năng khiếu Thủy Tiên',
}

export default function Header({ onOpenMobile }: { onOpenMobile: () => void }) {
    const s = useSession()
    const demo = useDemo()
    const { logout } = useAuth() as { logout: () => void }
    const [moThongBao, setMoThongBao] = useState(false)
    const [moTaiKhoan, setMoTaiKhoan] = useState(false)

    const canhBao = useMemo(() => (s.data ? tinhDashboard(s.data, s.today) : null), [s.data, s.today])
    const soThongBao = canhBao ? canhBao.soQuaHan + canhBao.soNhacLoi : 0

    return (
        <header className="ax-header">
            <button type="button" className="ax-icon-btn ax-only-mobile" onClick={onOpenMobile} aria-label="Mở menu">
                <Menu size={20} />
            </button>

            <label className="ax-search">
                <Search size={15} aria-hidden="true" />
                <input type="search" placeholder="Tìm kiếm..." disabled aria-label="Tìm kiếm nhanh (chưa khả dụng)" />
                <span className="ax-kbd" aria-hidden="true">⌘K</span>
            </label>

            {s.data && (
                <span className="ax-month-pill" aria-label="Kỳ học phí hiện tại">
                    <Calendar size={14} aria-hidden="true" />
                    <span>Tháng {s.data.kyHocPhiHienTai}</span>
                </span>
            )}

            <div className="ax-header-right">
                {s.isDemo && demo && (
                    <div className="ax-demo-switch" role="group" aria-label="Chuyển ngữ cảnh demo">
                        <select
                            aria-label="Trung tâm demo"
                            value={demo.khoa}
                            onChange={(e) => demo.setKhoa(e.target.value)}
                        >
                            {KHOA_TRUNG_TAM.map((k) => (
                                <option key={k} value={k}>{TEN_KHOA[k] ?? k}</option>
                            ))}
                        </select>
                        <select
                            aria-label="Vai trò demo"
                            value={demo.vaiTro}
                            onChange={(e) => demo.setVaiTro(e.target.value as VaiTro)}
                        >
                            {(Object.keys(NHAN_VAI_TRO) as VaiTro[]).map((r) => (
                                <option key={r} value={r}>{NHAN_VAI_TRO[r]}</option>
                            ))}
                        </select>
                    </div>
                )}

                <div className="ax-pop-wrap">
                    <button
                        type="button"
                        className="ax-icon-btn"
                        aria-label={`Thông báo${soThongBao ? `, ${soThongBao} mục cần xử lý` : ''}`}
                        aria-expanded={moThongBao}
                        onClick={() => { setMoThongBao((v) => !v); setMoTaiKhoan(false) }}
                    >
                        <Bell size={18} />
                        {soThongBao > 0 && <span className="ax-bell-count">{soThongBao}</span>}
                    </button>
                    {moThongBao && (
                        <div className="ax-pop" role="dialog" aria-label="Thông báo">
                            <p className="ax-pop-title">Thông báo</p>
                            {canhBao && soThongBao > 0 ? (
                                <ul>
                                    {canhBao.soQuaHan > 0 && <li>{canhBao.soQuaHan} hóa đơn quá hạn chưa thanh toán</li>}
                                    {canhBao.soNhacLoi > 0 && <li>{canhBao.soNhacLoi} lần gửi nhắc nợ bị lỗi, cần gửi lại</li>}
                                </ul>
                            ) : (
                                <p className="ax-pop-empty">Không có thông báo mới.</p>
                            )}
                        </div>
                    )}
                </div>

                <div className="ax-pop-wrap">
                    <button
                        type="button"
                        className="ax-user-btn"
                        aria-expanded={moTaiKhoan}
                        onClick={() => { setMoTaiKhoan((v) => !v); setMoThongBao(false) }}
                    >
                        <span className="ax-avatar" aria-hidden="true">{s.userName.trim().split(' ').pop()?.[0] ?? '?'}</span>
                        <span className="ax-user-text">
                            <strong>{s.userName}</strong>
                            <small>{NHAN_VAI_TRO[s.role]}</small>
                        </span>
                    </button>
                    {moTaiKhoan && (
                        <div className="ax-pop ax-pop-right" role="dialog" aria-label="Tài khoản">
                            <dl className="ax-pop-dl">
                                <dt>Họ tên</dt><dd>{s.userName}</dd>
                                <dt>Vai trò</dt><dd>{NHAN_VAI_TRO[s.role]}</dd>
                                <dt>Trung tâm</dt><dd>{s.tenantName}</dd>
                                <dt>Mã trung tâm</dt><dd>{s.tenantCode || '—'}</dd>
                                <dt>tenant_id</dt><dd title={s.tenantId}>{rutGonId(s.tenantId) || '—'}</dd>
                            </dl>
                            <p className="ax-pop-note">Mã trung tâm do máy chủ cấp qua phiên đăng nhập, không chỉnh sửa trên giao diện.</p>
                            <button type="button" className="ax-btn ax-btn-ghost" onClick={() => logout()}>
                                <LogOut size={16} aria-hidden="true" /> Đăng xuất
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    )
}
