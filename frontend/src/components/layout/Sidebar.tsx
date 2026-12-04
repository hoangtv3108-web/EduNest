import { NavLink } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import { useSession } from '../../hooks/useSession'
import { rutGonId } from '../../lib/format'
import { navChoVaiTro } from './nav'

interface SidebarProps {
    collapsed: boolean
    onToggle: () => void
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
    const s = useSession()
    const items = navChoVaiTro(s.role)

    return (
        <aside className="ax-sidebar" aria-label="Menu chính">
            <div className="ax-brand">
                <span className="ax-brand-logo" aria-hidden="true">e</span>
                <span className="ax-label ax-brand-name">EduNest</span>
            </div>

            <div className="ax-tenant" title={s.tenantName}>
                <span className="ax-label ax-tenant-eyebrow">Không gian làm việc</span>
                <span className="ax-label ax-tenant-name">{s.tenantName}</span>
                <span className="ax-label ax-tenant-meta">
                    {s.tenantCode && <>{s.tenantCode} · </>}
                    <span title={s.tenantId}>{rutGonId(s.tenantId)}</span>
                </span>
            </div>

            <nav className="ax-nav">
                <p className="ax-nav-title ax-label">Quản lý trung tâm</p>
                <ul>
                    {items.map((it) => (
                        <li key={it.to}>
                            <NavLink to={it.to} end={it.end} className={({ isActive }) => `ax-nav-link${isActive ? ' is-active' : ''}`} title={it.label}>
                                <it.icon size={18} aria-hidden="true" />
                                <span className="ax-label">{it.label}</span>
                            </NavLink>
                        </li>
                    ))}
                </ul>
                {s.role === 'ADMIN' && (
                    <>
                        <p className="ax-nav-title ax-label">Hệ thống</p>
                        <ul>
                            <li>
                                <NavLink to="/legacy" className="ax-nav-link" title="Giao diện cũ, đầy đủ chức năng">
                                    <ExternalLink size={18} aria-hidden="true" />
                                    <span className="ax-label">Giao diện cũ (đầy đủ)</span>
                                </NavLink>
                            </li>
                        </ul>
                    </>
                )}
            </nav>

            <div className="ax-sidebar-promo ax-label">
                <strong>Trung tâm luôn trong tầm tay</strong>
                <span>Dữ liệu riêng biệt. Vận hành an tâm.</span>
            </div>

            <div className="ax-sidebar-foot">
                <span className={`ax-conn ${s.isDemo ? 'is-demo' : 'is-live'}`}>
                    <span className="ax-dot" aria-hidden="true" />
                    <span className="ax-label">{s.isDemo ? 'Dữ liệu demo' : 'Đã kết nối'}</span>
                </span>
                <button type="button" className="ax-icon-btn ax-only-desktop" onClick={onToggle} aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}>
                    {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
                </button>
            </div>
        </aside>
    )
}
