import { useMemo, useState } from 'react'
import { Download, ShieldCheck } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import DataTable, { type Column } from '../../components/ui/DataTable'
import Notice from '../../components/ui/Notice'
import { formatDateTime } from '../../lib/format'

interface AuditItem {
    id: string
    thoiGian: string
    nguoiThucHien: string
    hanhDong: string
    doiTuong: string
    cu: string
    moi: string
}

const MAU_AUDIT: AuditItem[] = [
    {
        id: 'au-1',
        thoiGian: '2026-12-04T08:30:00+07:00',
        nguoiThucHien: 'Nguyễn Thị Hồng (CENTER_ADMIN)',
        hanhDong: 'XAC_NHAN_THANH_TOAN',
        doiTuong: 'HOA_DON · HP-2026-1201',
        cu: 'CHUA_THANH_TOAN',
        moi: 'DA_THANH_TOAN',
    },
    {
        id: 'au-2',
        thoiGian: '2026-12-04T08:15:00+07:00',
        nguoiThucHien: 'System Scheduler',
        hanhDong: 'NHAC_NO_TU_DONG',
        doiTuong: 'HOA_DON · HP-2026-1202',
        cu: '—',
        moi: 'DA_GUI (EMAIL)',
    },
    {
        id: 'au-3',
        thoiGian: '2026-12-03T19:45:00+07:00',
        nguoiThucHien: 'Nguyễn Thị Hồng (CENTER_ADMIN)',
        hanhDong: 'XUAT_BAO_CAO_HOC_PHI',
        doiTuong: 'BAO_CAO · 2026-12',
        cu: '—',
        moi: 'bao-cao-2026-12.xlsx',
    },
]

export default function KiemToanPage() {
    const [locHanhDong, setLocHanhDong] = useState('')

    const ds = useMemo(
        () => (locHanhDong ? MAU_AUDIT.filter((a) => a.hanhDong === locHanhDong) : MAU_AUDIT),
        [locHanhDong],
    )

    const cols: Column<AuditItem>[] = [
        { key: 'tg', header: 'Thời gian', sort: (r) => r.thoiGian, cell: (r) => formatDateTime(r.thoiGian) },
        { key: 'nguoi', header: 'Người thực hiện', cell: (r) => <strong>{r.nguoiThucHien}</strong> },
        { key: 'hd', header: 'Hành động', cell: (r) => <Badge tone="primary">{r.hanhDong}</Badge> },
        { key: 'dt', header: 'Đối tượng', cell: (r) => r.doiTuong },
        {
            key: 'diff',
            header: 'Thay đổi (Cũ → Mới)',
            cell: (r) => <span className="ax-sub">{r.cu} → <strong>{r.moi}</strong></span>,
        },
    ]

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: 'Nhật ký kiểm toán' }]}
                title="Nhật ký kiểm toán"
                description="Lưu vết bất biến (Append-only) mọi thao tác tài chính, điểm danh và xuất báo cáo."
                actions={
                    <button type="button" className="ax-btn ax-btn-outline">
                        <Download size={15} aria-hidden="true" /> Xuất CSV kiểm toán
                    </button>
                }
            />

            <Notice tone="info">
                <ShieldCheck size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Bảo vệ ở tầng CSDL: Tài khoản ứng dụng đã bị thu hồi quyền <code>UPDATE / DELETE</code> trên bảng <code>nhat_ky_kiem_toan</code>.
            </Notice>

            <Card
                title={`Bản ghi kiểm toán (${ds.length})`}
                subtitle="Chỉ đọc, tự động lọc theo trung tâm qua Row-Level Security"
                actions={
                    <select className="ax-select" value={locHanhDong} onChange={(e) => setLocHanhDong(e.target.value)} aria-label="Lọc hành động">
                        <option value="">Tất cả hành động</option>
                        <option value="XAC_NHAN_THANH_TOAN">XAC_NHAN_THANH_TOAN</option>
                        <option value="NHAC_NO_TU_DONG">NHAC_NO_TU_DONG</option>
                        <option value="XUAT_BAO_CAO_HOC_PHI">XUAT_BAO_CAO_HOC_PHI</option>
                    </select>
                }
            >
                <DataTable label="Nhật ký kiểm toán" columns={cols} rows={ds} rowKey={(r) => r.id} />
            </Card>
        </>
    )
}
