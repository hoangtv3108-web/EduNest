import { api } from './http'

export interface HoaDonPortal {
    id: string
    tenHocVien: string
    tenLop: string
    kyHocPhi: string
    soBuoi: number
    soTien: number
    daDong?: number
    conNo?: number
    hanDong: string
    trangThai: string
}
export interface DiemDanhCon {
    id: string
    tenHocVien: string
    tenLop: string
    ngayHoc: string
    trangThai: string
    ghiChu: string | null
}
export interface TongQuan {
    homNay: string
    chiSo: {
        tongHocVien: number
        soLopMo: number
        soDenHan: number
        soDungHan: number
        soKhongRoNgayThanhToan: number
        soQuaHan: number
        soNhacLoi: number
    }
    thuTheoThang: { nhan: string; daThu: number; conNo: number; soHoaDon: number }[]
    chuyenCan: { nhan: string; tiLe: number }[]
    lichHomNay: { id: string; lopId?: string; tenLop: string; giaoVien: string | null; gioBatDau: string; daDiemDanh: boolean }[]
    lichSapToi?: { id: string; lopId: string; tenLop: string; ngayHoc: string; gioBatDau: string } | null
    canHocBu?: number
}
export const layTongQuan = (): Promise<TongQuan> => api('/api/tong-quan')
export const layDiemDanhCon = (): Promise<DiemDanhCon[]> => api('/api/phu-huynh/diem-danh')
export const layHoaDonCon = (): Promise<HoaDonPortal[]> => api('/api/phu-huynh/hoa-don')
export type LichCon = { id: string; hocVienId: string; tenHocVien: string; tenLop: string; ngayHoc: string
    gioBatDau: string; gioKetThuc: string; trangThai: 'ACTIVE' | 'CANCELLED'; hocBu: boolean }
export const layLichCon = (tu: string, den: string): Promise<LichCon[]> =>
    api('/api/phu-huynh/lich?' + new URLSearchParams({ tu, den }))
