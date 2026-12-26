import { useRef, useState } from 'react'
import { Bell, ChevronDown, LogOut, Menu } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useSession } from '../../hooks/useSession'
import { rutGonId } from '../../lib/format'
import type { TongQuan } from '../../api/portalApi'
import type { VaiTro } from '../../types'
import { NHAN_VAI_TRO, navChoVaiTro } from './nav'

export default function Header({ role, tenantName, accountName, chiSo, loiThongBao, mobileOpen, onOpenMobile }: {
    role: VaiTro
    tenantName: string
    accountName?: string | null
    chiSo?: TongQuan['chiSo']
    loiThongBao?: string
    mobileOpen: boolean
    onOpenMobile: () => void
}) {
    const s = useSession()
    const userName = accountName || s.userName
    const { pathname } = useLocation()
    const item = navChoVaiTro(role).find(nav => nav.to === pathname)
    const [popup, setPopup] = useState<'alerts' | 'profile' | null>(null)
    const alertsTrigger = useRef<HTMLButtonElement>(null)
    const profileTrigger = useRef<HTMLButtonElement>(null)
    const notificationCount = chiSo ? chiSo.soQuaHan + chiSo.soNhacLoi : 0
    const initials = userName.trim().split(/\s+/).slice(-2).map(part => part[0]).join('').toLocaleUpperCase('vi-VN')

    return (
        <header className="ax-header">
            <button type="button" className="ax-icon-btn ax-only-mobile" onClick={onOpenMobile}
                aria-label="Mở menu" aria-controls="mobile-navigation" aria-expanded={mobileOpen}>
                <Menu size={20} />
            </button>
            <div className="ax-header-context">
                <span>{item?.group}</span><strong title={tenantName}>{tenantName}</strong>
            </div>
            <div className="ax-header-right" onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) setPopup(null)
            }} onKeyDown={event => {
                if (event.key !== 'Escape' || !popup) return
                const trigger = popup === 'alerts' ? alertsTrigger : profileTrigger
                setPopup(null)
                trigger.current?.focus()
            }}>
                {role === 'ADMIN' && (
                    <div className="ax-pop-wrap">
                        <button ref={alertsTrigger} type="button" className="ax-icon-btn" title="Thông báo"
                            aria-label={`Thông báo${notificationCount ? `, ${notificationCount} mục cần xử lý` : ''}`}
                            aria-expanded={popup === 'alerts'} aria-controls={popup === 'alerts' ? 'header-alerts' : undefined}
                            onClick={() => setPopup(popup === 'alerts' ? null : 'alerts')}>
                            <Bell size={19} aria-hidden="true" />
                            {notificationCount > 0 && <span className="ax-bell-count" aria-hidden="true">{notificationCount}</span>}
                        </button>
                        {popup === 'alerts' && (
                            <section className="ax-pop" id="header-alerts" aria-label="Thông báo">
                                <p className="ax-pop-title">Thông báo</p>
                                {chiSo && notificationCount > 0 ? <ul>
                                    {chiSo.soQuaHan > 0 && <li><Link to="/app/hoc-phi">{chiSo.soQuaHan} hóa đơn quá hạn</Link></li>}
                                    {chiSo.soNhacLoi > 0 && <li><Link to="/app/nhac-no">{chiSo.soNhacLoi} lượt gửi nhắc phí lỗi</Link></li>}
                                </ul> : <p className="ax-pop-empty">{loiThongBao ?? (chiSo ? 'Không có thông báo.' : 'Đang tải thông báo…')}</p>}
                            </section>
                        )}
                    </div>
                )}
                <div className="ax-pop-wrap">
                    <button ref={profileTrigger} type="button" className="ax-user-btn" aria-label={`Tài khoản ${userName}`}
                        aria-expanded={popup === 'profile'} aria-controls={popup === 'profile' ? 'header-profile' : undefined}
                        onClick={() => setPopup(popup === 'profile' ? null : 'profile')}>
                        <span className="ax-avatar" aria-hidden="true">{initials || '?'}</span>
                        <span className="ax-user-text"><strong>{userName}</strong><small>{NHAN_VAI_TRO[role]}</small></span>
                        <ChevronDown size={13} aria-hidden="true" />
                    </button>
                    {popup === 'profile' && (
                        <section className="ax-pop" id="header-profile" aria-label="Tài khoản">
                            <p className="ax-pop-title">Tài khoản</p>
                            <dl className="ax-pop-dl">
                                <dt>Họ tên</dt><dd>{userName || '—'}</dd>
                                <dt>Vai trò</dt><dd>{NHAN_VAI_TRO[role]}</dd>
                                <dt>Trung tâm</dt><dd>{tenantName}</dd>
                                <dt>Mã tenant</dt><dd title={s.tenantId}>{rutGonId(s.tenantId) || '—'}</dd>
                            </dl>
                            <button type="button" className="ax-btn ax-btn-ghost" style={{ marginTop: 12 }} onClick={s.logout}>
                                <LogOut size={16} aria-hidden="true" /> Đăng xuất
                            </button>
                        </section>
                    )}
                </div>
            </div>
        </header>
    )
}
