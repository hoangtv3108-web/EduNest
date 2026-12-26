import type { HoaDonPortal, TongQuan } from '../api/portalApi'
import { daysUntil } from '../lib/format'

export function tiLeDongDungHan(chiSo: TongQuan['chiSo']): number | null {
    if (chiSo.soDenHan === 0 || chiSo.soKhongRoNgayThanhToan > 0) return null
    return Math.round(100 * chiSo.soDungHan / chiSo.soDenHan)
}

export function hoaDonCanChuY(hoaDon: HoaDonPortal[], homNay: string): HoaDonPortal[] {
    return hoaDon.filter((r) => r.trangThai === 'CHUA_THANH_TOAN' && daysUntil(r.hanDong, homNay) <= 3)
        .sort((a, b) => a.hanDong.localeCompare(b.hanDong))
}
