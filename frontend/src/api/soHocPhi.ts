import { api } from './http'

const root = '/api/hoa-don/so-hoc-phi'
export type Ky = { thang: string; hanDong: string; daKhoa: boolean }
export type HoaDon = {
    id: string; tenHocVien: string; tenLop: string; kyHocPhi: string; thangKyThu: string | null
    hanDong: string; soTien: number; mienGiam: number; phaiThu: number; daDong: number; conNo: number
    soBuoi: number; thanhToan: string; quaHan: boolean
}
export type Loai = 'THU' | 'HOAN' | 'GIAM'
export type ChungTu = {
    id: string; maChungTu: string; loai: Loai; soTien: number; ngayGiaoDich: string; phuongThuc: string | null
    lyDo: string | null; giaoDichGoc: string | null; buoiGocId: string | null; conHoan: number
}
export type DieuChinh = { id: string; ngayHoc: string; donGia: number }
export type ChiTiet = { hoaDon: HoaDon; trungTam: string; chungTu: ChungTu[]; buoiCanDieuChinh: DieuChinh[] }
export type ButToan = {
    requestId: string; loai: Loai; soTien: string; ngay: string; phuongThuc: string | null
    lyDo: string; giaoDichGoc: string | null; buoiGocId: string | null; giamKem: string | null
}
export type SoThang = {
    hoaDon: { so_tien: number; mien_giam: number; da_dong: number; con_no: number }[]
    dongTien: { id: string; ma_chung_tu: string; loai: Loai; ngay_giao_dich: string; so_tien: number }[]
}
export const dsHoaDon = (): Promise<HoaDon[]> => api(root)
export const dsKy = (): Promise<Ky[]> => api(root + '/ky')
export const moKy = (body: { thang: string; hanDong: string }): Promise<Ky> => api(root + '/ky', { method: 'POST', body })
export const khoaKy = (thang: string): Promise<Ky> => api(root + '/ky/' + thang + '/khoa', { method: 'POST' })
export const soKy = (thang: string): Promise<SoThang> => api(root + '/ky/' + thang + '/so')
export const phatHanh = (thang: string, lopId: string): Promise<HoaDon[]> =>
    api(root + '/phat-hanh', { method: 'POST', body: { thang, lopId } })
export const chiTiet = (id: string, parent = false): Promise<ChiTiet> =>
    api((parent ? '/api/phu-huynh/hoa-don' : root) + '/' + id)
export const ghiGiaoDich = (id: string, body: ButToan): Promise<ChungTu> =>
    api(root + '/' + id + '/giao-dich', { method: 'POST', body })

