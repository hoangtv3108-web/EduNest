import { useMemo, useState } from 'react'
import { CheckCircle2, Receipt, Zap } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Card from '../../components/ui/Card'
import DataTable, { type Column } from '../../components/ui/DataTable'
import Notice from '../../components/ui/Notice'
import { BadgeHoaDon } from '../../components/ui/StatusBadges'
import { useSession } from '../../hooks/useSession'
import { formatDate, formatVND } from '../../lib/format'
import { trangThaiHoaDon } from '../../services/dashboardService'
import type { HoaDon } from '../../types'

export default function HocPhiPage() {
    const s = useSession()
    const [trangThaiLoc, setTrangThaiLoc] = useState<'ALL' | 'UNPAID' | 'PAID'>('ALL')
    const [daThuIds, setDaThuIds] = useState<Record<string, boolean>>({})

    const hvMap = useMemo(() => new Map((s.data?.hocVien ?? []).map((h) => [h.id, h.hoTen])), [s.data])
    const lopMap = useMemo(() => new Map((s.data?.lop ?? []).map((l) => [l.id, l.ten])), [s.data])

    const dsHoaDon = useMemo(() => {
        const list = s.data?.hoaDon ?? []
        return list.filter((hd) => {
            const daNop = daThuIds[hd.id] || hd.daThanhToan >= hd.soTien
            if (trangThaiLoc === 'PAID') return daNop
            if (trangThaiLoc === 'UNPAID') return !daNop
            return true
        })
    }, [s.data, trangThaiLoc, daThuIds])

    const cols: Column<HoaDon>[] = [
        { key: 'hv', header: 'Học viên', sort: (r) => hvMap.get(r.hocVienId) ?? '', cell: (r) => <strong>{hvMap.get(r.hocVienId) ?? r.hocVienId}</strong> },
        { key: 'lop', header: 'Lớp học', cell: (r) => lopMap.get(r.lopId) ?? r.lopId },
        { key: 'ky', header: 'Kỳ học phí', cell: (r) => r.kyHocPhi },
        { key: 'soBuoi', header: 'Số buổi', align: 'center', cell: (r) => `${r.soBuoi} buổi` },
        { key: 'soTien', header: 'Tổng tiền', align: 'right', sort: (r) => r.soTien, cell: (r) => <strong>{formatVND(r.soTien)}</strong> },
        { key: 'han', header: 'Hạn đóng', sort: (r) => r.hanDong, cell: (r) => formatDate(r.hanDong) },
        {
            key: 'tt',
            header: 'Trạng thái',
            cell: (r) => {
                if (daThuIds[r.id]) return <BadgeHoaDon trangThai="DA_HOAN_TAT" sapHan={false} />
                const st = trangThaiHoaDon(r, s.today)
                return <BadgeHoaDon trangThai={st.trangThai} sapHan={st.sapHan} />
            },
        },
        {
            key: 'act',
            header: 'Thao tác',
            align: 'right',
            cell: (r) => {
                const daNop = daThuIds[r.id] || r.daThanhToan >= r.soTien
                return (
                    <button
                        type="button"
                        className={`ax-btn ax-btn-sm ${daNop ? 'ax-btn-outline' : 'ax-btn-primary'}`}
                        onClick={() => setDaThuIds((prev) => ({ ...prev, [r.id]: !daNop }))}
                    >
                        <CheckCircle2 size={13} aria-hidden="true" /> {daNop ? 'Hoàn chưa nộp' : 'Đánh dấu đã nộp'}
                    </button>
                )
            },
        },
    ]

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: 'Học phí & Hóa đơn' }]}
                title="Học phí & Hóa đơn"
                description="Tính học phí tự động theo số buổi học và theo dõi trạng thái thanh toán của từng học viên."
                actions={
                    <button type="button" className="ax-btn ax-btn-primary">
                        <Zap size={15} aria-hidden="true" /> Phát sinh hóa đơn kỳ mới
                    </button>
                }
            />

            <Notice tone="info">
                <Receipt size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Công thức tự động: <code>Số tiền = Số buổi học × Học phí mỗi buổi</code>. Mọi thay đổi trạng thái thanh toán đều được ghi vào Nhật ký kiểm toán.
            </Notice>

            <Card
                title={`Danh sách hóa đơn (${dsHoaDon.length})`}
                subtitle={`Kỳ học phí: ${s.data?.kyHocPhiHienTai ?? '—'}`}
                actions={
                    <div className="ax-seg" role="group" aria-label="Lọc trạng thái hóa đơn">
                        <button type="button" className={trangThaiLoc === 'ALL' ? 'is-active' : ''} onClick={() => setTrangThaiLoc('ALL')}>Tất cả</button>
                        <button type="button" className={trangThaiLoc === 'UNPAID' ? 'is-active' : ''} onClick={() => setTrangThaiLoc('UNPAID')}>Chưa nộp / Nợ</button>
                        <button type="button" className={trangThaiLoc === 'PAID' ? 'is-active' : ''} onClick={() => setTrangThaiLoc('PAID')}>Đã hoàn tất</button>
                    </div>
                }
            >
                <DataTable label="Danh sách hóa đơn học phí" columns={cols} rows={dsHoaDon} rowKey={(r) => r.id} pageSize={8} />
            </Card>
        </>
    )
}
