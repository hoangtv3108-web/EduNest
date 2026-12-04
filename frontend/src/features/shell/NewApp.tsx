import { Route, Routes } from 'react-router-dom'
import AppShell, { TrangChuTheoVaiTro } from '../../components/layout/AppShell'
import KiemToanPage from '../audit/KiemToanPage'
import LopHocPage from '../classes/LopHocPage'
import DashboardAdmin from '../dashboard/DashboardPage'
import { ConDiemDanhPage, ConHocPhiPage } from '../parent/PhuHuynhPages'
import NhacNoPage from '../reminders/NhacNoPage'
import BaoCaoPage from '../reports/BaoCaoPage'
import HocVienPage from '../students/HocVienPage'
import { DiemDanhNhanhPage, LichLopPage } from '../teacher/GiaoVienPages'
import HocPhiPage from '../tuition/HocPhiPage'

/** Toàn bộ giao diện mới nằm sau một lần tải động (lazy) để bản thật không phải tải Recharts/mock. */
export default function NewApp() {
    return (
        <Routes>
            <Route element={<AppShell />}>
                <Route index element={<TrangChuTheoVaiTro admin={<DashboardAdmin />} />} />
                <Route path="hoc-vien" element={<HocVienPage />} />
                <Route path="lop-hoc" element={<LopHocPage />} />
                <Route path="hoc-phi" element={<HocPhiPage />} />
                <Route path="nhac-no" element={<NhacNoPage />} />
                <Route path="bao-cao" element={<BaoCaoPage />} />
                <Route path="kiem-toan" element={<KiemToanPage />} />
                <Route path="lich-lop" element={<LichLopPage />} />
                <Route path="diem-danh" element={<DiemDanhNhanhPage />} />
                <Route path="con/diem-danh" element={<ConDiemDanhPage />} />
                <Route path="con/hoc-phi" element={<ConHocPhiPage />} />
            </Route>
        </Routes>
    )
}
