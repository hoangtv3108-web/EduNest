import type { KenhNhac, TrangThaiDiemDanh, TrangThaiHoaDon, TrangThaiNhac } from '../../types'
import Badge from './Badge'

export function BadgeHoaDon({ trangThai, sapHan = false }: { trangThai: TrangThaiHoaDon; sapHan?: boolean }) {
    if (trangThai === 'DA_HOAN_TAT') return <Badge tone="success">Đã hoàn tất</Badge>
    if (trangThai === 'QUA_HAN') return <Badge tone="danger">Quá hạn</Badge>
    if (sapHan) return <Badge tone="warning">Sắp hạn</Badge>
    return trangThai === 'DONG_MOT_PHAN'
        ? <Badge tone="info">Đóng một phần</Badge>
        : <Badge tone="neutral">Chưa đóng</Badge>
}

const NHAN_NHAC: Record<TrangThaiNhac, { tone: 'success' | 'danger' | 'neutral'; nhan: string }> = {
    SENT: { tone: 'success', nhan: 'Đã gửi' },
    FAILED: { tone: 'danger', nhan: 'Lỗi gửi' },
    SKIPPED_DUPLICATE: { tone: 'neutral', nhan: 'Bỏ qua (đã gửi trước đó)' },
}

export function BadgeNhac({ trangThai }: { trangThai: TrangThaiNhac }) {
    const x = NHAN_NHAC[trangThai]
    return <Badge tone={x.tone}>{x.nhan}</Badge>
}

export function BadgeKenh({ kenh }: { kenh: KenhNhac }) {
    return <Badge tone="info">{kenh === 'ZALO_ZNS' ? 'Zalo ZNS' : 'Email'}</Badge>
}

const NHAN_DD: Record<TrangThaiDiemDanh, { tone: 'success' | 'danger' | 'warning'; nhan: string }> = {
    CO_MAT: { tone: 'success', nhan: 'Có mặt' },
    VANG: { tone: 'danger', nhan: 'Vắng' },
    DI_TRE: { tone: 'warning', nhan: 'Đi trễ' },
}

export function BadgeDiemDanh({ trangThai }: { trangThai: TrangThaiDiemDanh }) {
    const x = NHAN_DD[trangThai]
    return <Badge tone={x.tone}>{x.nhan}</Badge>
}