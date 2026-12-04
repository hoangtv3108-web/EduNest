import { ClipboardCheck, Wallet } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import Notice from '../../components/ui/Notice'
import { BadgeHoaDon } from '../../components/ui/StatusBadges'
import { useSession } from '../../hooks/useSession'
import { formatDate, formatVND } from '../../lib/format'
import { trangThaiHoaDon } from '../../services/dashboardService'

export function ConDiemDanhPage() {
    const s = useSession()
    const con = s.data?.hocVien[0]

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ', to: '/app/con/diem-danh' }, { label: 'Điểm danh của con' }]}
                title="Điểm danh của con"
                description={con ? `Học viên: ${con.hoTen} (${con.ma})` : 'Theo dõi chuyên cần của học viên'}
            />

            <Notice tone="info">
                <ClipboardCheck size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Cổng phụ huynh chỉ hiển thị thông tin học tập và học phí của con mình.
            </Notice>

            <Card title="Lịch sử điểm danh gần đây" subtitle="Cập nhật trực tiếp sau mỗi buổi học">
                <div className="ax-table-scroll">
                    <table className="ax-table">
                        <thead>
                            <tr><th>Ngày học</th><th>Lớp học</th><th>Trạng thái</th><th>Ghi chú giáo viên</th></tr>
                        </thead>
                        <tbody>
                            <tr><td>04/12/2026</td><td>{s.data?.lop[0]?.ten ?? 'Lớp chính'}</td><td><Badge tone="success">Có mặt</Badge></td><td>Tham gia tích cực</td></tr>
                            <tr><td>02/12/2026</td><td>{s.data?.lop[0]?.ten ?? 'Lớp chính'}</td><td><Badge tone="success">Có mặt</Badge></td><td>—</td></tr>
                            <tr><td>30/11/2026</td><td>{s.data?.lop[0]?.ten ?? 'Lớp chính'}</td><td><Badge tone="warning">Có phép</Badge></td><td>Phụ huynh xin nghỉ ốm</td></tr>
                        </tbody>
                    </table>
                </div>
            </Card>
        </>
    )
}

export function ConHocPhiPage() {
    const s = useSession()
    const con = s.data?.hocVien[0]
    const dsHd = (s.data?.hoaDon ?? []).filter((h) => !con || h.hocVienId === con.id)

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ', to: '/app/con/diem-danh' }, { label: 'Học phí & nhắc nợ' }]}
                title="Học phí & nhắc nợ"
                description={con ? `Học viên: ${con.hoTen}` : 'Theo dõi hóa đơn học phí theo kỳ'}
            />

            <Card
                title={`Hóa đơn học phí (${dsHd.length})`}
                subtitle="Nhắc học phí tự động được gửi qua Zalo ZNS / Email trước hạn 2–3 ngày"
                actions={<span className="ax-badge tone-primary"><Wallet size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Kỳ {s.data?.kyHocPhiHienTai ?? '—'}</span>}
            >
                <div className="ax-table-scroll">
                    <table className="ax-table">
                        <thead>
                            <tr><th>Kỳ học phí</th><th>Số buổi</th><th className="align-right">Số tiền</th><th>Hạn đóng</th><th>Trạng thái</th></tr>
                        </thead>
                        <tbody>
                            {dsHd.map((hd) => (
                                <tr key={hd.id}>
                                    <td><strong>{hd.kyHocPhi}</strong></td>
                                    <td>{hd.soBuoi} buổi</td>
                                    <td className="align-right"><strong>{formatVND(hd.soTien)}</strong></td>
                                    <td>{formatDate(hd.hanDong)}</td>
                                    <td>
                                        {(() => {
                                            const st = trangThaiHoaDon(hd, s.today)
                                            return <BadgeHoaDon trangThai={st.trangThai} sapHan={st.sapHan} />
                                        })()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </>
    )
}
