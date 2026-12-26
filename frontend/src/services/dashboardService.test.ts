import { describe, expect, it } from 'vitest'
import type { HoaDonPortal } from '../api/portalApi'
import { hoaDonCanChuY, tiLeDongDungHan } from './dashboardService'

const empty = { tongHocVien: 0, soLopMo: 0, soDenHan: 0, soDungHan: 0, soKhongRoNgayThanhToan: 0, soQuaHan: 0, soNhacLoi: 0 }
const today = '2026-12-06'

describe('Số liệu tổng quan', () => {
    it('phân biệt thiếu dữ liệu với tỷ lệ bằng 0', () => {
        expect(tiLeDongDungHan(empty)).toBeNull()
        expect(tiLeDongDungHan({ ...empty, soDenHan: 2, soDungHan: 1 })).toBe(50)
        expect(tiLeDongDungHan({ ...empty, soDenHan: 2 })).toBe(0)
        expect(tiLeDongDungHan({ ...empty, soDenHan: 2, soKhongRoNgayThanhToan: 1 })).toBeNull()
    })

    it('chọn hóa đơn theo trạng thái và hạn đã lưu, kể cả hóa đơn 0 đồng chưa thanh toán', () => {
        const hoaDon = (id: string, hanDong: string, trangThai = 'CHUA_THANH_TOAN'): HoaDonPortal => ({
            id, hanDong, trangThai, soTien: 0, soBuoi: 0, tenHocVien: '', tenLop: '', kyHocPhi: '',
        })
        const rows = [hoaDon('near', '2026-12-09'), hoaDon('late', '2026-12-05'),
            hoaDon('paid', '2026-12-05', 'DA_THANH_TOAN'), hoaDon('later', '2026-12-10')]
        expect(hoaDonCanChuY(rows, today).map(r => r.id)).toEqual(['late', 'near'])
        expect(rows[0].id).toBe('near')
    })
})
