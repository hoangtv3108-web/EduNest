import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Check, ClipboardCheck, Save } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import Notice from '../../components/ui/Notice'
import { useSession } from '../../hooks/useSession'
import type { TrangThaiDiemDanh } from '../../types'

const THU_LABEL: Record<number, string> = { 0: 'CN', 1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7' }

export function LichLopPage() {
    const s = useSession()
    const dsLop = s.data?.lop ?? []

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ', to: '/app/lich-lop' }, { label: 'Lịch lớp của tôi' }]}
                title="Lịch lớp của tôi"
                description="Danh sách các lớp và buổi học bạn phụ trách (chỉ xem danh sách lớp, không chỉnh sửa học phí)."
                actions={
                    <Link to="/app/diem-danh" className="ax-btn ax-btn-primary">
                        <ClipboardCheck size={15} aria-hidden="true" /> Điểm danh nhanh
                    </Link>
                }
            />

            <div className="ax-kpi-grid">
                {dsLop.map((l) => (
                    <Card
                        key={l.id}
                        title={l.ten}
                        subtitle={`${l.ngayHoc.map((n) => THU_LABEL[n]).join(', ')} · ${l.gioHoc}`}
                        actions={<Badge tone="primary">{l.siSo} HV</Badge>}
                    >
                        <p className="ax-sub" style={{ marginBottom: 12 }}>
                            <CalendarDays size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                            Giáo viên phụ trách: <strong>{l.giaoVien}</strong>
                        </p>
                        <Link to="/app/diem-danh" className="ax-btn ax-btn-outline ax-btn-sm">
                            Mở bảng điểm danh →
                        </Link>
                    </Card>
                ))}
            </div>
        </>
    )
}

export function DiemDanhNhanhPage() {
    const s = useSession()
    const dsLop = s.data?.lop ?? []
    const [lopId, setLopId] = useState(dsLop[0]?.id ?? '')
    const [daLuu, setDaLuu] = useState(false)

    const hvTrongLop = useMemo(
        () => (s.data?.hocVien ?? []).filter((hv) => !lopId || hv.lopIds.includes(lopId)),
        [s.data, lopId],
    )

    const [trangThai, setTrangThai] = useState<Record<string, TrangThaiDiemDanh>>({})

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ', to: '/app/lich-lop' }, { label: 'Điểm danh nhanh' }]}
                title="Điểm danh nhanh"
                description="Hoàn tất điểm danh cả lớp trong dưới 2 phút."
                actions={
                    <button type="button" className="ax-btn ax-btn-primary" onClick={() => setDaLuu(true)}>
                        <Save size={15} aria-hidden="true" /> Lưu điểm danh
                    </button>
                }
            />

            {daLuu && <Notice tone="success"><Check size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Đã lưu kết quả điểm danh buổi học!</Notice>}

            <Card
                title={`Danh sách điểm danh (${hvTrongLop.length} học viên)`}
                actions={
                    <select className="ax-select" value={lopId} onChange={(e) => { setLopId(e.target.value); setDaLuu(false) }} aria-label="Chọn lớp điểm danh">
                        {dsLop.map((l) => <option key={l.id} value={l.id}>{l.ten} ({l.gioHoc})</option>)}
                    </select>
                }
            >
                <div className="ax-table-scroll">
                    <table className="ax-table">
                        <thead>
                            <tr><th>Học viên</th><th>Phụ huynh</th><th>SĐT Zalo</th><th className="align-right">Trạng thái</th></tr>
                        </thead>
                        <tbody>
                            {hvTrongLop.map((hv) => {
                                const tt = trangThai[hv.id] ?? 'CO_MAT'
                                return (
                                    <tr key={hv.id}>
                                        <td><strong>{hv.hoTen}</strong> <span className="ax-sub">({hv.ma})</span></td>
                                        <td>{hv.phuHuynh.hoTen}</td>
                                        <td>{hv.phuHuynh.sdtZalo}</td>
                                        <td className="align-right">
                                            <div className="ax-seg" role="group" aria-label={`Điểm danh ${hv.hoTen}`}>
                                                <button type="button" className={tt === 'CO_MAT' ? 'is-active-ok' : ''} onClick={() => setTrangThai((p) => ({ ...p, [hv.id]: 'CO_MAT' }))}>Có mặt</button>
                                                <button type="button" className={tt === 'DI_TRE' ? 'is-active-warn' : ''} onClick={() => setTrangThai((p) => ({ ...p, [hv.id]: 'DI_TRE' }))}>Đi trễ</button>
                                                <button type="button" className={tt === 'VANG' ? 'is-active-err' : ''} onClick={() => setTrangThai((p) => ({ ...p, [hv.id]: 'VANG' }))}>Vắng</button>
                                            </div>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </Card>
        </>
    )
}
