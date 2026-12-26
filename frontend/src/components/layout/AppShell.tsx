import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { layTrungTamHienTai } from '../../api/tenantApi'
import { layTongQuan } from '../../api/portalApi'
import { useApiData } from '../../hooks/useApiData'
import type { VaiTro } from '../../types'
import '../../styles/architect.css'
import '../../styles/workflows.css'
import '../../styles/signature.css'
import ApiState, { LoadingState } from '../ui/ApiState'
import Header from './Header'
import Sidebar from './Sidebar'

type Overview = ReturnType<typeof useApiData<Awaited<ReturnType<typeof layTongQuan>>>>
type Workspace = { tenTrungTam: string; tenNguoiDung?: string | null }

export default function AppShell({ role }: { role: VaiTro }) {
    const tenant = useApiData<Workspace>(layTrungTamHienTai)
    if (!tenant.data) return <main className="app-page"><ApiState error={tenant.error} retry={tenant.retry} /></main>
    return role === 'ADMIN'
        ? <QuanTriShell workspace={tenant.data} />
        : <Khung role={role} workspace={tenant.data} />
}

function QuanTriShell({ workspace }: { workspace: Workspace }) {
    const { pathname } = useLocation()
    const loadOverview = useMemo(() => () => layTongQuan(), [pathname])
    const overview = useApiData(loadOverview)
    return <Khung role="ADMIN" workspace={workspace} overview={overview} />
}

function Khung({ role, workspace, overview }: { role: VaiTro; workspace: Workspace; overview?: Overview }) {
    const { tenTrungTam: tenantName, tenNguoiDung: accountName } = workspace
    const [collapsed, setCollapsed] = useState(false)
    const [mobileOpen, setMobileOpen] = useState(false)
    const drawer = useRef<HTMLDialogElement>(null)
    const { pathname } = useLocation()

    useEffect(() => {
        if (drawer.current?.open) drawer.current.close()
    }, [pathname])
    useEffect(() => {
        if (mobileOpen && !drawer.current?.open) drawer.current?.showModal()
    }, [mobileOpen])
    useEffect(() => {
        const desktop = window.matchMedia?.('(min-width: 1024px)')
        const closeDrawer = () => { if (desktop?.matches) drawer.current?.close() }
        desktop?.addEventListener('change', closeDrawer)
        return () => desktop?.removeEventListener('change', closeDrawer)
    }, [])

    return (
        <div className={`ax-shell${collapsed ? ' is-collapsed' : ''}`}>
            <a className="ax-skip" href="#main-content">Đến nội dung chính</a>
            <Sidebar role={role} tenantName={tenantName} collapsed={collapsed} onToggle={() => setCollapsed(v => !v)} />
            <dialog ref={drawer} className="ax-drawer" id="mobile-navigation" aria-label="Điều hướng"
                onClose={() => setMobileOpen(false)}
                onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
                {mobileOpen && <Sidebar role={role} tenantName={tenantName} onClose={() => drawer.current?.close()} />}
            </dialog>
            <div className="ax-main">
                <Header key={pathname} role={role} tenantName={tenantName} accountName={accountName} chiSo={overview?.data?.chiSo}
                    loiThongBao={overview?.error} mobileOpen={mobileOpen} onOpenMobile={() => setMobileOpen(true)} />
                <main id="main-content" className="ax-content" tabIndex={-1}>
                    <Suspense fallback={<LoadingState />}><Outlet context={{ tenantName, overview }} /></Suspense>
                </main>
            </div>
        </div>
    )
}
