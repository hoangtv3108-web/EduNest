import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useSession } from '../../hooks/useSession'
import { DemoProvider } from '../../mock/DemoContext'
import '../../styles/architect.css'
import Header from './Header'
import { TRANG_CHU } from './nav'
import Sidebar from './Sidebar'

function Khung() {
    const [collapsed, setCollapsed] = useState(false)
    const [mobileOpen, setMobileOpen] = useState(false)
    const { pathname } = useLocation()

    useEffect(() => setMobileOpen(false), [pathname])

    return (
        <div className={`ax-shell${collapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-mobile-open' : ''}`}>
            <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
            {mobileOpen && <div className="ax-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />}
            <div className="ax-main">
                <Header onOpenMobile={() => setMobileOpen(true)} />
                <main className="ax-content">
                    <Outlet />
                </main>
            </div>
        </div>
    )
}

export default function AppShell() {
    return (
        <DemoProvider>
            <Khung />
        </DemoProvider>
    )
}

/** Trang chủ theo vai trò: Admin có Tổng quan, các vai trò khác vào màn hình chính của mình. */
export function TrangChuTheoVaiTro({ admin }: { admin: JSX.Element }) {
    const { role } = useSession()
    return role === 'ADMIN' ? admin : <Navigate to={TRANG_CHU[role]} replace />
}