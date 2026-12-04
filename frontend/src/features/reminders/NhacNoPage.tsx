import { useMemo, useState } from 'react'
import { BellRing, Play } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Card from '../../components/ui/Card'
import DataTable, { type Column } from '../../components/ui/DataTable'
import Notice from '../../components/ui/Notice'
import { BadgeKenh, BadgeNhac } from '../../components/ui/StatusBadges'
import { useSession } from '../../hooks/useSession'
import { formatDateTime } from '../../lib/format'
import type { NhacNo } from '../../types'

export default function NhacNoPage() {
    const s = useSession()
    const [ketQuaChayThu, setKetQuaChayThu] = useState<string | null>(null)

    const hvMap = useMemo(() => new Map((s.data?.hocVien ?? []).map((h) => [h.id, h.hoTen])), [s.data])
    const hdMap = useMemo(() => new Map((s.data?.hoaDon ?? []).map((hd) => [hd.id, hd])), [s.data])

    const dsNhac = s.data?.nhacNo ?? []

    const cols: Column<NhacNo>[] = [
        {
            key: 'hv',
            header: 'Học viên',
            cell: (r) => {
                const hd = hdMap.get(r.hoaDonId)
                return <strong>{hd ? (hvMap.get(hd.hocVienId) ?? hd.hocVienId) : r.hoaDonId}</strong>
            },
        },
        { key: 'ky', header: 'Kỳ học phí', cell: (r) => hdMap.get(r.hoaDonId)?.kyHocPhi ?? '—' },
        { key: 'kenh', header: 'Kênh gửi', cell: (r) => <BadgeKenh kenh={r.kenh} /> },
        { key: 'tg', header: 'Thời điểm gửi', sort: (r) => r.thoiDiem, cell: (r) => formatDateTime(r.thoiDiem) },
        { key: 'tt', header: 'Trạng thái', cell: (r) => <BadgeNhac trangThai={r.trangThai} /> },
    ]

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: 'Nhắc học phí' }]}
                title="Nhắc học phí tự động"
                description="Quét hóa đơn sắp đến hạn (trước 2–3 ngày), gửi qua Email / Zalo ZNS với cơ chế Idempotency chống gửi trùng."
                actions={
                    <button
                        type="button"
                        className="ax-btn ax-btn-primary"
                        onClick={() => setKetQuaChayThu('Đã quét hóa đơn đến hạn: 2 hóa đơn được nhắc mới, 1 hóa đơn bỏ qua do đã gửi trong ngày (Idempotent).')}
                    >
                        <Play size={14} aria-hidden="true" /> Chạy thử quét nhắc nợ
                    </button>
                }
            />

            {ketQuaChayThu && <Notice tone="success">{ketQuaChayThu}</Notice>}

            <Card
                title={`Lịch sử gửi nhắc nợ (${dsNhac.length})`}
                subtitle="Mỗi (hóa đơn, kênh, ngày) chỉ được phép gửi thành công một lần"
                actions={<span className="ax-badge tone-primary"><BellRing size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Tự động 08:00 hằng ngày</span>}
            >
                <DataTable label="Lịch sử nhắc nợ" columns={cols} rows={dsNhac} rowKey={(r) => r.id} pageSize={8} />
            </Card>
        </>
    )
}
