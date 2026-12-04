import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
    Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { CalendarCheck, Download, Percent, Plus, Users, Wallet } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Card from '../../components/ui/Card'
import DataTable, { type Column } from '../../components/ui/DataTable'
import KpiCard from '../../components/ui/KpiCard'
import Notice from '../../components/ui/Notice'
import { BadgeHoaDon, BadgeKenh, BadgeNhac } from '../../components/ui/StatusBadges'
import { useSession } from '../../hooks/useSession'
import { formatDate, formatDateTime, formatVND } from '../../lib/format'
import { tinhDashboard, type HoaDonCanChuY, type NhacGanNhat } from '../../services/dashboardService'

const MAU = { daThu: '#4F46E5', conNo: '#818CF8', tiLe: '#4F46E5' }

function moTaHan(soNgay: number): string {
    if (soNgay < 0) return `Quá ${-soNgay} ngày`
    if (soNgay === 0) return 'Hôm nay'
    return `Còn ${soNgay} ngày`
}

export default function DashboardPage() {
    const s = useSession()
    const d = useMemo(() => (s.data ? tinhDashboard(s.data, s.today) : null), [s.data, s.today])

    if (!s.data || !d) {
        return (
            <>
                <PageHeader crumbs={[{ label: 'Trang chủ' }, { label: 'Tổng quan' }]} title="Tổng quan" />
                <Notice tone="warning">Màn hình này chưa nối với dữ liệu thật. Vui lòng dùng “Giao diện cũ (đầy đủ)”.</Notice>
            </>
        )
    }

    const cotHoaDon: Column<HoaDonCanChuY>[] = [
        { key: 'hocVien', header: 'Học viên', sort: (r) => r.hocVien, cell: (r) => <strong>{r.hocVien}</strong> },
        { key: 'lop', header: 'Lớp', sort: (r) => r.lop, cell: (r) => r.lop },
        { key: 'conLai', header: 'Còn lại', align: 'right', sort: (r) => r.conLai, cell: (r) => formatVND(r.conLai) },
        { key: 'han', header: 'Hạn đóng', sort: (r) => r.soNgay, cell: (r) => (<>{formatDate(r.hanDong)}<small className="ax-sub"> · {moTaHan(r.soNgay)}</small></>) },
        { key: 'tt', header: 'Trạng thái', cell: (r) => <BadgeHoaDon trangThai={r.trangThai} sapHan={r.sapHan} /> },
    ]
    const cotNhac: Column<NhacGanNhat>[] = [
        { key: 'hocVien', header: 'Học viên / Phụ huynh', sort: (r) => r.hocVien, cell: (r) => r.hocVien },
        { key: 'ky', header: 'Kỳ', cell: (r) => r.kyHocPhi },
        { key: 'kenh', header: 'Kênh', cell: (r) => <BadgeKenh kenh={r.kenh} /> },
        { key: 'tg', header: 'Thời điểm', sort: (r) => r.thoiDiem, cell: (r) => formatDateTime(r.thoiDiem) },
        { key: 'tt', header: 'Trạng thái', cell: (r) => <BadgeNhac trangThai={r.trangThai} /> },
    ]

    const tongKy = d.daThuKy + d.conNoKy
    const phanTramThu = tongKy === 0 ? 0 : Math.round((d.daThuKy / tongKy) * 100)
    const lopMap = new Map(s.data.lop.map((l) => [l.id, l]))

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ' }, { label: 'Tổng quan' }]}
                title="Tổng quan"
                description={`${s.tenantName} · Kỳ học phí ${s.data.kyHocPhiHienTai}`}
                actions={
                    <>
                        <Link to="/app/bao-cao" className="ax-btn ax-btn-outline">
                            <Download size={15} aria-hidden="true" /> Xuất báo cáo
                        </Link>
                        <Link to="/app/hoc-vien" className="ax-btn ax-btn-primary">
                            <Plus size={15} aria-hidden="true" /> Thêm học viên
                        </Link>
                    </>
                }
            />
            {s.isDemo && <Notice tone="info">Đang hiển thị <strong>dữ liệu mẫu</strong> của chế độ demo, không phải dữ liệu thật.</Notice>}

            <div className="ax-kpi-grid">
                <KpiCard icon={Users} tone="primary" label="Học viên đang học" value={String(d.tongHocVien)} hint={`${s.data.lop.length} lớp đang mở`} />
                <KpiCard
                    icon={Percent}
                    tone="success"
                    label="Đóng học phí đúng hạn"
                    value={d.tiLeDungHan === null ? '—' : `${d.tiLeDungHan}%`}
                    hint="Trên các hóa đơn đã đến hạn"
                />
                <KpiCard
                    icon={Wallet}
                    tone="warning"
                    label="Đã thu / Còn nợ trong kỳ"
                    value={formatVND(d.daThuKy)}
                    hint={`Còn nợ ${formatVND(d.conNoKy)} · đã thu ${phanTramThu}%`}
                />
                <KpiCard
                    icon={CalendarCheck}
                    tone="info"
                    label="Buổi học hôm nay"
                    value={`${d.soBuoiDaDiemDanh}/${d.soBuoiHomNay}`}
                    hint="Số buổi đã điểm danh / tổng số buổi"
                />
            </div>

            <div className="ax-grid-split">
                <Card title="Tình hình thu học phí" subtitle="6 tháng gần nhất (VND)">
                    <div className="ax-chart" role="img" aria-label="Biểu đồ cột học phí đã thu và còn nợ theo tháng">
                        <ResponsiveContainer width="100%" height={250}>
                            <BarChart data={d.thuTheoThang} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                <XAxis dataKey="nhan" tick={{ fontSize: 12, fill: '#64748B' }} />
                                <YAxis tickFormatter={(v: number) => `${Math.round(v / 1_000_000)}tr`} width={44} tick={{ fontSize: 12, fill: '#64748B' }} />
                                <Tooltip formatter={(v) => formatVND(Number(v))} />
                                <Legend />
                                <Bar dataKey="daThu" name="Đã thu" fill={MAU.daThu} radius={[4, 4, 0, 0]} />
                                <Bar dataKey="conNo" name="Còn nợ" fill={MAU.conNo} radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </Card>

                <Card title="Lịch học hôm nay" subtitle={`${formatDate(s.today)} · ${s.data.buoiHomNay.length} buổi học`}>
                    <ul className="ax-schedule-list">
                        {s.data.buoiHomNay.map((b) => {
                            const lop = lopMap.get(b.lopId)
                            if (!lop) return null
                            return (
                                <li key={b.lopId} className="ax-schedule-item">
                                    <span className="ax-time-badge">{lop.gioHoc}</span>
                                    <div className="ax-schedule-meta">
                                        <strong>{lop.ten}</strong>
                                        <span>{lop.giaoVien} · {lop.siSo} học viên · {b.daDiemDanh ? 'Đã điểm danh' : 'Chưa điểm danh'}</span>
                                    </div>
                                </li>
                            )
                        })}
                        {s.data.buoiHomNay.length === 0 && <p className="ax-empty">Hôm nay chưa có buổi học nào.</p>}
                    </ul>
                </Card>
            </div>

            <div className="ax-grid-split">
                <Card title="Hóa đơn sắp đến hạn / quá hạn" subtitle={`${d.soQuaHan} hóa đơn quá hạn`} actions={<Link to="/app/hoc-phi">Xem tất cả →</Link>}>
                    <DataTable label="Hóa đơn sắp đến hạn hoặc quá hạn" columns={cotHoaDon} rows={d.hoaDonCanChuY} rowKey={(r) => r.id} empty="Không có hóa đơn cần chú ý" />
                </Card>

                <Card title="Tỉ lệ chuyên cần" subtitle="8 tuần gần nhất (%)">
                    <div className="ax-chart" role="img" aria-label="Biểu đồ đường tỉ lệ chuyên cần theo tuần">
                        <ResponsiveContainer width="100%" height={240}>
                            <LineChart data={d.chuyenCan} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                <XAxis dataKey="nhan" tick={{ fontSize: 11, fill: '#64748B' }} />
                                <YAxis domain={[70, 100]} unit="%" width={40} tick={{ fontSize: 11, fill: '#64748B' }} />
                                <Tooltip formatter={(v) => `${v}%`} />
                                <Line type="monotone" dataKey="tiLe" name="Chuyên cần" stroke={MAU.tiLe} strokeWidth={2.5} dot={{ r: 3 }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </Card>
            </div>

            <Card title="Nhắc nợ gần nhất" subtitle="Mỗi hóa đơn, kỳ và kênh chỉ gửi một lần" actions={<Link to="/app/nhac-no">Xem nhật ký →</Link>}>
                <DataTable label="Lịch sử nhắc nợ gần nhất" columns={cotNhac} rows={d.nhacGanNhat} rowKey={(r) => r.id} empty="Chưa có lần nhắc nào" />
            </Card>
        </>
    )
}
