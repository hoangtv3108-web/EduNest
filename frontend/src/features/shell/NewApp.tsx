import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from '../../components/layout/AppShell'
import { TRANG_CHU } from '../../components/layout/nav'
import AuthLayout from '../../components/AuthLayout'
import { useSession } from '../../hooks/useSession'

const DashboardAdmin = lazy(() => import('../dashboard/DashboardPage'))
const HocVienPage = lazy(() => import('../students/HocVienPage'))
const LopHocPage = lazy(() => import('../classes/LopHocPage'))
const CalendarPage = lazy(() => import('../classes/CalendarPage'))
const HocPhiPage = lazy(() => import('../tuition/HocPhiPage'))
const NotificationCenter = lazy(() => import('../reminders/NotificationCenter'))
const TaiKhoanPage = lazy(() => import('../accounts/TaiKhoanPage'))
const BaoCaoAuditTab = lazy(() => import('../../pages/BaoCaoAuditTab'))
const LichLopPage = lazy(() => import('../teacher/GiaoVienPages').then(m => ({ default: m.LichLopPage })))
const DiemDanhNhanhPage = lazy(() => import('../teacher/GiaoVienPages').then(m => ({ default: m.DiemDanhNhanhPage })))
const ConDiemDanhPage = lazy(() => import('../parent/PhuHuynhPages').then(m => ({ default: m.ConDiemDanhPage })))
const ConLichPage = lazy(() => import('../parent/PhuHuynhPages').then(m => ({ default: m.ConLichPage })))
const ConHocPhiPage = lazy(() => import('../parent/PhuHuynhPages').then(m => ({ default: m.ConHocPhiPage })))

export default function NewApp() {
    const { role, logout, tenantId, subject } = useSession()
    if (!role) return <AuthLayout title="Quyền truy cập" subtitle="Tài khoản này chưa được cấp vai trò EduNest." footer={null}>
        <button type="button" onClick={logout}>Đăng xuất</button>
    </AuthLayout>
    return (
        <Routes>
                <Route element={<AppShell key={JSON.stringify([tenantId, subject, role])} role={role} />}>
                    {role === 'ADMIN' && <>
                        <Route index element={<DashboardAdmin />} />
                        <Route path="hoc-vien" element={<HocVienPage />} />
                        <Route path="lop-hoc" element={<LopHocPage />} />
                        <Route path="lich-hoc" element={<CalendarPage />} />
                        <Route path="hoc-phi" element={<HocPhiPage />} />
                        <Route path="nhac-no" element={<NotificationCenter />} />
                        <Route path="tai-khoan" element={<TaiKhoanPage />} />
                        <Route path="bao-cao" element={<BaoCaoAuditTab key="bao-cao" section="bao-cao" />} />
                        <Route path="kiem-toan" element={<BaoCaoAuditTab key="audit" section="audit" />} />
                    </>}
                    {role !== 'PARENT' && <Route path="diem-danh" element={<DiemDanhNhanhPage />} />}
                    {role === 'TEACHER' && <Route path="lich-lop" element={<LichLopPage />} />}
                    {role === 'PARENT' && <>
                        <Route path="con/diem-danh" element={<ConDiemDanhPage />} />
                        <Route path="con/lich" element={<ConLichPage />} />
                        <Route path="con/hoc-phi" element={<ConHocPhiPage />} />
                    </>}
                    <Route path="*" element={<Navigate to={TRANG_CHU[role]} replace />} />
                </Route>
        </Routes>
    )
}
