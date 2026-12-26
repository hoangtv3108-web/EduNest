import { lazy, Suspense, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, ClipboardCheck, Download, GraduationCap, Plus, Receipt, Users, Wallet } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import EmptyState from '../../components/ui/EmptyState'
import Card from '../../components/ui/Card'
import DataTable, { type Column } from '../../components/ui/DataTable'
import KpiCard from '../../components/ui/KpiCard'
import ApiState from '../../components/ui/ApiState'
import { layDanhSachHoaDon } from '../../api/giaiDoan2Api'
import { layLichSuNhacNo } from '../../api/giaiDoan3Api'
import type { HoaDonPortal, TongQuan } from '../../api/portalApi'
import { useApiData } from '../../hooks/useApiData'
import { daysUntil, formatDate, formatVND } from '../../lib/format'

import { hoaDonCanChuY, tiLeDongDungHan as tinhTiLeDungHan } from "../../services/dashboardService"

type Nhac = { id: string; tenHocVien: string; kyHocPhi: string; kenhGui: string; ngayTao: string; trangThai: string }
const TRANG_THAI_NHAC: Record<string, string> = { DA_GUI: 'Đã gửi', DANG_GUI: 'Đang gửi', LOI: 'Lỗi' }

const TuitionChart = lazy(() => import('./DashboardCharts').then(module => ({ default: module.TuitionChart })))
const AttendanceChart = lazy(() => import('./DashboardCharts').then(module => ({ default: module.AttendanceChart })))

function moTaHan(soNgay: number): string {
    if (soNgay < 0) return `Quá ${-soNgay} ngày`
    if (soNgay === 0) return 'Hôm nay'
    return `Còn ${soNgay} ngày`
}

export default function DashboardPage() {
    const { overview } = useOutletContext<{
        overview: { data?: TongQuan; error?: string; retry: () => void }
    }>()
    const [months, setMonths] = useState(6)
    const hoaDon = useApiData<HoaDonPortal[]>(layDanhSachHoaDon)
    const nhac = useApiData<Nhac[]>(layLichSuNhacNo)
    const d = overview.data
    if (!d) return <ApiState {...overview} />

    const firstMonth = new Date(Date.UTC(Number(d.homNay.slice(0, 4)), Number(d.homNay.slice(5, 7)) - months, 1)).toISOString().slice(0, 7)
    const revenue = d.thuTheoThang.filter(row => row.nhan >= firstMonth)
    const chiSo = d.chiSo
    const trongThang = d.thuTheoThang.find((row) => row.nhan === d.homNay.slice(0, 7))
    const tiLeDungHan = tinhTiLeDungHan(chiSo)
    const canChuY = hoaDon.data ? hoaDonCanChuY(hoaDon.data.map(row => ({ ...row, soTien: row.conNo ?? row.soTien })), d.homNay) : undefined

    const cotHoaDon: Column<HoaDonPortal>[] = [
        { key: 'hocVien', header: 'Học viên', sort: (r) => r.tenHocVien, cell: (r) => <strong>{r.tenHocVien}</strong> },
        { key: 'lop', header: 'Lớp', sort: (r) => r.tenLop, cell: (r) => r.tenLop },
        { key: 'conLai', header: 'Còn lại', align: 'right', sort: (r) => r.soTien, cell: (r) => formatVND(r.soTien) },
        { key: 'han', header: 'Hạn đóng', sort: (r) => r.hanDong, cell: (r) => (<>{formatDate(r.hanDong)}<small className="ax-sub"> · {moTaHan(daysUntil(r.hanDong, d.homNay))}</small></>) },
        { key: 'tt', header: 'Trạng thái', cell: (r) => <span className={`ax-badge tone-${r.hanDong < d.homNay ? 'danger' : 'warning'}`}>{r.hanDong < d.homNay ? 'Quá hạn' : 'Sắp hạn'}</span> },
    ]
    const cotNhac: Column<Nhac>[] = [
        { key: 'hocVien', header: 'Học viên', cell: (r) => r.tenHocVien },
        { key: 'ky', header: 'Kỳ', cell: (r) => r.kyHocPhi },
        { key: 'kenh', header: 'Kênh', cell: (r) => r.kenhGui === 'ZALO_ZNS' ? 'ZNS (lịch sử)' : r.kenhGui },
        { key: 'tg', header: 'Thời điểm', cell: (r) => new Date(r.ngayTao).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) },
        { key: 'tt', header: 'Trạng thái', cell: (r) => <span className={`ax-badge tone-${r.trangThai === 'DA_GUI' ? 'success' : r.trangThai === 'LOI' ? 'danger' : 'info'}`}>{TRANG_THAI_NHAC[r.trangThai] ?? r.trangThai}</span> },
    ]

    const next = d.lichSapToi
    const attendance = d.lichHomNay.find(row => !row.daDiemDanh)
    return (
        <>
            <PageHeader
                crumbs={[]}
                title="Tổng quan"
                description={formatDate(d.homNay)}
                actions={
                    <>
                        <Link to="/app/bao-cao" className="ax-btn ax-btn-outline">
                            <Download size={15} aria-hidden="true" /> Xuất báo cáo
                        </Link>
                        <Link to="/app/hoc-vien?nhap=1" className="ax-btn ax-btn-primary">
                            <Plus size={15} aria-hidden="true" /> Nhập học viên
                        </Link>
                    </>
                }
            />

            <section className="signature-action-desk" aria-label="Việc cần xử lý">
                <div>
                    <h2>Việc cần xử lý</h2>
                    <p>{next ? `${formatDate(next.ngayHoc)} · ${next.gioBatDau.slice(0, 5)} · ${next.tenLop}` : 'Chưa có buổi học sắp tới.'}</p>
                </div>
                <div className="signature-action-desk-links">
                    {attendance && <Link className="ax-btn" to={`/app/diem-danh?lop=${attendance.lopId ?? ''}&buoi=${attendance.id}`}>
                        <ClipboardCheck size={16} /> Điểm danh hôm nay
                    </Link>}
                    {next && <Link className="ax-btn ax-btn-outline" to={`/app/lich-hoc?ngay=${next.ngayHoc}&buoi=${next.id}`}>Xem buổi sắp tới</Link>}
                    <Link className="ax-btn ax-btn-outline" to="/app/lich-hoc?hoc-bu=1">
                        Cần xếp học bù{typeof d.canHocBu === 'number' && ` · ${d.canHocBu}`}
                    </Link>
                    {chiSo.soQuaHan > 0 && <Link className="ax-btn ax-btn-outline" to="/app/nhac-no">Nhắc học phí quá hạn</Link>}
                </div>
            </section>

            <div className="ax-section-head"><h2>Chỉ số vận hành</h2><span>Tháng {d.homNay.slice(5, 7)}/{d.homNay.slice(0, 4)}</span></div>
            <div className="ax-kpi-grid">
                <KpiCard icon={Users} label="Học viên đang học" value={chiSo.tongHocVien} />
                <KpiCard icon={GraduationCap} label="Lớp đang hoạt động" value={chiSo.soLopMo} />
                <KpiCard
                    icon={Wallet}
                    label="Đã thu trong tháng"
                    value={trongThang ? formatVND(trongThang.daThu) : '—'}
                    hint={tiLeDungHan === null ? undefined : `${tiLeDungHan}% hóa đơn đến hạn đã đóng đúng hạn`}
                />
                <KpiCard
                    icon={Receipt}
                    label="Còn phải thu trong tháng"
                    value={trongThang ? formatVND(trongThang.conNo) : '—'}
                    hint={trongThang ? undefined : 'Tháng này chưa có hóa đơn đến hạn'}
                />
            </div>

            <div className="ax-grid-split">
                <Card title="Tình hình thu học phí" subtitle="Theo tháng đến hạn · VNĐ"
                    actions={<select aria-label="Khoảng thời gian biểu đồ học phí" value={months} onChange={event => setMonths(Number(event.target.value))}>
                        <option value={6}>6 tháng gần nhất</option><option value={3}>3 tháng gần nhất</option>
                    </select>}>
                    {revenue.length ? <div className="ax-chart" role="img" aria-label="Biểu đồ cột học phí đã thu và còn nợ theo tháng">
                        <Suspense fallback={<div style={{ height: 250 }} />}><TuitionChart data={revenue} /></Suspense>
                    </div> : <EmptyState icon={ChartNoAxesCombined} title="Chưa có dữ liệu học phí">Biểu đồ sẽ xuất hiện khi có hóa đơn đến hạn trong khoảng đã chọn.</EmptyState>}
                </Card>

                <Card title="Lịch học hôm nay" subtitle={`${formatDate(d.homNay)} · ${d.lichHomNay.filter(row => row.daDiemDanh).length}/${d.lichHomNay.length} buổi đã điểm danh`}
                    actions={<Link to="/app/lich-hoc" aria-label="Quản lý lịch học"><ArrowUpRight size={18} /></Link>}>
                    {d.lichHomNay.length === 0 ? <EmptyState icon={CalendarDays} title="Hôm nay chưa có buổi học" action={<Link to="/app/lich-hoc">Xem lịch các lớp</Link>} /> :
                        <ul className="ax-schedule-list">
                            {d.lichHomNay.map((b) => (
                                <li key={b.id} className="ax-schedule-item">
                                    <span className="ax-time-badge">{b.gioBatDau.slice(0, 5)}</span>
                                    <div className="ax-schedule-meta">
                                        <strong>{b.tenLop}</strong>
                                        <span>{b.giaoVien ?? 'Chưa phân công'} · {b.daDiemDanh ? 'Có bản ghi điểm danh' : 'Chưa điểm danh'}</span>
                                    </div>
                                    <Link to={`/app/diem-danh?lop=${b.lopId ?? ''}&buoi=${b.id}`} aria-label="Mở điểm danh" title="Điểm danh"><ClipboardCheck size={17} /></Link>
                                </li>
                            ))}
                        </ul>}
                </Card>
            </div>

            <div className="ax-grid-split">
                <Card title="Hóa đơn cần chú ý" subtitle={`${chiSo.soQuaHan} hóa đơn quá hạn`} actions={<Link to="/app/hoc-phi">Xem tất cả →</Link>}>
                    {canChuY ? <DataTable label="Hóa đơn sắp đến hạn hoặc quá hạn" columns={cotHoaDon} rows={canChuY} rowKey={(r) => r.id} empty="Không có hóa đơn cần chú ý" /> : <ApiState {...hoaDon} />}
                </Card>

                <Card title="Tỉ lệ chuyên cần" subtitle="8 tuần gần nhất (%)">
                    {d.chuyenCan.length ? <div className="ax-chart" role="img" aria-label="Biểu đồ đường tỉ lệ chuyên cần theo tuần">
                        <Suspense fallback={<div style={{ height: 240 }} />}><AttendanceChart data={d.chuyenCan} /></Suspense>
                    </div> : <EmptyState icon={ClipboardCheck} title="Chưa có kết quả điểm danh">Chuyên cần được tính từ các lượt điểm danh đã lưu.</EmptyState>}
                </Card>
            </div>

            <Card title="Nhắc nợ gần nhất" subtitle="Trạng thái ghi nhận từ hệ thống gửi" actions={<Link to="/app/nhac-no">Xem nhật ký →</Link>}>
                {nhac.data ? <DataTable label="Lịch sử nhắc nợ gần nhất" columns={cotNhac} rows={nhac.data} rowKey={(r) => r.id} empty="Chưa có lần nhắc nào" /> : <ApiState {...nhac} />}
            </Card>
        </>
    )
}
