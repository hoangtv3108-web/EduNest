import { NavLink } from 'react-router-dom'
import { Building2, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import type { VaiTro } from '../../types'
import Brand from '../Brand'
import { navChoVaiTro, TRANG_CHU } from './nav'

export default function Sidebar({ role, tenantName, collapsed = false, onToggle, onClose }: {
    role: VaiTro
    tenantName: string
    collapsed?: boolean
    onToggle?: () => void
    onClose?: () => void
}) {
    const items = navChoVaiTro(role)
    const groups = [...new Set(items.map((item) => item.group))]
    return (
        <aside className="ax-sidebar" aria-label="Menu chính">
            <Brand to={TRANG_CHU[role]} />
            <div className="ax-tenant" title={tenantName}>
                <span className="ax-tenant-icon tone-primary"><Building2 aria-hidden="true" size={16} /></span>
                <div className="ax-tenant-copy">
                    <strong className="ax-tenant-name">{tenantName}</strong>
                    <small>Trung tâm hiện tại</small>
                </div>
            </div>
            <nav className="ax-nav" aria-label="Điều hướng nghiệp vụ">
                {groups.map((group) => (
                    <section key={group} aria-label={group}>
                        <p className="ax-nav-title ax-label" aria-hidden="true">{group}</p>
                        <ul>{items.filter((item) => item.group === group).map((item) => (
                            <li key={item.to}>
                                <NavLink to={item.to} end title={item.label} aria-label={item.label}
                                    className={({ isActive }) => `ax-nav-link${isActive ? ' is-active' : ''}`} onClick={onClose}>
                                    <item.icon size={17} aria-hidden="true" />
                                    <span className="ax-label">{item.label}</span>
                                </NavLink>
                            </li>
                        ))}</ul>
                    </section>
                ))}
            </nav>
            <div className="ax-sidebar-foot">
                <button type="button" className="ax-icon-btn" onClick={onClose ?? onToggle}
                    title={onClose ? 'Đóng menu' : collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
                    aria-label={onClose ? 'Đóng menu' : collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}>
                    {onClose ? <X size={18} /> : collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
                </button>
            </div>
        </aside>
    )
}
