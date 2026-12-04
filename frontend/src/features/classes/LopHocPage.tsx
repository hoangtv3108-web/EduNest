import { useMemo, useState } from 'react'
import { CalendarDays, Plus, UserPlus } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import DataTable, { type Column } from '../../components/ui/DataTable'
import Notice from '../../components/ui/Notice'
import { useSession } from '../../hooks/useSession'
import { formatVND } from '../../lib/format'
import type { LopHoc } from '../../types'

const THU_LABEL: Record<number, string> = { 0: 'CN', 1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7' }

export default function LopHocPage() {
    const s = useSession()
    const [cheDoLich, setCheDoLich] = useState<'dinh-ky' | 'thu-cong'>('dinh-ky')
    const [lopChonId, setLopChonId] = useState('')

    const dsLop = s.data?.lop ?? []
    const lopChon = useMemo(
        () => dsLop.find((l) => l.id === lopChonId) ?? dsLop[0] ?? null,
        [dsLop, lopChonId],
    )

    const hvChuaXepLop = useMemo(
        () => (s.data?.hocVien ?? []).filter((hv) => hv.lopIds.length === 0),
        [s.data],
    )

    const cols: Column<LopHoc>[] = [
        { key: 'ten', header: 'Tên lớp', sort: (r) => r.ten, cell: (r) => <strong>{r.ten}</strong> },
        { key: 'gv', header: 'Giáo viên', sort: (r) => r.giaoVien, cell: (r) => r.giaoVien },
        {
            key: 'lich',
            header: 'Lịch học',
            cell: (r) => `${r.ngayHoc.map((n) => THU_LABEL[n] ?? n).join(', ')} · ${r.gioHoc}`,
        },
        { key: 'hp', header: 'Học phí/buổi', align: 'right', sort: (r) => r.hocPhiMoiBuoi, cell: (r) => formatVND(r.hocPhiMoiBuoi) },
        { key: 'siSo', header: 'Sĩ số', align: 'center', sort: (r) => r.siSo, cell: (r) => <Badge tone="primary">{r.siSo} HV</Badge> },
        {
            key: 'act',
            header: 'Thao tác',
            align: 'right',
            cell: (r) => (
                <button type="button" className="ax-btn ax-btn-outline ax-btn-sm" onClick={() => setLopChonId(r.id)}>
                    Chọn quản lý
                </button>
            ),
        },
    ]

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: 'Lớp học & Ghi danh' }]}
                title="Lớp học & Ghi danh"
                description="Quản lý lớp học, sinh buổi học tự động/thủ công và ghi danh học viên (chống ghi danh chéo lớp)."
            />

            <Card title={`Danh sách lớp học (${dsLop.length})`} subtitle="Chọn một lớp để xem lịch học và danh sách ghi danh">
                <DataTable label="Danh sách lớp học" columns={cols} rows={dsLop} rowKey={(r) => r.id} />
            </Card>

            <div style={{ height: 20 }} />

            <div className="ax-grid-2">
                <Card
                    title={`Lịch học: ${lopChon?.ten ?? 'Chưa chọn lớp'}`}
                    subtitle="Hỗ trợ sinh theo lịch định kỳ hoặc nhập từng buổi thủ công"
                    actions={
                        <div className="ax-seg" role="tablist">
                            <button type="button" className={cheDoLich === 'dinh-ky' ? 'is-active' : ''} onClick={() => setCheDoLich('dinh-ky')}>
                                Định kỳ
                            </button>
                            <button type="button" className={cheDoLich === 'thu-cong' ? 'is-active' : ''} onClick={() => setCheDoLich('thu-cong')}>
                                Thủ công
                            </button>
                        </div>
                    }
                >
                    {cheDoLich === 'dinh-ky' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <p className="ax-sub">
                                <CalendarDays size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                                Lịch hiện tại: <strong>{lopChon ? `${lopChon.ngayHoc.map((n) => THU_LABEL[n]).join(', ')} lúc ${lopChon.gioHoc}` : '—'}</strong>
                            </p>
                            <Notice tone="warning">
                                Quy tắc kiểm tra: Không cho phép ngày quá khứ (trừ chế độ nhập bù) và tự động bỏ qua/cảnh báo nếu trùng lịch giáo viên.
                            </Notice>
                        </div>
                    ) : (
                        <p className="ax-sub">Chế độ nhập thủ công cho phép chọn chính xác ngày học, giờ bắt đầu và thời lượng từng buổi bù.</p>
                    )}
                </Card>

                <Card
                    title="Ghi danh học viên khả dụng"
                    subtitle="Tự động ẩn học viên đang theo học tại lớp khác"
                    actions={
                        <span className="ax-badge tone-primary">
                            <UserPlus size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                            {hvChuaXepLop.length} khả dụng
                        </span>
                    }
                >
                    {hvChuaXepLop.length === 0 ? (
                        <Notice tone="info">Tất cả học viên trong trung tâm hiện đã được ghi danh vào lớp.</Notice>
                    ) : (
                        <ul className="ax-schedule-list">
                            {hvChuaXepLop.map((hv) => (
                                <li key={hv.id} className="ax-schedule-item" style={{ justifyContent: 'space-between' }}>
                                    <div>
                                        <strong>{hv.hoTen}</strong> <span className="ax-sub">({hv.ma})</span>
                                    </div>
                                    <button type="button" className="ax-btn ax-btn-primary ax-btn-sm">
                                        <Plus size={13} aria-hidden="true" /> Ghi danh
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </div>
        </>
    )
}
