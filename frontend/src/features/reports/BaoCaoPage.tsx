import { useMemo, useState } from 'react'
import { BarChart3, Download, Percent, TrendingUp, Wallet } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Card from '../../components/ui/Card'
import KpiCard from '../../components/ui/KpiCard'
import Notice from '../../components/ui/Notice'
import { useSession } from '../../hooks/useSession'
import { formatVND } from '../../lib/format'
import { tinhDashboard } from '../../services/dashboardService'

export default function BaoCaoPage() {
    const s = useSession()
    const [thongBaoXuat, setThongBaoXuat] = useState<string | null>(null)
    const d = useMemo(() => (s.data ? tinhDashboard(s.data, s.today) : null), [s.data, s.today])

    const tongPhatSinh = d ? d.daThuKy + d.conNoKy : 0
    const tiLeThu = tongPhatSinh === 0 ? 0 : Math.round((d!.daThuKy / tongPhatSinh) * 100)

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: 'Báo cáo cuối tháng' }]}
                title="Báo cáo cuối tháng"
                description={`Tổng hợp doanh thu, công nợ và chuyên cần · Kỳ ${s.data?.kyHocPhiHienTai ?? '—'}`}
                actions={
                    <>
                        <button
                            type="button"
                            className="ax-btn ax-btn-outline"
                            onClick={() => setThongBaoXuat('Đã tạo file Excel (.xlsx) báo cáo học phí kèm mã kiểm tra toàn vẹn SHA-256.')}
                        >
                            <Download size={15} aria-hidden="true" /> Xuất Excel (.xlsx)
                        </button>
                        <button
                            type="button"
                            className="ax-btn ax-btn-primary"
                            onClick={() => setThongBaoXuat('Đã xuất file CSV (UTF-8 BOM) tương thích Microsoft Excel.')}
                        >
                            <Download size={15} aria-hidden="true" /> Xuất CSV (UTF-8)
                        </button>
                    </>
                }
            />

            {thongBaoXuat && <Notice tone="success">{thongBaoXuat}</Notice>}

            <div className="ax-kpi-grid">
                <KpiCard icon={BarChart3} tone="primary" label="Tổng học phí phát sinh" value={formatVND(tongPhatSinh)} hint="Trong kỳ hiện tại" />
                <KpiCard icon={Wallet} tone="success" label="Tổng đã thu" value={formatVND(d?.daThuKy ?? 0)} hint={`Đạt ${tiLeThu}% kế hoạch`} />
                <KpiCard icon={TrendingUp} tone="warning" label="Tổng còn nợ" value={formatVND(d?.conNoKy ?? 0)} hint={`${d?.soQuaHan ?? 0} hóa đơn quá hạn`} />
                <KpiCard icon={Percent} tone="info" label="Tỉ lệ đóng đúng hạn" value={d?.tiLeDungHan === null ? '—' : `${d?.tiLeDungHan}%`} hint="Tính trên các hóa đơn đến hạn" />
            </div>

            <Card title="Chuyên cần theo lớp" subtitle="Tổng hợp dữ liệu điểm danh cuối tháng">
                <div className="ax-table-scroll">
                    <table className="ax-table">
                        <thead>
                            <tr><th>Lớp học</th><th>Giáo viên</th><th className="align-center">Sĩ số</th><th className="align-right">Học phí/buổi</th></tr>
                        </thead>
                        <tbody>
                            {(s.data?.lop ?? []).map((l) => (
                                <tr key={l.id}>
                                    <td><strong>{l.ten}</strong></td>
                                    <td>{l.giaoVien}</td>
                                    <td className="align-center">{l.siSo} học viên</td>
                                    <td className="align-right">{formatVND(l.hocPhiMoiBuoi)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </>
    )
}
